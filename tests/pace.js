// The pace of "Finish · human-style" (extension/pace.js): sensible, bounded, harder steps slower.
//   node tests/pace.js
const { createSudokuEngine } = require('../extension/engine.js');
const { createPacer, roughly } = require('../extension/pace.js');
const E = createSudokuEngine(3, 3);
let bad = 0;
const check = (ok, msg) => { console.log((ok ? '✓ ' : '✗ ') + msg); if (!ok) bad++; };
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const median = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];

// many pauses for one kind of step, always after a step of the same kind elsewhere on the grid
function pauses(tech, n = 2000, sameDigit = false) {
  const p = createPacer(E, { random: seeded(7 + tech) }), out = [];
  p.next({ i: 0, d: 1, tech });
  for (let k = 0; k < n; k++) out.push(p.next({ i: k % 2 ? 80 : 0, d: sameDigit ? 1 : 1 + (k % 9), tech }).ms);
  return out;
}
const m = [3, 1, 2, 4, 5, 6, 10].map((t) => median(pauses(t)));
check(m.every((v, k) => !k || v > m[k - 1]), `harder steps take longer, a cell with one digit left the quickest: median ${m.map((v) => (v / 1000).toFixed(1) + ' s').join(' < ')}`);
check(m[0] < 1000 && m[1] < 1300, 'the easy steps are quick: under 1 s for one digit left, about 1 s for the only place in a box');
const all = [1, 5, 10].flatMap((t) => pauses(t));
check(Math.min(...all) >= 300 && Math.max(...all) <= 25000, `every pause between 0.3 s and 25 s (${Math.min(...all)} … ${Math.max(...all)} ms)`);
const hes = pauses(1).filter((v) => v > 2500).length / 2000, hes5 = pauses(5).filter((v) => v > 9000).length / 2000;
check(hes > 0.02 && hes < 0.1 && hes5 > 0.04, `hesitations now and then: ${(hes * 100).toFixed(0)}% of easy steps pause over 2.5 s, ${(hes5 * 100).toFixed(0)}% of pairs over 9 s`);
check(median(pauses(1, 2000, true)) < median(pauses(1)), 'the same digit again goes faster');
check(createPacer(E, { scale: 0.02 }).estimate([{ i: 0, d: 1, tech: 1 }]) < 200, 'the test speed-up applies');

// whole grids, sudoku.com levels: easy about a minute, extreme a few
const L = require('./fixtures/sudoku-com-levels.json');
for (const level of Object.keys(L)) {
  const g = [...(L[level].puzzle || L[level].grid || L[level][0].puzzle || L[level][0])].map(Number);
  const path = E.solvePath(g);
  if (level === 'easy') check(path.steps[0].tech === 3, 'the path starts with a cell where only one digit fits');
  const runs = [1, 2, 3, 4, 5].map((s) => { const p = createPacer(E, { random: seeded(s * 101) }); return path.steps.reduce((t, st) => t + p.next(st).ms, 0); });
  const est = createPacer(E).estimate(path.steps), mean = runs.reduce((a, b) => a + b) / runs.length;
  check(est > 20000 && est < 300000 && Math.abs(mean - est) / est < 0.35,
    `${level}: ${path.steps.length} digits, ${roughly(est)} (estimate) — runs ${runs.map((t) => Math.round(t / 1000) + ' s').join(', ')}`);
}
process.exit(bad ? 1 : 0);
