# Sudoku Hint Panel

A free, open-source Chrome extension that helps you **learn sudoku techniques** on [sudoku.com](https://sudoku.com). It tells you whether a step is available, which technique it uses and where — at the level of help you choose, one hint at a time if you like.

![Overview](store/screenshot-1-overview.png)

> Independent project — not affiliated with, endorsed by, or sponsored by Easybrain (sudoku.com), The New York Times or any of the other sites it works on.

## Learn at your own level

- **Just the counts.** The panel shows how many hints of each kind exist right now. Nothing is drawn on the grid until you open a category.
- **One technique.** Click a category to see its hints, drawn faintly on the grid. It stays on until you click it again, so you can move to the grid and hover its hints one by one.
- **One hint.** **☝ ONE single** shows a single next move, easiest first, and keeps it until you fill the cell.
- **Step by step assist.** **🧭 Assist** walks you through the puzzle one hint at a time, from the simplest technique to the most complex: first only *where* to look, then on click *what* (the technique and its cells), then *why* (the reasoning drawn on the grid). Once you apply it, the next one appears; **Skip** jumps ahead. Pairs and triples you have already noted are skipped.
- **The reasoning.** With a category on, hover one of its hints on the grid to see it in full, with the earlier hints it relies on and the notes they erase — so next time you can spot it yourself.
- **Why it's a single — drawn on the grid.** Hover a green single on the grid. Blue circles mark the placed digits that rule out the other options; light shading shows where to look; for “only place” singles, a grey × marks every other cell of that row, column or box. Red appears only when an earlier hint was needed: what it erased, and its cells outlined with its digits.

![Step by step assist](store/screenshot-2-assist.png)

## Other sudoku sites

The same panel works on the most visited sudoku sites after sudoku.com: **The New York Times** (nytimes.com/puzzles/sudoku), **Web Sudoku**, **LiveSudoku**, **sudoku-online.org**, **sudokuonline.io** and **classic.game** (Solo and Daily; its Easy level is a 6×6 grid, and Race, played against others, is left alone). It appears when a grid is on screen: difficulty badge, ✎ Candidates and ✎ Optimized notes, step by step assist (where → what → why, then Apply), ONE single, Fill singles, Finish grid in solving order, and every hint by technique. Digits are typed through the site's own controls, so they count as your moves there. Where the site has notes — the NYT's candidates, LiveSudoku's pencil marks, sudokuonline.io's and classic.game's notes — the panel reads yours and ✎ Candidates / ✎ Optimized write them into the game (toggling only what differs); on Web Sudoku and sudoku-online.org they are drawn over the grid, and Apply on a pair or pointing hint keeps the erased notes in the panel. Assist marks cells in violet, so its marks never look like the site's own yellow or blue highlights.

## Any grid — 4×4 to 16×16

Click the extension's toolbar button to open **any grid**: paste a sudoku from anywhere (a site, a book, a newspaper) or type it, in any size — 4×4, 6×6, 8×8, 9×9, 12×12 or 16×16 (1–9 then A–G, hex 0–F, or numbers). The same help works there: notes and optimized notes, step by step assist (where → what → why, then Apply), Fill singles, Finish grid in solving order, and every hint by technique. It also checks the grid: a digit twice in a row, column or box, no solution, or several solutions. The page runs entirely in your browser and keeps your last grid on your device.

![Any grid, up to 16×16](store/screenshot-4-any-grid.png)

## Techniques

Listed from the simplest help to the most advanced, as in the panel. A technique is only used when everything simpler finds nothing (and, from Chains on, only when no single is left to place), so the hints stay as easy as the grid allows.

| Category | What it finds |
|---|---|
| **Single option** | A cell where only one digit fits (“only digit here”), or a digit with one place left in a row, column or box (“only 7 in row 6”). Shown in green — the only green on the board. |
| **Pointing** | All of a box's candidates for a digit lie in one row or column: that digit can be erased from the rest of the line, outside the box. And the other way round (also called claiming): all of a row's or column's candidates for a digit lie in one box, so that digit can be erased from the rest of the box. |
| **Pairs & triples** | 2 cells of a row, column or box sharing the same 2 candidates (or 3 sharing 3): those digits can be erased from the rest of that unit. **Hidden** pairs & triples too: 2 digits that fit in only the same 2 cells of a unit (or 3 in 3) — those cells' other candidates can be erased. |
| **Chains** | Where a digit has only two places in a row, column or box, one of them holds it: linked together, these cells alternate between two colours, and one colour holds all of that digit (“coloring”). A colour that would put the digit twice in one unit is wrong, so its cells lose it; a cell that sees both colours can't hold it. Drawn as blue and orange cells with their links. |

**Expert techniques** (a folded group at the end of the list):

| Category | What it finds |
|---|---|
| **Quads** | Naked and hidden quads: 4 cells holding 4 digits between them, or 4 digits fitting only in 4 cells. |
| **X-wing & fish** | X-wing, swordfish, jellyfish: in 2 (3, 4) rows a digit fits only within the same 2 (3, 4) columns — or the other way round — so it goes from the rest of those columns. |
| **Wings** | XY-wing, XYZ-wing and W-wing: cells with two or three notes that, whichever way they go, put a digit in one of two places — cells seeing both lose it. |
| **Unique rectangles** | Four cells on two rows, two columns and two boxes, three of them holding only the same pair: the fourth can't be either digit, or the puzzle would have two solutions. |
| **Long chains** | X-chains (one digit, alternating “only two places” and “see each other” links) and XY-chains (cells with two notes passing one on): one of the two ends holds the digit, so cells seeing both ends lose it. |
| **Forcing chains** | The last resort: if this cell were 5, the singles that follow would leave a cell or a unit with no possible digit — so it isn't 5. The cell tried, the singles that follow (grey) and where it breaks (red) are drawn. |

![Expert techniques](store/screenshot-5-expert.png)

On a test set of generated hard puzzles, the panel's own hints solve them all; on the very hardest grids ever designed, it may still run out — **🏁 Finish grid** (turbo or human-style) always works.

**Chained hints:** every erasure a hint allows is applied and the search runs again until nothing new appears, so hints that only exist after earlier ones are found too. They are tagged **step 2, step 3…**.

![Reasoning](store/screenshot-3-reasoning.png)

## Tools

The panel is laid out by how much help you want, from least to most. **4 · Advanced** starts folded, showing just how many hints exist; click its title to unfold it (it stays as you leave it).

| Section | Button | Shortcut | Action |
|---|---|---|---|
| **1 · Notes** — no answers given | ✎ Candidates | Alt+Shift+C | Sets every empty cell's pencil notes to the digits still possible there. |
| | ✎ Optimized | Alt+Shift+N | Same, then erases every note that pairs, triples and pointing rule out, chained until nothing changes. |
| **2 · Step by step assist** — one hint at a time | 🧭 Assist | Alt+Shift+A | One hint at a time, easiest first — where, then what, then why. Alt+Shift+A again reveals the next level. |
| | ☝ ONE single | Alt+Shift+O | Shows one single option (easiest first); click again for another. |
| **3 · Fill in** — answers typed for you | ⚡ Fill singles | Alt+Shift+F | Types the digit into every cell where only one digit fits as the board stands (your notes included). Singles that only appear once earlier hints are applied are left for you; 🧭 Assist leads to them. |
| | 🏁 Finish · turbo | — | Types the rest of the solution one digit at a time, in the order you could find it: the last empty cell of a row, column or box first, then cells where only one digit fits, then the other singles, then the simplest technique that unlocks the next digit — as fast as the game takes it. For when you're stuck for good. Click twice to confirm. |
| | 🚶 Finish · human-style | — | The same order at a person's pace, to watch the grid being solved. The pauses follow the technique, not chance: a steady rhythm while the same technique goes on (quicker for the same digit again or a cell next door), a pause when it changes, a longer one for a new, harder technique, and now and then a few seconds more at random; the last empty cell of a row, column or box quickest, then the other easy digits under a second each. About half a minute for an easy grid, a minute or more for an extreme one. The status line names each step and its pause. Click it again (■ Stop) to stop; it stops by itself if you type a digit meanwhile. Click twice to confirm. |
| **4 · Advanced** — all hints at once | Category titles | Alt+Shift+H / L / P / K | Show or hide singles / pointing / pairs & triples / chains on the grid; **Expert techniques** unfolds the rest. |

**Difficulty badge.** The title bar shows how hard what's left of the grid is, on sudoku.com's own scale: 1–2 Easy · 3–4 Medium · 5–6 Hard · 7–8 Expert · 9–10 Extreme. It counts the work needed to finish from here, always taking the easiest step, and how hard the hardest step is (calibrated on about 130 sudoku.com puzzles; a grid that needs forcing chains is 10/10). It goes down as you fill the grid and reads 0/10 when it's solved. Hover it for the matching level and the hardest technique.

The panel can be dragged anywhere (double-click its title bar to reset it), updates live as you play, works on a brand-new grid before your first move, and never draws over a site pop-up. When no game is in play (finished, hidden behind a pop-up or an ad, or no board on the page) it shrinks to a faded title bar, with no messages or numbers, until a grid is back.

## Fair play

Regular games on sudoku.com also count for its tournaments and leaderboards. Hints give you an advantage other players don't have there — use them to learn, and play ranked games on your own.

## Install

- **Chrome Web Store:** [Sudoku Hint Panel](https://chromewebstore.google.com/detail/sudoku-hint-panel/bhhgadcdhbondeacamocgieacckjbcon)
- **From source:** download this repository, open `chrome://extensions`, switch on **Developer mode**, click **Load unpacked** and select the `extension` folder.

Works on Classic and Killer games, the daily challenge and special editions (e.g. Storybook). Requires Chrome 111 or later.

**Killer puzzles:** the cages count. Candidates leave out a digit already in the cell's cage and any digit that can't make the cage's sum with what its other cells can take (in a cage of 15 whose other cell can only be 7 or 8, no 6: it would need a 9), so a one-cell cage or a cage's last cell is a single right away. Three Killer techniques come first among the hints, in their own group *Cage sums & 45 rule*: **cage combinations** (with the notes around it, only some ways to make the sum fit), **cage pointing** (a digit every combination of a cage needs, whose places lie in one row, column or box), and **the 45 rule** (a row, column or box adds up to 45: the cells outside its whole cages, or the cells its cages have outside it, make the rest). Unique rectangles are off on Killer grids, since cage sums usually forbid the swap they rely on. Finish grid works, simplest first; the badge shows *killer* and, on hover, the hardest step left (the /10 scale is set on classic grids). The cages and their sums are worked out as the game does, from the cages and solution sudoku.com keeps with the puzzle; only the sums are used.

## How it works

sudoku.com draws its grid on a canvas, but keeps the live game (digits, notes, mistakes) in the page's local storage and loads each new puzzle from its own API. The extension:

- `page-bridge.js` (runs in the page) notices when the game saves a move or loads a puzzle, so hints refresh instantly;
- `pace.js` sets the pace of 🚶 Finish · human-style (no page code; tested by `tests/pace.js`).
- `engine.js` is the solver: candidates, every technique above (chained until nothing new appears), the difficulty grade and the Finish grid order. It has no page code, works for any grid size (4×4, 6×6, 9×9, 12×12, 16×16…), and is what the tests run;
- `explain.js` holds what each hint says (where to look, what, why) and the assist order;
- `content.js` reads the game state, asks the engine, and draws a light overlay and the panel;
- `sites.js` holds one small adapter per other site (read the grid, type a digit), `site-panel.js` the panel and overlay there (the panel in the page, the overlay in the frame that shows the grid), and `deco.js` what to draw for a hint, shared with the *any grid* page;
- `solver.html` / `solver.js` is the *any grid* page, with the engine in a background thread (`solver-worker.js`); `background.js` opens it from the toolbar button;
- the action buttons play through the same inputs a player uses — a click on the cell, the pencil toggle, a digit key — so everything stays in the game's undo history.

Notes you take are used once every empty cell has some (for example after **Candidates**); before that, hints come from the placed digits only, so a few reminder notes never cause a wrong hint. If a note was erased by mistake (it rules out the digit that really goes there), the panel says so, shows where when you hover the warning, and ignores your notes until it's fixed — so a slip never turns into a wrong hint. When an explanation relies on a note you erased yourself, that cell shows ✎ instead of ×.

## Tests

`node tests/run.js` (Node 18+, no install) runs the engine tests, also on every push (GitHub Actions):
- **9×9 continuity** — everything the panel can show (hints, singles, steps, notes checks, grade, Finish grid order, each technique) is fingerprinted on about 800 boards — real sudoku.com puzzles at every level, part-filled, with notes, with a note erased by mistake, and real played games — and must match the recorded fingerprints exactly;
- **hint texts and assist order** — the same boards, fingerprinted for every text the panel shows and the order Assist follows;
- **Finish on sudoku.com** — `python3 tests/browser/test_sudoku_com.py` plays the store's stand-in sudoku.com page: turbo and human-style solve it, ■ Stop stops, a digit typed meanwhile stops it.
- **other sites** — `python3 tests/browser/test_sites.py` loads the extension in Chromium and plays each supported site's stand-in page (same DOM and controls as the real site) end to end: panel, badge, assist, Apply, Finish grid;
- **every grid size** — 4×4, 6×6 (both box shapes), 9×9, 12×12 and 16×16 puzzles are generated and solved like a player: no hint may contradict the solution, every grid must be finished, and Finish grid's order must be valid.

## Privacy

No data is collected or sent anywhere; see [PRIVACY.md](PRIVACY.md).

## Limits

- **Fill singles** and **Finish grid** won't run while a wrong digit is on the board. On a brand-new Killer puzzle the cages are read from the puzzle as it loads; if the page was opened on a puzzle already loaded and not yet saved, the hints appear after the first move.
- The extension depends on how sudoku.com stores its games; if the site changes, the panel shows a message instead of guessing. Issues and pull requests are welcome.

## License

[MIT](LICENSE)
