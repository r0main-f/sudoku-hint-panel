// Sudoku Hint Panel on other sudoku sites (NYT, Web Sudoku, LiveSudoku, sudoku-online.org,
// sudokuonline.io, classic.game). Any grid size an adapter reports (9×9, or 6×6 on classic.game). Two roles, talking by window messages so the grid may sit in a frame:
//  - the grid agent, in whichever frame shows the grid: reads it with the site's adapter
//    (sites.js), draws the overlay on it, and types digits when asked;
//  - the panel, in the top page only: runs the engine (engine.js, explain.js, deco.js),
//    shows the same help as on sudoku.com, and tells the agent what to draw and type.
(() => {
  'use strict';
  if (window.__sdkh2) return;
  window.__sdkh2 = true;
  const TAG = 'sdkh2';
  const send = (target, msg) => { try { target.postMessage({ [TAG]: msg }, '*'); } catch (e) { /* frame gone */ } };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // the tab is in the background (data-sdkh-test-hidden on <html>: the tests' stand-in for it)
  const tabHidden = () => document.hidden || document.documentElement.dataset.sdkhTestHidden === '1';

  // ================================================================ grid agent (any frame)
  let panelWin = window.top;   // where the panel runs: the top page, or this frame when the top page is a frameset
  let panelStarted = false;
  (function agent() {
    let adapter = null, lastKey = '', deco = null, overlay = null, raf = 0, box = [3, 3];
    const boardRect = (els) => {
      const a = els[0].getBoundingClientRect(), b = els[els.length - 1].getBoundingClientRect();
      return { left: a.left, top: a.top, right: b.right, bottom: b.bottom, width: b.right - a.left, height: b.bottom - a.top };
    };
    // on screen, big enough, and not hidden under a pop-up or an ad
    function visible(els) {
      const r = boardRect(els);
      if (r.width < 120 || r.height < 120) return false;
      const w = Math.min(r.right, innerWidth) - Math.max(r.left, 0), h = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
      if (w <= 0 || h <= 0 || (w * h) / (r.width * r.height) < 0.4) return false;
      let covered = 0;
      const n = Math.round(Math.sqrt(els.length)), m = n >> 1;
      for (const i of [n + 1, 2 * n - 2, m * n + m, (n - 2) * n + 1, (n - 1) * n - 2]) {   // near the corners and the middle
        const c = els[i].getBoundingClientRect(), x = c.left + c.width / 2, y = c.top + c.height / 2;
        if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
        const at = document.elementFromPoint(x, y);
        if (at && !(at === els[i] || els[i].contains(at) || at.contains(els[i]) || (overlay && overlay.contains(at)))) covered++;
      }
      return covered < 3;
    }
    function poll() {
      // looked up every time: single-page sites (classic.game) change page without reloading
      const found = SDKH_SITES.findAdapter();
      if (found !== adapter) {
        const had = !!adapter;
        adapter = found; lastKey = ''; deco = null;
        if (overlay) { overlay.hidden = true; overlay.innerHTML = ''; }
        if (!adapter && had) send(panelWin, { type: 'state', visible: false, gone: true });
      }
      if (!adapter) return;
      let st = null, els = null;
      try { els = adapter.cells(); st = els && adapter.read(); } catch (e) { st = null; }
      if (st && !st.box) st.box = [3, 3];
      if (st && (st.grid.length !== st.box[0] * st.box[1] * st.box[0] * st.box[1] || els.length !== st.grid.length)) st = null;
      if (st) box = st.box;
      const vis = !!(st && visible(els));
      const noteOk = !!adapter.setNotes && (!adapter.canNote || adapter.canNote());
      const key = vis ? st.grid.join('') + '|' + st.notes.map((n) => n.join('')).join(',') + '|' + noteOk : 'hidden';
      if (key !== lastKey) { lastKey = key; send(panelWin, { type: 'state', site: adapter.id, name: adapter.name, hideIdle: !!adapter.hideIdle, canNote: !!adapter.setNotes && (!adapter.canNote || adapter.canNote()), visible: vis, ...(vis ? st : {}) }); }
      if (!vis && overlay) overlay.hidden = true;
      else if (overlay && deco) { overlay.hidden = false; place(); }
    }
    // ---- the overlay
    function ensureOverlay() {
      if (overlay) return;
      overlay = document.createElement('div');
      overlay.className = 'sdkh2-overlay';
      document.documentElement.appendChild(overlay);
      addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(place); }, true);
      addEventListener('resize', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(place); });
    }
    function paint() {
      ensureOverlay();
      overlay.innerHTML = '';
      if (!deco || !adapter) return;
      const cur = adapter.cells && adapter.cells();
      if (!cur || cur.length !== deco.cls.length) return;   // drawn for another grid size
      const D = deco, [br, bc] = box, N = br * bc;
      for (let i = 0; i < D.cls.length; i++) {
        const has = D.cls[i].size || D.ghost[i] || D.frames[i].length || D.marks[i].length || D.note[i].size || D.show[i].size;
        if (!has) continue;
        const el = document.createElement('div');
        el.className = 'sdkh2-cell ' + [...D.cls[i]].join(' ');
        el.dataset.i = i;
        let html = '';
        if (D.ghost[i]) html += `<span class="sdkh2-ghost">${D.ghost[i]}</span>`;
        else if (D.note[i].size || D.show[i].size) {
          html += `<div class="sdkh2-notes" style="--br:${br};--bc:${bc}">`;
          for (let d = 1; d <= N; d++) {
            const n = D.note[i].get(d);
            if (n) html += `<i class="${n[0]}"${n[1] ? ` style="--c:${n[1]}"` : ''}>${d}</i>`;
            else if (D.show[i].has(d) && (D.plain || (D.pinned && D.pinned[i] === d))) html += `<i class="plain">${d}</i>`;
            else html += '<i></i>';
          }
          html += '</div>';
        }
        for (const f of D.frames[i]) html += `<span class="sdkh2-frame${f.dep ? ' dep' : ''}${f.conflict ? ' conflict' : ''}"${f.c ? ` style="--c:${f.c}"` : ''}></span>`;
        for (const m of D.marks[i]) html += m === 'ring' ? '<span class="sdkh2-ring"></span>' : `<span class="sdkh2-no${m === 'nohint' ? ' hint' : ''}">×</span>`;
        el.innerHTML = html;
        overlay.appendChild(el);
      }
      if (D.links.length) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.classList.add('sdkh2-links');
        overlay.appendChild(svg);
      }
      place();
    }
    // keep the overlay on the cells as the page scrolls or resizes
    function place() {
      if (!overlay || !adapter || !deco) return;
      const els = adapter.cells();
      if (!els) return;
      for (const el of overlay.querySelectorAll('.sdkh2-cell')) {
        const c = els[+el.dataset.i];
        if (!c) continue;
        const r = c.getBoundingClientRect();
        el.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;font-size:${Math.round(r.height * 0.6)}px`;
        const notes = el.querySelector('.sdkh2-notes');
        if (notes) notes.style.fontSize = Math.round(r.height * 0.81 / Math.max(box[0], box[1])) + 'px';
      }
      const svg = overlay.querySelector('.sdkh2-links');
      if (svg) {
        const [br, bc] = box;
        const at = (i, d) => { const r = els[i].getBoundingClientRect(); return [r.left + r.width * (((d - 1) % bc) + 0.5) / bc, r.top + r.height * (Math.floor((d - 1) / bc) + 0.5) / br]; };
        svg.innerHTML = deco.links.map(([p, q, d]) => { const [x1, y1] = at(p, d), [x2, y2] = at(q, d); return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`; }).join('');
      }
    }
    // ---- messages from the panel
    addEventListener('message', async (e) => {
      const m = e.data && e.data[TAG];
      if (!m || !adapter) return;
      if (m.type === 'hello') { lastKey = ''; poll(); }
      else if (m.type === 'host-panel' && window !== window.top) { panelWin = window; startPanel(); lastKey = ''; poll(); }
      else if (m.type === 'deco') { deco = m.deco; paint(); }
      else if (m.type === 'notes' && adapter.setNotes) {
        let ok = true, info = null;
        const before = adapter.read();
        try { info = await adapter.setNotes(m.notes); } catch (err) { ok = false; }
        // safety net: writing notes must never leave a digit in a cell that was empty
        const after = adapter.read();
        if (before && after) {
          const typed = after.grid.map((v, i) => (v && !before.grid[i] ? i : -1)).filter((i) => i >= 0);
          for (const i of typed) { try { await adapter.put(i, 0); } catch (err) { /* keep going */ } await sleep(20); }
          if (typed.length) ok = false;
        }
        lastKey = ''; poll();
        send(e.source, { type: 'done', id: m.id, ok, info });
      }
      else if (m.type === 'put') {
        // Every digit is checked: in its cell, and nothing else changed. Nothing is typed while the tab
        // is in the background, where a site may not take the click that selects the cell (the key
        // would then go into the cell still selected). A digit that lands wrong is put back.
        let placed = 0, reason = '', at = -1;
        const look = () => { try { return adapter.read(); } catch (err) { return null; } };
        for (const [i, d] of m.moves) {
          if (tabHidden()) { reason = 'hidden'; break; }
          const before = look();
          try { await adapter.put(i, d); } catch (err) { reason = 'refused'; break; }
          let now = look();
          for (let t = 0; t < 1500 && !(now && now.grid[i] === d); t += 50) { await sleep(50); now = look(); }
          if (before && now && now.grid.length === before.grid.length) {
            const off = now.grid.findIndex((v, j) => j !== i && v !== before.grid[j]);
            if (off < 0 && now.grid[i] !== d) { reason = 'refused'; break; }
            if (off >= 0) {
              at = off; reason = 'wrong';
              try {
                await adapter.put(off, before.grid[off]);
                if (now.grid[i] !== before.grid[i]) await adapter.put(i, before.grid[i]);
                await sleep(150);
                const back = look();
                if (back && back.grid.every((v, j) => v === before.grid[j])) reason = 'undone';
              } catch (err) { /* left as it is: the panel says where */ }
              break;
            }
          }
          placed++;
          await sleep(m.delay || 30);
        }
        lastKey = ''; poll();
        send(e.source, { type: 'done', id: m.id, ok: !reason, res: { ok: !reason, placed, reason, at } });
      }
    });
    const mo = new MutationObserver((recs) => {
      if (overlay && recs.every((r) => overlay.contains(r.target))) return;   // our own drawing
      clearTimeout(mo.t); mo.t = setTimeout(poll, 60);
    });
    mo.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true, attributeFilter: ['class', 'aria-label', 'data-value', 'value', 'style'] });
    addEventListener('input', () => setTimeout(poll, 30), true);
    setInterval(poll, 700);
    poll();
  })();

  // ================================================================ panel (top page only)
  // ================================================================ panel
  // The top page shows it, unless the top page is only a frameset (Web Sudoku): a frameset
  // draws nothing of its own, so the frame with the grid shows the panel itself.
  if (window === window.top) {
    if (document.body && document.body.tagName === 'FRAMESET') {
      addEventListener('message', (e) => { const m = e.data && e.data[TAG]; if (m && m.type === 'state' && e.source !== window) send(e.source, { type: 'host-panel' }); });
      for (const f of document.querySelectorAll('frame, iframe')) send(f.contentWindow, { type: 'hello' });
    } else startPanel();
  }

  function startPanel() {
  if (panelStarted) return;
  panelStarted = true;
  // one engine per grid size: 9×9 on most sites, 6×6 for classic.game's Easy level
  let E = null, X = null, Dz = null, sizeKey = '';
  function setSize([br, bc]) {
    const k = br + 'x' + bc;
    if (k === sizeKey) return false;
    sizeKey = k; E = createSudokuEngine(br, bc); X = createExplainer(E); Dz = createDecorator(E, X);
    return true;
  }
  setSize([3, 3]);
  const CAT_NAMES = { single: 'Single options', pointing: 'Pointing', subsets: 'Pairs & triples', coloring: 'Chains',
    quads: 'Quads', fish: 'X-wing & fish', wings: 'Wings', ur: 'Unique rectangles', chains: 'Long chains', forcing: 'Forcing chains' };
  const MAIN_CATS = ['single', 'pointing', 'subsets', 'coloring'], EXPERT_CATS = ['quads', 'fish', 'wings', 'ur', 'chains', 'forcing'];
  let src = null, st = null, a = null, grade = null, siteName = '';
  let view = null, showCands = null, hover = null, canNote = false;   // showCands: null | 'cands' | 'opt' (drawn over the grid)
  const assist = { key: null, level: 1, skipped: new Set(), cur: null };
  const virt = new Set();   // notes erased with Apply on this page ("cell:digit"), for sites without notes of their own
  let putId = 0;
  const waiting = new Map();

  const panel = document.createElement('div');
  panel.className = 'sdkh2-panel idle wait';   // hidden until a frame reports a sudoku site's page
  panel.innerHTML = `
    <div class="sdkh2-head"><span>⠿ Sudoku Hint Panel</span><b class="sdkh2-grade" hidden></b><button class="sdkh2-min" title="Minimise">–</button></div>
    <div class="sdkh2-body">
      <p class="sdkh2-idle">Open a puzzle: hints appear when its grid is on screen.</p>
      <div class="sdkh2-sec first"><b>1 · Notes</b><small>no answers given</small></div>
      <div class="sdkh2-row"><button class="b" data-act="cands">✎ Candidates</button><button class="b" data-act="opt">✎ Optimized</button></div>
      <div class="sdkh2-links-row"><button class="lnk" data-act="clearv" title="Forget the notes erased with Apply on this page">↺ Reset notes</button></div>
      <div class="sdkh2-sec"><b>2 · Step by step assist</b><small>one at a time</small></div>
      <div class="sdkh2-row"><button class="b" data-act="assist" title="The easiest hint left: where to look, then what, then why">🧭 Assist</button><button class="b" data-act="one" title="Show one next move">☝ ONE single</button></div>
      <div class="sdkh2-card" hidden></div>
      <div class="sdkh2-sec"><b>3 · Fill in</b><small>answers typed for you</small></div>
      <div class="sdkh2-row"><button class="b" data-act="singles" title="Type the digit in every cell where only one fits">⚡ Fill singles</button><button class="b" data-act="turbo" title="Finish grid, turbo: the rest of the solution, one digit at a time in the order you could find it — simplest first — as fast as the site takes it (click twice)">🏁 Finish · turbo</button></div>
      <div class="sdkh2-row one"><button class="b" data-act="human" title="Finish grid, human-style: the same order at a person's pace — quick easy digits, slow hard ones, the odd hesitation (about half a minute to 2 minutes). Click again to stop (click twice to confirm)">🚶 Finish · human-style</button></div>
      <details class="sdkh2-adv"><summary class="sdkh2-sec"><b>4 · Advanced</b><small>all hints at once</small></summary><ul class="sdkh2-cats"></ul></details>
      <p class="sdkh2-status"></p>
      <p class="sdkh2-fair">For learning: please don't use hints in ranked or competitive games.</p>
    </div>`;
  const $p = (s) => panel.querySelector(s);
  const mount = () => { if (!panel.isConnected && document.body) document.body.appendChild(panel); };
  mount();
  setInterval(mount, 2000);   // some sites rebuild the page body

  let statusT = 0;
  function status(msg, kind = '', keep = Math.max(6000, msg.length * 70)) {   // keep 0: until the next message
    const el = $p('.sdkh2-status'); el.textContent = msg; el.className = 'sdkh2-status ' + kind;
    clearTimeout(statusT); if (keep) statusT = setTimeout(() => { el.textContent = ''; }, keep);
  }

  // the notes the engine works from: the site's own when it has them, otherwise
  // the candidates minus what Apply erased here
  function stateFor(s) {
    const grid = s.grid, empty = grid.filter((v) => !v).length, noted = s.notes.filter((n, i) => !grid[i] && n.length).length;
    if (noted) {
      // most cells noted (some sites can't keep a single note in a cell): count the others as unknown, i.e. all their candidates
      const cand = noted * 2 >= empty ? E.candidates(grid) : null;
      return { grid, given: s.given, notes: s.notes.map((n, i) => new Set(n.length || !cand || !cand[i] ? n : [...cand[i]])) };
    }
    if (!virt.size) return { grid, given: s.given, notes: grid.map(() => new Set()) };
    const cand = E.candidates(grid);
    return { grid, given: s.given, notes: cand.map((c, i) => (c ? new Set([...c].filter((d) => !virt.has(i + ':' + d))) : new Set())) };
  }
  let anaT = 0;
  function analyseSoon() {
    clearTimeout(anaT);
    anaT = setTimeout(() => {
      a = null; grade = null; wrong = null;
      try {
        if (st && st.grid.includes(0) && E.solveGrid(st.grid)) {
          a = E.analyse(st); Dz.colour(a);
          grade = E.gradeGrid(st.grid);
        } else if (st && st.grid.includes(0)) wrong = findWrong(st);
        else if (st) grade = { score: 0 };
      } catch (err) { console.warn('[Sudoku Hint Panel]', err); }
      render();
    }, 20);
  }
  // No solution fits the board: a digit typed in is wrong. The suspects are the typed digits
  // (never the puzzle's own) that clash with another in a row, column or box, or whose
  // removal makes the grid solvable again.
  let wrong = null;
  function findWrong(s) {
    const typed = s.grid.map((v, i) => (v && !(s.given && s.given[i]) ? i : -1)).filter((i) => i >= 0);
    const clash = new Set();
    for (const u of E.UNITS) for (const i of u.cells) for (const j of u.cells) if (i < j && s.grid[i] && s.grid[i] === s.grid[j]) { clash.add(i); clash.add(j); }
    let cells = typed.filter((i) => clash.has(i));
    if (!cells.length) cells = typed.filter((i) => { const g = s.grid.slice(); g[i] = 0; return !!E.solveGrid(g); });
    return { cells, clash: clash.size > 0 };
  }

  addEventListener('message', (e) => {
    const m = e.data && e.data[TAG];
    if (!m) return;
    if (m.type === 'state') {
      panel.classList.toggle('wait', !!m.gone);
      panel.classList.toggle('hide-idle', !!m.hideIdle);
      if (!m.visible) { if (e.source === src) { st = null; a = null; render(); } return; }
      src = e.source; siteName = m.name; canNote = !!m.canNote;
      if (setSize(m.box || [3, 3])) {   // another grid size: start afresh
        virt.clear(); pinned = {}; optKey = ''; a = null; wrong = null; hover = null; assist.key = null; assist.skipped.clear();
        if (view && view.cat) view = null;
      }
      for (const k of [...virt]) { const [i, d] = k.split(':').map(Number); if (m.grid[i] || m.grid.some((v, j) => v === d && E.PEERS[i].includes(j))) virt.delete(k); }
      st = stateFor(m);
      analyseSoon();
    } else if (m.type === 'done' && waiting.has(m.id)) { waiting.get(m.id)(m.res || (m.info && m.ok ? m.info : m.ok)); waiting.delete(m.id); }
  });
  const writeNotes = (notes) => new Promise((resolve) => { const id = ++putId; waiting.set(id, resolve); send(src, { type: 'notes', id, notes }); });
  // candidates narrowed by the main techniques (pairs, triples, pointing, chains), never losing the real digit
  let pinned = {};   // cell → the one candidate a site couldn't keep as a note (LiveSudoku), drawn over the grid instead
  let optKey = '', optVal = null;
  function optimized() {
    const k = st.grid.join('');
    if (k !== optKey) {
      const r = E.analyse({ grid: st.grid, notes: st.grid.map(() => new Set()) }, E.MAIN_TIERS).reduced, sol = E.solveGrid(st.grid);
      optVal = r.map((c, i) => (c && sol && !c.has(sol[i]) ? E.candidates(st.grid)[i] : c));
      optKey = k;
    }
    return optVal;
  }
  const put1 = (moves, delay) => new Promise((resolve) => { const id = ++putId; waiting.set(id, resolve); send(src, { type: 'put', id, moves, delay }); });
  // Type moves, waiting while the tab is in the background (the grid frame refuses to type there) and
  // going on when it is back, unless the grid changed meanwhile. → { ok, placed, reason, at }
  async function put(moves, delay) {
    let placed = 0;
    const expect = st ? st.grid.slice() : null;
    while (placed < moves.length) {
      if (tabHidden()) {
        status(`Paused: the tab is in the background — it goes on when you come back.`, 'warn', 0);
        while (tabHidden()) await sleep(200);
        await sleep(800); send(src, { type: 'hello' }); await sleep(400);   // a fresh look at the grid
        if (!st || !expect || st.grid.some((v, j) => v !== expect[j])) return { ok: false, placed, reason: 'changed', at: -1 };
        status('Going on…', 'ok');
      }
      const res = await put1(moves.slice(placed), delay);
      if (typeof res !== 'object' || res === null) return { ok: !!res, placed: res ? moves.length : placed, reason: res ? '' : 'refused', at: -1 };
      for (const [i, d] of moves.slice(placed, placed + res.placed)) if (expect) expect[i] = d;
      placed += res.placed;
      if (res.reason !== 'hidden') return { ...res, placed };
    }
    return { ok: true, placed, reason: '', at: -1 };
  }
  // what went wrong with put(), for the status line
  const putTrouble = (res, done) => {
    const n = `${done} digit${done === 1 ? '' : 's'}`, where = res.at >= 0 ? ` (${E.cellName(res.at)})` : '';
    if (res.reason === 'changed') return [`Stopped after ${n}: the grid changed (your move, or a new game).`, 'warn'];
    if (res.reason === 'undone') return [`Stopped after ${n}: a digit went into the wrong cell${where} and was put back. Click again to go on.`, 'warn'];
    if (res.reason === 'wrong') return [`Stopped after ${n}: a digit went into the wrong cell${where} — please fix it.`, 'err'];
    return [`Stopped after ${n}: the site did not take the digit.`, 'err'];
  };
  send(window, { type: 'hello' });
  for (const f of document.querySelectorAll('iframe')) send(f.contentWindow, { type: 'hello' });

  // ---------------------------------------------------------------- what to draw
  function render() {
    const idle = !st;
    panel.classList.toggle('idle', idle);
    $p('.sdkh2-head').title = siteName ? `On ${siteName} · drag to move` : 'Drag to move';
    const D = Dz.blank();
    let card = '';
    if (a) {
      if (showCands === 'cands') { D.plain = true; a.cand.forEach((c, i) => { if (c) (a.usesNotes ? st.notes[i] : c).forEach((d) => D.show[i].add(d)); }); }
      if (showCands === 'opt') { D.plain = true; optimized().forEach((c, i) => { if (c) c.forEach((d) => D.show[i].add(d)); }); }
      if (view === 'assist') card = renderAssist(D);
      else if (view === 'one') {
        const sg = a.singles[0];
        if (sg) { Dz.single(D, sg, 3, a, st); card = `<div class="t">${X.assistWhat({ cat: 'single', item: sg })}</div><small>${Dz.singleWhy(sg)}</small>`; }
        else card = '<div class="t">No single right now</div><small>Try 🧭 Assist.</small>';
      } else if (view && view.cat) {
        if (hover) { hover.cat === 'single' ? Dz.single(D, hover.item, 3, a, st) : Dz.hint(D, hover.item, 3, a, st.grid); }
        else if (view.cat === 'single') a.singles.forEach((sg) => Dz.single(D, sg, 1, a, st));
        else a[view.cat].forEach((g) => Dz.hint(D, g, 1, a, st.grid));
      }
    } else if (st && wrong) {
      wrong.cells.forEach((i) => { D.cls[i].add('dead'); D.frames[i].push({ conflict: true }); });
      const names = wrong.cells.slice(0, 4).map((i) => E.cellName(i)).join(', ');
      card = `<div class="t">A digit on the board is wrong</div><small>${wrong.clash ? 'The same digit twice in a row, column or box' : 'No solution fits the digits typed in'}${
        wrong.cells.length ? ` — ${wrong.cells.length === 1 ? 'the culprit is' : 'one of these is wrong'}: <b>${names}${wrong.cells.length > 4 ? '…' : ''}</b> (red). Fix it and the hints come back.` : '.'}</small>`;
    } else if (st && view && !st.grid.includes(0)) card = '<div class="t">Solved 🎉</div>';
    if (!showCands) D.show = D.show.map((s, i) => (D.note[i].size ? s : new Set()));   // only the digits a hint is about
    if (st) for (const [i, d] of Object.entries(pinned)) {
      if (st.grid[i] || st.notes[i].size && !st.notes[i].has(d)) { delete pinned[i]; continue; }
      D.show[i].add(d); D.pinned = pinned;
    }
    if (src) send(src, { type: 'deco', deco: idle ? null : D });
    const cardEl = $p('.sdkh2-card'); cardEl.hidden = !card; cardEl.innerHTML = card;
    panelState();
  }
  function renderAssist(D) {
    const list = X.assistList(a, st);
    let cur = list.find((x) => x.key === assist.key);
    if (!cur) {
      if (assist.key) status(list.length ? '✓ Done — here is the next one.' : '✓ Done.', 'ok');
      let open = list.filter((x) => !assist.skipped.has(x.key));
      if (!open.length && list.length) { assist.skipped.clear(); open = list; }
      cur = open[0] || null; assist.key = cur ? cur.key : null; assist.level = 1;
    }
    assist.cur = cur;
    if (!cur) return '<div class="t">No hint found</div><small>Nothing the panel knows applies here.</small>';
    const x = cur.item, lvl = assist.level;
    let text;
    if (lvl === 1) {
      const look = cur.cat === 'single' ? { cells: X.assistUnit(cur).cells, text: `Something to find in <b>${X.assistUnit(cur).name}</b>.` } : X.hintLook(x);
      look.cells.forEach((j) => D.cls[j].add('look'));
      text = look.text;
    } else if (cur.cat === 'single') { Dz.single(D, x, lvl, a, st); text = X.assistWhat(cur) + (lvl === 3 ? `<br><small>${Dz.singleWhy(x)}</small>` : ''); }
    else { Dz.hint(D, x, lvl, a, st.grid); text = X.assistWhat(cur) + (lvl === 3 ? `<br><small>${X.hintWhy(x)}</small>` : ''); }
    return `<div class="t">${['Where to look', 'What', 'Why'][lvl - 1]}${x.step > 1 ? ` · step ${x.step}` : ''}</div><div>${text}</div>
      <div class="acts">${lvl < 3 ? '<button data-act="more">More ›</button>' : ''}<button data-act="apply" class="main">Apply</button><button data-act="skip">Skip</button></div>`;
  }
  function panelState() {
    for (const b of panel.querySelectorAll('[data-act="assist"]')) b.classList.toggle('on', view === 'assist');
    for (const b of panel.querySelectorAll('[data-act="one"]')) b.classList.toggle('on', view === 'one');
    for (const [k, b] of [['cands', $p('[data-act="cands"]')], ['opt', $p('[data-act="opt"]')]]) {
      b.classList.toggle('on', !canNote && showCands === k);
      b.title = (k === 'cands' ? 'Every possible digit in every empty cell' : 'The candidates already narrowed by pairs, triples, pointing and chains')
        + (canNote ? ' — written as notes in the game' : ' — drawn over the grid (click again to hide)');
    }
    const g = $p('.sdkh2-grade');
    g.hidden = !grade || !st;
    if (grade && st && E.N === 9) {
      g.textContent = `${grade.score}/10`;
      g.style.setProperty('--h', String(Math.round(130 - Math.max(0, grade.score - 1) * 13)));
      g.title = grade.score ? `Like a sudoku.com ${E.GRADE_LEVELS[grade.score - 1]} grid: ${grade.score}/10. Hardest step: ${E.TECH_NAMES[grade.tech]}.` : 'Solved: 0/10';
    } else if (grade && st) {   // the /10 scale is set for 9×9 grids: name the hardest technique instead
      g.textContent = grade.score ? `${E.N}×${E.N}` : 'solved';
      g.style.setProperty('--h', String(Math.round(130 - Math.max(0, (grade.tech || 1) - 1) * 13)));
      g.title = `${E.N}×${E.N} grid. Hardest step: ${E.TECH_NAMES[grade.tech]} (the /10 scale is set for 9×9 grids; the colour goes from green to red with the technique needed).`;
    }
    const n = (c) => (a ? (c === 'single' ? a.singles.length : a[c].length) : 0);
    const li = (c) => {
      const on = view && view.cat === c;
      let h = `<li data-cat="${c}" class="${n(c) ? '' : 'empty'}${on ? ' on' : ''}">${CAT_NAMES[c]}<b>${n(c)}</b></li>`;
      if (on && n(c)) h += '<ol>' + (c === 'single' ? a.singles : a[c]).slice(0, 30).map((x, k) => `<li data-hint="${c}:${k}">${c === 'single' ? X.assistWhat({ cat: 'single', item: x }) : X.hintWhat(x)}</li>`).join('') + '</ol>';
      return h;
    };
    $p('.sdkh2-cats').innerHTML = MAIN_CATS.map(li).join('') + EXPERT_CATS.filter((c) => n(c)).map(li).join('');
  }

  // ---------------------------------------------------------------- actions
  // Finish grid, human-style: one digit at a time at a person's pace (pace.js), stopping on ■ Stop,
  // or when the grid changes under it (the player's move, a new game).
  const finishing = { mode: null, stop: false };
  const FINISH_LABEL = { turbo: '🏁 Finish · turbo', human: '🚶 Finish · human-style' };
  async function finishHuman(steps, btn) {
    const pacer = createPacer(E), expect = st.grid.slice();
    finishing.mode = 'human'; finishing.stop = false;
    btn.textContent = '■ Stop'; btn.classList.add('running');
    status(`Human-style: ${steps.length} digits, ${sdkhRoughly(pacer.estimate(steps))} — click ■ Stop to stop.`, 'ok', 0);
    let placed = 0, end = '';
    try {
      for (const step of steps) {
        const pause = pacer.next(step);
        status(`Human-style ${placed + 1}/${steps.length} · ${E.TECH_NAMES[step.tech]} (${pause.why})…`, 'ok', 0);
        for (let t = 0; t < pause.ms && !finishing.stop; t += 100) await sleep(Math.min(100, pause.ms - t));
        if (finishing.stop) { end = 'stop'; break; }
        if (!st || st.grid.length !== expect.length || st.grid.some((v, j) => v !== expect[j])) { end = 'changed'; break; }
        const res = await put([[step.i, step.d]], 10);
        if (!res.ok) { end = res; break; }
        expect[step.i] = step.d; placed++;
        await sleep(150);   // the site's new state comes back before the next comparison
      }
    } finally {
      finishing.mode = null;
      btn.textContent = FINISH_LABEL.human; btn.classList.remove('running');
    }
    const n = `${placed} digit${placed === 1 ? '' : 's'}`;
    if (end === 'stop') status(`Stopped after ${n}.`, 'warn');
    else if (end === 'changed') status(`Stopped after ${n}: the grid changed (your move, or a new game).`, 'warn');
    else if (end) status(...putTrouble(end, placed));
    else status(`Finished at human pace: ${n}, simplest first.`, 'ok');
  }

  async function act(name, btn) {
    if (!st) return;
    switch (name) {
      case 'cands': case 'opt': {
        if (!canNote) { showCands = showCands === name ? null : name; render(); break; }
        if (!a) return status(wrong ? 'A digit on the board is wrong (red): fix it first.' : 'Nothing to do on this grid.', 'err');
        const target = name === 'cands' ? E.candidates(st.grid).map((c) => (c ? [...c] : [])) : optimized().map((c) => (c ? [...c] : []));
        status('Writing notes…', 'ok');
        const ok = await writeNotes(target), single = ok && ok.single;
        pinned = {};
        if (!ok) { showCands = name; canNote = false; }
        if (single) target.forEach((c, i) => { if (c.length === 1 && !st.grid[i]) pinned[i] = c[0]; });
        render();
        status(!ok ? 'The game did not take the notes — nothing was left in the grid. Drawn over the grid instead.' : (name === 'cands' ? 'Candidates written in every empty cell.' : 'Optimized notes written: narrowed by pairs, triples, pointing and chains.')
          + (single ? ` In ${single} cell${single > 1 ? 's' : ''} only one candidate is left: this site can't keep a single pencil mark (one digit typed is an answer), so it is drawn over the grid instead.` : ''), ok ? 'ok' : 'err');
        break;
      }
      case 'clearv': virt.clear(); if (src) send(src, { type: 'hello' }); status('Notes reset.', 'ok'); break;
      case 'assist': view = view === 'assist' ? null : 'assist'; assist.key = null; assist.skipped.clear(); render(); break;
      case 'one': view = view === 'one' ? null : 'one'; render(); break;
      case 'more': if (assist.level < 3) { assist.level++; render(); } break;
      case 'skip': if (assist.key) { assist.skipped.add(assist.key); assist.key = null; render(); } break;
      case 'apply': {
        const cur = assist.cur;
        if (!cur) break;
        if (cur.cat === 'single') { const res = await put([[cur.item.i, cur.item.d]]); if (!res.ok) status(...putTrouble(res, res.placed)); }
        else { for (const [j, ds] of cur.item.elims) ds.forEach((d) => virt.add(j + ':' + d)); send(src, { type: 'hello' }); }
        break;
      }
      case 'singles': {
        if (!a || !a.singles.length) return status('No single right now.', 'warn');
        const moves = a.singles.map((sg) => [sg.i, sg.d]);
        const res = await put(moves);
        if (!res.ok) { status(...putTrouble(res, res.placed)); break; }
        status(`Filled ${moves.length} cell${moves.length > 1 ? 's' : ''}.`, 'ok'); break;
      }
      case 'turbo': case 'human': {
        if (finishing.mode === name) { finishing.stop = true; return; }   // the running human-style button is ■ Stop
        if (finishing.mode) return;
        if (!btn.classList.contains('armed')) {
          btn.classList.add('armed'); btn.textContent = 'Click to confirm';
          setTimeout(() => { if (finishing.mode !== name) { btn.classList.remove('armed'); btn.textContent = FINISH_LABEL[name]; } }, 4000);
          return;
        }
        btn.classList.remove('armed'); btn.textContent = FINISH_LABEL[name];
        const path = E.solvePath(st.grid);
        if (!path) return status('A digit on the board is wrong (red): fix it first.', 'err');
        view = null; render();
        if (name === 'turbo') {
          status(`Finishing: ${path.steps.length} digits, simplest first…`, 'ok');
          const res = await put(path.steps.map((s) => [s.i, s.d]), 40);
          if (!res.ok) { status(...putTrouble(res, res.placed)); break; }
          status('Finished.', 'ok'); break;
        }
        await finishHuman(path.steps, btn);
        break;
      }
    }
  }
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (b) { act(b.dataset.act, b); return; }
    if (e.target.closest('.sdkh2-min')) { panel.classList.toggle('min'); return; }
    const h = e.target.closest('[data-hint]');
    if (h && a) { const [c, k] = h.dataset.hint.split(':'); hover = { cat: c, item: (c === 'single' ? a.singles : a[c])[+k] }; render(); return; }
    const li = e.target.closest('.sdkh2-cats li[data-cat]');
    if (li && !li.classList.contains('empty')) { hover = null; view = view && view.cat === li.dataset.cat ? null : { cat: li.dataset.cat }; render(); }
  });
  panel.addEventListener('mouseover', (e) => {
    const h = e.target.closest('[data-hint]');
    if (!h || !a) return;
    const [c, k] = h.dataset.hint.split(':'), item = (c === 'single' ? a.singles : a[c])[+k];
    if (!hover || hover.item !== item) { hover = { cat: c, item }; render(); }
  });
  $p('.sdkh2-cats').addEventListener('mouseleave', () => { if (hover) { hover = null; render(); } });
  // drag by the title bar; the position is kept per site, in this browser
  const POS = 'sdkh2_pos';
  try { const p = JSON.parse(localStorage.getItem(POS) || 'null'); if (p) Object.assign(panel.style, { left: p.x + 'px', top: p.y + 'px', right: 'auto' }); } catch (e) { /* none */ }
  $p('.sdkh2-head').addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    const r = panel.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    const move = (ev) => {
      const x = Math.max(0, Math.min(innerWidth - 60, ev.clientX - dx)), y = Math.max(0, Math.min(innerHeight - 30, ev.clientY - dy));
      Object.assign(panel.style, { left: x + 'px', top: y + 'px', right: 'auto' });
    };
    const up = () => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up);
      try { const q = panel.getBoundingClientRect(); localStorage.setItem(POS, JSON.stringify({ x: Math.round(q.left), y: Math.round(q.top) })); } catch (err) { /* private mode */ }
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  });
  }
})();
