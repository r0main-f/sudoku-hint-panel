// Sudoku Hint Panel — the pace of "Finish · human-style": how long a person would
// pause before each digit of the solving path. No DOM; used by the panel on
// sudoku.com, on the other sites and on the "any grid" page.
//   const pacer = createPacer(engine);           // one per run
//   createPacer(engine, { scale: 0.02 })          // 50× faster: the tests (data-sdkh-pace-scale on <html>)
//   const { ms, why } = pacer.next(step);         // step = { i, d, tech } from solvePath
//   pacer.estimate(steps)                         // rough total, in ms, before starting
// What it imitates:
//   - a look over the grid before the first digit;
//   - easy steps quickly (a cell where only one digit fits fastest), harder techniques
//     slowly, and longer still when the solver
//     reaches a technique harder than the one before (a new idea to find);
//   - fewer and shorter hesitations on the easy steps;
//   - runs of the same digit, or of cells close together, go faster;
//   - now and then a hesitation, rarely a long one;
//   - the eye and hand travel from the last cell to the next.
(function (root) {
  'use strict';
  function createPacer(E, opts = {}) {
    const rnd = opts.random || Math.random;
    const speed = opts.scale > 0 ? opts.scale : 1;
    const size = E.N <= 6 ? 0.7 : E.N >= 12 ? 1.25 : 1;   // a 6×6 is scanned faster, a 16×16 slower
    let prev = null, prevTech = 0;
    const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    const around = (median, spread = 0.35) => median * Math.exp(spread * gauss());   // most pauses near the median, a few much longer
    const rc = (i) => [Math.floor(i / E.N), i % E.N];
    // the median think time of a step: the singles quick (tech 3, only one digit fits, quickest), then ×1.5 per tier
    const base = (tech) => (tech === 3 ? 550 : tech === 1 ? 750 : tech === 2 ? 950 : 1100 * Math.pow(1.5, tech - 1));
    const easy = (tech) => tech <= 3;
    const START = 2000, TRAVEL = 25;   // a look over the grid before the first digit; per cell moved
    const HES = (tech) => (easy(tech) ? { p: 0.06, long: 0.015 } : { p: 0.11, long: 0.03 });   // hesitations, rarer on the easy steps

    function next(s) {
      const tech = Math.max(1, s.tech || 1);
      let ms = base(tech), why = easy(tech) ? 'easy' : 'thinking';   // ~0.6 s for a cell with one digit left, ~4 s for pairs, ~11 s for chains…
      if (!prev) { ms += START; why = 'looking over the grid'; }
      else {
        if (tech > prevTech && tech >= 4) { ms *= 1.7; why = 'looking for a new idea'; }
        const [r, c] = rc(s.i), [pr, pc] = rc(prev.i);
        const near = r === pr || c === pc || E.boxOf(s.i) === E.boxOf(prev.i);
        if (s.d === prev.d && easy(tech)) { ms *= 0.6; why = 'same digit again'; }
        else if (near && easy(tech)) { ms *= 0.8; why = 'next door'; }
        ms += TRAVEL * (Math.abs(r - pr) + Math.abs(c - pc));   // moving to the cell
      }
      ms = around(ms, easy(tech) ? 0.3 : 0.35);
      const h = rnd(), H = HES(tech);
      if (h < H.long) { ms += 6000 + rnd() * 5000; why = 'a long hesitation'; }
      else if (h < H.p) { ms += easy(tech) ? 1200 + rnd() * 1800 : 1800 + rnd() * 2700; why = 'a hesitation'; }
      ms = Math.round(Math.min(25000, Math.max(300, ms * size)) * speed);
      prev = s; prevTech = tech;
      return { ms, why };
    }
    // the median pace, without the random part: to tell the player roughly how long it will take
    function estimate(steps) {
      let t = 0, p = null;
      for (const s of steps) {
        const tech = Math.max(1, s.tech || 1), H = HES(tech);
        let ms = base(tech);
        if (!p) ms += START;
        else {
          if (tech > Math.max(1, p.tech || 1) && tech >= 4) ms *= 1.7;
          if (s.d === p.d && easy(tech)) ms *= 0.6;
          ms += TRAVEL * 4;
        }
        const spread = easy(tech) ? 0.3 : 0.35, short = easy(tech) ? 2100 : 3150;
        t += (ms * Math.exp(spread * spread / 2) + (H.p - H.long) * short + H.long * 8500) * size;   // mean of the spread and of the hesitations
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
