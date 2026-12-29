// Sudoku Hint Panel — the pace of "Finish · human-style": how long a person would
// pause before each digit of the solving path. No DOM; used by the panel on
// sudoku.com, on the other sites and on the "any grid" page.
//   const pacer = createPacer(engine);           // one per run
//   createPacer(engine, { scale: 0.02 })          // 50× faster: the tests (data-sdkh-pace-scale on <html>)
//   const { ms, why } = pacer.next(step);         // step = { i, d, tech } from solvePath
//   pacer.estimate(steps)                         // rough total, in ms, before starting
// What it imitates — the pauses follow the technique, not chance:
//   - a look over the grid before the first digit;
//   - the easy digits quick: the last empty cell of a row, column or box quickest, then a cell
//     where only one digit fits, the only place in a box, in a row or column;
//   - while the same technique goes on, a steady rhythm (a little quicker each time), quicker
//     still for the same digit again or a cell next door;
//   - a pause when the technique changes, longer when it moves to a harder one (a new idea to
//     find), and a short one coming back to the easy digits;
//   - harder techniques slower (×1.5 per tier); the eye and hand travel from the last cell;
//   - on top, a variation of about ±15%, and now and then (1 step in 12) a few seconds more,
//     at random: a person looks around, or away.
(function (root) {
  'use strict';
  function createPacer(E, opts = {}) {
    const rnd = opts.random || Math.random;
    const speed = opts.scale > 0 ? opts.scale : 1;
    const size = E.N <= 6 ? 0.7 : E.N >= 12 ? 1.25 : 1;   // a 6×6 is scanned faster, a 16×16 slower
    const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    const SPREAD = 0.12;   // the variation: about ±15%
    const EXTRA = { p: 1 / 12, min: 1000, max: 4000 };   // now and then, a few seconds more
    const rc = (i) => [Math.floor(i / E.N), i % E.N];
    const kind = (s) => (s.full ? 'full' : String(Math.max(1, s.tech || 1)));   // what a step is, for 'the technique changed'
    // the think time of a step on its own: the last cell of a unit quickest, the singles quick, then ×1.5 per tier
    const base = (s) => { const t = Math.max(1, s.tech || 1); return s.full ? 400 : t === 3 ? 550 : t === 1 ? 750 : t === 2 ? 950 : 1100 * Math.pow(1.5, t - 1); };
    const easy = (s) => !!s.full || Math.max(1, s.tech || 1) <= 3;
    const START = 2000, TRAVEL = 25;   // a look over the grid before the first digit; per cell moved
    // the pause of step s after step p (null: the first), and why — the same for every run
    function plan(s, p, run) {
      let ms = base(s), why = 'same technique';
      if (!p) return { ms: ms + START, why: 'looking over the grid' };
      const t = Math.max(1, s.tech || 1), pt = Math.max(1, p.tech || 1);
      if (kind(s) !== kind(p)) {
        if (!easy(s) && t > pt) { ms = ms * 1.7 + 1000; why = `new idea: ${E.stepName ? E.stepName(s) : 'a harder technique'}`; }
        else if (!easy(s)) { ms += 700; why = 'another technique'; }
        else if (!easy(p)) { ms += 700; why = 'back to the easy digits'; }
        else { ms += 350; why = 'next kind of single'; }
      } else {
        ms *= Math.max(0.7, 1 - 0.05 * run);   // a steady rhythm, a little quicker each time
        if (easy(s) && s.d === p.d) { ms *= 0.75; why = 'same digit again'; }
      }
      const [r, c] = rc(s.i), [pr, pc] = rc(p.i);
      if (easy(s) && why === 'same technique' && (r === pr || c === pc || E.boxOf(s.i) === E.boxOf(p.i))) { ms *= 0.85; why = 'next door'; }
      ms += TRAVEL * (Math.abs(r - pr) + Math.abs(c - pc));   // moving to the cell
      return { ms, why };
    }
    let prev = null, run = 0;
    function next(s) {
      run = prev && kind(s) === kind(prev) ? run + 1 : 0;
      const p = plan(s, prev, run);
      let ms = p.ms * Math.exp(SPREAD * gauss()), why = p.why;
      if (prev && rnd() < EXTRA.p) { ms += EXTRA.min + rnd() * (EXTRA.max - EXTRA.min); why += ', a moment'; }
      ms = Math.round(Math.min(25000, Math.max(250, ms * size)) * speed);
      prev = s;
      return { ms, why };
    }
    // the average pace (the variation and the few extra seconds included): to tell the player roughly how long it will take
    function estimate(steps) {
      let t = 0, p = null, r = 0;
      for (const s of steps) {
        r = p && kind(s) === kind(p) ? r + 1 : 0;
        t += Math.min(25000, Math.max(250, (plan(s, p, r).ms * Math.exp(SPREAD * SPREAD / 2) + (p ? EXTRA.p * (EXTRA.min + EXTRA.max) / 2 : 0)) * size));
        p = s;
      }
      return Math.round(t * speed);
    }
    return { next, estimate };
  }
  // A wait that stays on time in a background tab: there Chrome slows the page's timers (to 1 s, and
  // after 5 minutes to 1 minute), so the extension's background worker wakes it instead. Anywhere else,
  // or if the worker can't be reached, a plain timer.
  const plain = (ms) => new Promise((r) => setTimeout(r, ms));
  function sleep(ms) {
    let hidden = false;
    try { hidden = document.hidden || document.documentElement.dataset.sdkhTestHidden === '1'; } catch (e) { /* no page */ }
    const rt = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id ? chrome.runtime : null;
    if (!hidden || !rt || ms < 1) return plain(ms);
    return new Promise((r) => {
      let done = false;
      const fin = () => { if (!done) { done = true; r(); } };
      try { rt.sendMessage({ sdkhSleep: ms }, () => { void chrome.runtime.lastError; fin(); }); } catch (e) { plain(ms).then(fin); return; }
      plain(ms + 60000).then(fin);   // never wait forever if the worker is gone
    });
  }
  // wait ms in all, a little at a time, or until stop() says so
  async function waitFor(ms, stop = () => false) {
    const end = Date.now() + ms;
    while (!stop() && Date.now() < end) await sleep(Math.min(250, end - Date.now()));
  }
  // the speed the tests ask for (an attribute on the page's <html>, seen by every script of the page)
  const testScale = () => { try { return +document.documentElement.dataset.sdkhPaceScale || 1; } catch (e) { return 1; } };
  // "about 2 min" / "about 40 s"
  const roughly = (ms) => (ms < 55000 ? `about ${Math.max(5, Math.round(ms / 5000) * 5)} s` : `about ${Math.round(ms / 60000)} min`);
  if (typeof module !== 'undefined' && module.exports) module.exports = { createPacer, roughly };
  else { root.createPacer = (E, o = {}) => createPacer(E, { scale: testScale(), ...o }); root.sdkhRoughly = roughly; root.sdkhSleep = sleep; root.sdkhWaitFor = waitFor; }
})(typeof globalThis !== 'undefined' ? globalThis : this);
