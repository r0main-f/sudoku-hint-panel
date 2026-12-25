// Killer sudoku (engine.js setCages): cages from solved grids, no digit given, as on sudoku.com.
//   node tests/killer.js
// Checks, on every puzzle:
//   - the solver finds a solution that respects every cage (and the generated one when it is unique);
//   - no hint ever erases a digit of that solution, and every single is right;
//   - the cage techniques do appear (cage sums, cage pointing, innies, outies);
//   - Finish's path places each digit right, and the panel's techniques reach far;
//   - setCages(null) gives the classic engine back, exactly.
const { createSudokuEngine } = require('../extension/engine.js');
const E = createSudokuEngine(3, 3);
const K = createSudokuEngine(3, 3);   // used for killer, then back to classic
let bad = 0;
const check = (ok, msg) => { console.log((ok ? '✓ ' : '✗ ') + msg); if (!ok) bad++; };
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// solved grids: the solutions of the fingerprint boards
const G = require('./golden-9x9.js');
const sols = [];
for (const [, grid] of G.boards(E)) { const s = E.solveGrid(grid); if (s && !sols.some((t) => t.join('') === s.join(''))) sols.push(s.slice()); if (sols.length >= 40) break; }

// cages: grown from random cells to 1-5 cells, neighbours only (like sudoku.com's)
function makeCages(sol, rnd) {
  const left = new Set(sol.keys()), cages = [];
  const nb = (i) => [i - 9, i + 9, i % 9 ? i - 1 : -1, i % 9 < 8 ? i + 1 : -1].filter((j) => j >= 0 && j < 81);
  while (left.size) {
    const start = [...left][Math.floor(rnd() * left.size)], size = 1 + Math.floor(rnd() * rnd() * 5) + (rnd() < 0.7 ? 1 : 0);
    const cells = [start]; left.delete(start);
    while (cells.length < Math.min(size, 5)) {
      const opts = cells.flatMap(nb).filter((j) => left.has(j) && !cells.some((c) => sol[c] === sol[j]));
      if (!opts.length) break;
      const j = opts[Math.floor(rnd() * opts.length)]; cells.push(j); left.delete(j);
    }
    cages.push({ cells, sum: cells.reduce((t, i) => t + sol[i], 0) });
  }
  return cages;
}
// solutions of a killer puzzle, up to 2 (to know whether it is unique)
function count(cages, limit = 2) {
  const cageOf = []; cages.forEach((c, k) => c.cells.forEach((i) => { cageOf[i] = k; }));
  const g = Array(81).fill(0); let n = 0, budget = 3000000;
  const ok = (i, d) => {
    for (const p of K.PEERS[i]) if (g[p] === d) return false;
    const c = cages[cageOf[i]]; let s = d, left = 0;
    for (const j of c.cells) if (j !== i) { if (g[j]) s += g[j]; else left++; }
    return left ? s + left <= c.sum && c.sum - s <= 9 * left : s === c.sum;
  };
  const go = () => {
    if (--budget < 0 || n >= limit) return;
    let best = -1, bc = null;
    for (let i = 0; i < 81; i++) if (!g[i]) { const c = []; for (let d = 1; d <= 9; d++) if (ok(i, d)) c.push(d); if (!c.length) return; if (!bc || c.length < bc.length) { best = i; bc = c; } }
    if (best < 0) { n++; return; }
    for (const d of bc) { g[best] = d; go(); }
    g[best] = 0;
  };
  go();
  return budget < 0 ? -1 : n;
}

