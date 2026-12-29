# Changelog

Each `## x.y.z` section below becomes the notes of the GitHub release `vx.y.z`
(see `.github/workflows/release.yml`). Add a section here before bumping the
version in `extension/manifest.json`.

## 5.0.1

- **Finish grid: the last empty cell of a row, column or box comes next.** When a row, column or box is one digit short, that digit is the next move (the units of the digit just placed first), before any other single. The status line says so: "last empty cell of row 7". Same digits and same techniques as before, only the order of the easy digits changes (checked on the 800 fingerprint boards).
- **🚶 Human-style pauses follow the technique, not chance.** No more random hesitations: a steady rhythm while the same technique goes on, a pause when it changes, a longer one when a new, harder technique is needed, a short one back to the easy digits; on top, a variation of about ±15% and, now and then (1 step in 12), a few seconds more at random — the status line then adds "a moment".

- **Killer sudoku on sudoku.com, with its cages.** Candidates leave out a digit already in the cell's cage and any digit that can't make the cage's sum with what its other cells can take (a cage of 15 whose other cell can only be 7 or 8 leaves no 6). New hints, in their own group *Cage sums & 45 rule*, come first: cage combinations, cage pointing, and the 45 rule (innies and outies), each explained step by step in Assist. Fill singles, Optimized notes and Finish grid (turbo and human-style) work on Killer puzzles; the badge shows *killer* and the hardest step left. The cages' sums are worked out as the game does, from the cages and solution it keeps with the puzzle. Classic grids are untouched (checked on the 803 fingerprint boards); tested on 40 generated Killer puzzles with no digit given (no wrong hint, 80 of 81 digits found by logic on average) and on a full Killer game on the stand-in page.

- **Finish grid in a background tab.** On NYT, Web Sudoku, LiveSudoku, sudoku-online.org, sudokuonline.io and classic.game, Finish (turbo and human-style), Fill singles and Apply now keep going while you use another tab: these sites take moves in a background tab (checked live on NYT), and the waits are timed by the extension's background worker, so Chrome's slowing of background tabs doesn't stretch the human pace. sudoku.com can't: it takes moves in its drawing loop, which Chrome stops in a background tab — a click on a cell is lost and the digit goes into the cell still selected (seen live). There Finish now pauses — "sudoku.com doesn't take moves while its tab is in the background" — and goes on when you come back, unless the grid changed meanwhile. Kept in view in its own window, it keeps going.
- **⚡ Fill singles fills only the singles you can see**: cells where one digit fits as the board stands, your notes included. Singles that only appear once earlier hints (pairs, pointing…) are applied are left for you — the status says how many, and 🧭 Assist leads to them. Before, it filled those too.
- **Every digit is checked once typed**, on every site: if one ever lands in another cell, it is taken back (with sudoku.com's Undo, or by putting the cell back elsewhere) and Finish stops, naming the cell. A digit you type yourself during the run is never undone: Finish just stops ("the grid changed").

## 5.0.0

Sudoku Hint Panel goes beyond sudoku.com: the same help on the most visited sudoku sites, and on any grid from 4×4 to 16×16.

- **Other sudoku sites.** The panel now also works on The New York Times, Web Sudoku, LiveSudoku, sudoku-online.org, sudokuonline.io and classic.game (Solo and Daily, including its 6×6 Easy grids; never in Race, played against others): difficulty badge, candidates, step by step assist, ONE single, Fill singles, Finish grid and every hint by technique, typed through each site's own controls. ✎ Candidates and ✎ Optimized write notes into the game where the site has them (NYT candidates, LiveSudoku pencil marks, sudokuonline.io and classic.game notes) and draw them over the grid elsewhere.
- **Any grid — 4×4 to 16×16.** The toolbar button opens a page where you paste or type any sudoku (4×4, 6×6, 8×8, 9×9, 12×12, 16×16) and get the same help: notes, step by step assist, Fill singles, Finish grid in solving order, every hint by technique, and a check of the grid (duplicates, no solution, several solutions).
- **Finish grid, two ways.** 🏁 Finish · turbo types the rest as fast as the game takes it; 🚶 Finish · human-style types it at a person's pace, to watch the grid being solved — easy steps quickly, hard ones slowly (longer when a new technique is needed), the easy digits (one digit left in a cell, the only place in a box) under a second each, runs of the same digit faster, the odd hesitation (rarer and shorter on the easy digits): about half a minute for an easy grid, 1½ to 2 minutes for an extreme one, each step's technique named in the status line. ■ Stop stops it, and it stops by itself if you type a digit meanwhile. On sudoku.com, the other sites and the any-grid page.
- The solving engine is now its own file (`engine.js`), for grids of any size (4×4 up to 16×16), ready for other sudoku sites and for 16×16 puzzles. Hints, assist order and the difficulty badge on sudoku.com are exactly as before (checked on about 800 boards); Finish grid now starts with the cells where only one digit fits.
- Tests run on every push: the engine (`node tests/run.js`), Finish on a stand-in sudoku.com page, and each other site played end to end on a stand-in of its page.

## 4.3.0

- **🏁 Finish grid solves like a person**: it types the rest of the solution one digit at a time, in the order you could find it — a cell where only one digit fits first, then the only place for a digit in a box, then in a row or column, and the easiest technique that unlocks the next digit when no single is left. If a grid needs more than the panel's techniques, it gives one digit from the solution and carries on.

## 4.2.0

- **Difficulty badge in the title bar**, on sudoku.com's own scale: 1–2 Easy · 3–4 Medium · 5–6 Hard · 7–8 Expert · 9–10 Extreme. It weighs the work left to finish the grid (always taking the easiest step) and the hardest technique needed, calibrated on about 130 sudoku.com puzzles; forcing chains or beyond is 10/10. It goes down as you fill the grid, reads 0/10 once solved, and its tooltip names the matching level and the hardest technique. Not shown on Killer puzzles.
- Fix: after switching difficulty in the page (Easy → Medium…), the panel kept the previous grid or stayed faded. It now follows the grid on screen, and an invisible layer over the board no longer hides it.

## 4.1.0

The first public release with every technique, and a panel laid out by how much help you want.

**The panel, from the least help to the most**
- **1 · Notes** — ✎ Candidates fills every empty cell's notes; ✎ Optimized fills them already narrowed by pairs, triples, pointing and chains. No answers given.
- **2 · Step by step assist** — 🧭 Assist always shows the easiest hint left: where to look, then what, then why, drawn on the grid. It moves on once you apply it; Skip jumps ahead; pairs you have already noted are skipped. ☝ ONE single shows one next move.
- **3 · Fill in** — ⚡ Fill singles, and 🏁 Finish grid (types the solution, after a second click).
- **4 · Advanced** — folded by default: how many hints of each technique exist, shown on the grid on demand, with the reasoning on hover.

**Techniques, from the simplest**
- Single option · Pointing (both directions, incl. claiming) · Pairs & triples (naked and hidden) · Chains (coloring).
- Expert techniques, folded away: quads, X-wing & fish (swordfish, jellyfish), wings (XY, XYZ, W), unique rectangles, long chains (X- and XY-chains) and forcing chains.
- A harder technique is only used when everything simpler finds nothing.

**Also**
- A note erased by mistake is detected and shown, instead of producing a wrong hint.
- Each single gets its simplest explanation; hint cells show only the digits possible in them.
- The panel goes quiet when no game is on screen, and draws on cells partly outside the window.

## 3.0.0

First release on the Chrome Web Store: hint panel for sudoku.com with candidates, single options, pairs & triples and pointing, live updates, a movable panel, special editions and the daily challenge.
