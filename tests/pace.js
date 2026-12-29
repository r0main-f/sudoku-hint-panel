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
function pauses(tech, n = 2000, sameDigit = false, full = false) {
  const p = createPacer(E, { random: seeded(7 + tech) }), out = [];
  p.next({ i: 0, d: 1, tech, full: full ? 'row 1' : undefined });
  for (let k = 0; k < n; k++) out.push(p.next({ i: k % 2 ? 80 : 0, d: sameDigit ? 1 : 1 + (k % 9), tech, full: full ? 'row 1' : undefined }).ms);
  return out;
}
const q = (a, f) => a.slice().sort((x, y) => x - y)[Math.floor(f * (a.length - 1))];
const m = [3, 1, 2, 4, 5, 6, 10].map((t) => median(pauses(t)));
check(m.every((v, k) => !k || v > m[k - 1]), `harder steps take longer, a cell with one digit left the quickest of the singles: median ${m.map((v) => (v / 1000).toFixed(1) + ' s').join(' < ')}`);
check(median(pauses(3, 2000, false, true)) < m[0], `the last empty cell of a row, column or box is the quickest: ${(median(pauses(3, 2000, false, true)) / 1000).toFixed(2)} s`);
check(m[0] < 1000 && m[1] < 1300, 'the easy steps are quick: under 1 s for one digit left, about 1 s for the only place in a box');
const all = [1, 5, 10].flatMap((t) => pauses(t));
check(Math.min(...all) >= 250 && Math.max(...all) <= 25000, `every pause between 0.25 s and 25 s (${Math.min(...all)} … ${Math.max(...all)} ms)`);
const p1 = pauses(1), p5 = pauses(5);
{ // within a technique: most pauses close to each other, and a few seconds more now and then
  const typical = q(p1, 0.85) / q(p1, 0.05), extra = p1.filter((v) => v > median(p1) + 900).length / p1.length;
  check(typical < 1.8 && extra > 0.05 && extra < 0.13, `within a technique most pauses stay close (5th to 85th percentile ×${typical.toFixed(2)}), and ${(extra * 100).toFixed(0)}% get a few seconds more`);
}
check(median(pauses(1, 2000, true)) < median(pauses(1)), 'the same digit again goes faster');
{ // the pauses come at technique changes: same steps, alternating kinds vs. one kind
  const steady = createPacer(E, { random: seeded(3) }), switching = createPacer(E, { random: seeded(3) });
  let a = 0, b = 0, up = 0, stay = 0;
  for (let k = 0; k < 400; k++) { const i = (k * 7) % 81, d = 1 + (k % 9); a += steady.next({ i, d, tech: 1 }).ms; b += switching.next({ i, d, tech: k % 2 ? 1 : 3 }).ms; }
  const h = createPacer(E, { random: seeded(5) }); h.next({ i: 0, d: 1, tech: 1 }); h.next({ i: 1, d: 2, tech: 1 });
  up = h.next({ i: 2, d: 3, tech: 5 }).ms; stay = h.next({ i: 3, d: 4, tech: 5 }).ms;
  check(b > a * 1.3 && up > stay * 1.3, `pauses come with a change of technique: switching every step takes ${(b / a).toFixed(1)}× as long; a new, harder technique ${(up / 1000).toFixed(1)} s, then going on with it ${(stay / 1000).toFixed(1)} s`);
}
check(createPacer(E, { scale: 0.02 }).estimate([{ i: 0, d: 1, tech: 1 }]) < 200, 'the test speed-up applies');

// whole grids, sudoku.com levels: easy about a minute, extreme a few
const L = require('./fixtures/sudoku-com-levels.json');
for (const level of Object.keys(L)) {
  const g = [...(L[level].puzzle || L[level].grid || L[level][0].puzzle || L[level][0])].map(Number);
  const path = E.solvePath(g);
  if (level === 'easy') check(path.steps[0].tech === 3, 'the path starts with a cell where only one digit fits');
  const runs = [1, 2, 3, 4, 5].map((s) => { const p = createPacer(E, { random: seeded(s * 101) }); return path.steps.reduce((t, st) => t + p.next(st).ms, 0); });
  const est = createPacer(E).estimate(path.steps), mean = runs.reduce((a, b) => a + b) / runs.length;
  check(est > 20000 && est < 300000 && Math.abs(mean - est) / est < 0.15,
    `${level}: ${path.steps.length} digits, ${roughly(est)} (estimate) — runs ${runs.map((t) => Math.round(t / 1000) + ' s').join(', ')}`);
}
process.exit(bad ? 1 : 0);