const rnd = seeded(2024);
const empty = () => Array.from({ length: 81 }, () => new Set());
const seen = { cage: 0, 'cage-pointing': 0, innie: 0, outie: 0 };
let unsupported = 0, supportChecks = 0;
let puzzles = 0, unique = 0, wrongElim = 0, wrongSingle = 0, solvedOK = 0, pathOK = 0, reached = 0, slow = 0, notCovered = 0;
const classicBefore = JSON.stringify(E.analyse({ grid: [...'000041090004000006080000070000500000007300800002060305649802000721906000358000000'].map(Number), notes: empty() }), (k, v) => (v instanceof Set ? [...v] : v instanceof Map ? [...v] : v));
for (const sol of sols) {
  const cages = makeCages(sol, rnd);
  puzzles++;
  if (!K.setCages(cages)) { notCovered++; continue; }
  const u = count(cages);
  if (u === 1) unique++;
  const grid = Array(81).fill(0);
  const t0 = Date.now();
  const s = K.solveGrid(grid);
  if (s && cages.every((c) => c.cells.reduce((t, i) => t + s[i], 0) === c.sum && new Set(c.cells.map((i) => s[i])).size === c.cells.length)
      && K.UNITS.every((un) => new Set(un.cells.map((i) => s[i])).size === 9) && (u !== 1 || s.join('') === sol.join(''))) solvedOK++;
  const ref = u === 1 ? sol : s;
  // hints, as the panel sees them, at a few points of the solve
  for (const frac of [0, 0.25, 0.5]) {
    const g = grid.slice(); sol.forEach((v, i) => { if (u === 1 && ((i * 7919) % 100) / 100 < frac) g[i] = v; });
    // every candidate can make its cage's sum with candidates of the cage's other cells
    // (a cage of 15 whose other cell can only be 7 or 8 leaves no 6: it would need a 9)
    const cand = K.candidates(g);
    for (const c of cages) {
      const free = c.cells.filter((i) => !g[i]);
      const rest = c.sum - c.cells.reduce((t, i) => t + g[i], 0), used = new Set(c.cells.map((i) => g[i]).filter(Boolean));
      for (const i of free) for (const d of cand[i]) {
        supportChecks++;
        const others = free.filter((j) => j !== i);
        const go = (k, left, taken) => (k === others.length ? left === 0 : [...cand[others[k]]].some((x) => !taken.has(x) && x <= left && go(k + 1, left - x, new Set([...taken, x]))));
        if (used.has(d) || !go(0, rest - d, new Set([...used, d]))) unsupported++;
      }
    }
    const a = K.analyse({ grid: g, notes: empty() });
    for (const h of a.hints) { if (h.kind in seen) seen[h.kind]++; for (const [j, ds] of h.elims) if (ref && ds.includes(ref[j]) && u === 1) wrongElim++; }
    for (const sg of a.singles) if (u === 1 && sg.d !== sol[sg.i]) wrongSingle++;
  }
  const p = K.solvePath(grid);
  if (p && p.steps.every((st) => st.d === ref[st.i]) && p.steps.length === 81) pathOK++;
  if (p) reached += 81 - p.unreached;
  if (Date.now() - t0 > 4000) slow++;
}
K.setCages(null);
if (process.argv.includes('--fixture')) {   // a killer puzzle with a unique solution, for the browser test of the sudoku.com panel
  const r2 = seeded(7);
  for (const sol of sols) { const cages = makeCages(sol, r2); K.setCages(cages); if (count(cages) === 1) {
    require('fs').writeFileSync(require('path').join(__dirname, 'fixtures', 'killer-sample.json'), JSON.stringify({ solution: sol, cages: cages.map((c) => c.cells) }) + '\n');
    console.log('wrote tests/fixtures/killer-sample.json:', cages.length, 'cages'); break; } }
  K.setCages(null);
}
const classicAfter = JSON.stringify(K.analyse({ grid: [...'000041090004000006080000070000500000007300800002060305649802000721906000358000000'].map(Number), notes: empty() }), (k, v) => (v instanceof Set ? [...v] : v instanceof Map ? [...v] : v));

check(notCovered === 0, `${puzzles} killer puzzles (no digit given), cages cover every cell`);
check(solvedOK === puzzles, `the solver finds a solution respecting every cage: ${solvedOK}/${puzzles} (${unique} with a unique solution)`);
check(wrongElim === 0 && wrongSingle === 0, `no hint erases a digit of the solution (${wrongElim}), every single right (${wrongSingle})`);
check(unsupported === 0, `every candidate can make its cage's sum with the other cells' candidates (${supportChecks} checked, ${unsupported} not)`);
check(Object.values(seen).every((n) => n > 0), `cage techniques found: ${Object.entries(seen).map(([k, n]) => `${k} ${n}`).join(', ')}`);
check(pathOK === puzzles, `Finish's path places every digit right: ${pathOK}/${puzzles}`);
check(reached / puzzles > 60, `the panel's techniques place ${(reached / puzzles).toFixed(0)} of 81 digits per puzzle on average, by logic`);
check(slow === 0, `each puzzle solved and analysed in under 4 s (${slow} slower)`);
check(classicBefore === classicAfter, 'setCages(null): the classic engine is back, exactly');
process.exit(bad ? 1 : 0);
