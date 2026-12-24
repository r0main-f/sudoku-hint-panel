#!/usr/bin/env python3
"""Finish grid on the sudoku.com panel (content.js), on the store's stand-in page (store/tools/stage.html)
made playable: a click selects a cell, a digit key types it into the saved game, as on sudoku.com.
  python3 tests/browser/test_sudoku_com.py
Checks: Finish · turbo solves it; Finish · human-style solves it (50× faster for the test), ■ Stop stops
it, and it stops by itself when the player types a digit meanwhile.
Background tab: in Chrome a background tab's game stops drawing and can miss the click that selects the
cell, so the next key goes into the cell still selected. The stand-in does the same while
data-sdkh-test-hidden="1" is on <html>: the panel must wait, type nothing wrong, and go on when back.
A misdirected key (one click dropped on purpose) must be caught and undone with the game's Undo."""
import json, os, sys
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
EXT, STAGE = os.path.join(ROOT, 'extension'), os.path.join(ROOT, 'store', 'tools', 'stage.html')
JS = '\n'.join(open(os.path.join(EXT, f)).read() for f in ['engine.js', 'explain.js', 'pace.js', 'content.js'])
CSS = open(os.path.join(EXT, 'content.css')).read()
P = '000041090004000006080000070000500000007300800002060305649802000721906000358000000'
GAME = json.dumps({"values": [{"val": int(c), "editable": c == '0', "conflict": False, "mistake": False} for c in P], "notes": [None] * 81, "mode": "classic", "id": 1})
PLAY = """(() => { const KEY = window.SDKH_KEY || 'main_game'; const cv = document.querySelector('#game canvas'); let sel = -1; const history = []; window.dropClicks = 0;
  const hidden = () => document.documentElement.dataset.sdkhTestHidden === '1';
  cv.addEventListener('click', (e) => { if (hidden() || window.dropClicks > 0) { window.dropClicks = Math.max(0, window.dropClicks - 1); return; }   // like a background tab: the click is lost
    const r = cv.getBoundingClientRect(); sel = Math.floor((e.clientY - r.top) / r.height * 9) * 9 + Math.floor((e.clientX - r.left) / r.width * 9); });
  document.addEventListener('keydown', (e) => { const d = e.keyCode - 48; if (sel < 0 || d < 1 || d > 9) return;
    const g = JSON.parse(localStorage[KEY]); if (!g.values[sel].editable) return; history.push([sel, g.values[sel].val]); g.values[sel].val = d; localStorage[KEY] = JSON.stringify(g); draw(); });
  document.querySelector('.game-controls-undo').addEventListener('mouseup', () => { const h = history.pop(); if (!h) return;
    const g = JSON.parse(localStorage[KEY]); g.values[h[0]].val = h[1]; localStorage[KEY] = JSON.stringify(g); draw(); });
  window.solution = () => { const v = JSON.parse(localStorage[KEY]).values.map((x, i) => (x.editable ? 0 : x.val));
    const ok = (i, d) => { const r = Math.floor(i / 9), c = i % 9; for (let k = 0; k < 9; k++) if (v[r * 9 + k] === d || v[k * 9 + c] === d || v[(Math.floor(r / 3) * 3 + Math.floor(k / 3)) * 9 + Math.floor(c / 3) * 3 + k % 3] === d) return false; return true; };
    const go = () => { const i = v.indexOf(0); if (i < 0) return true; for (let d = 1; d <= 9; d++) if (ok(i, d)) { v[i] = d; if (go()) return true; v[i] = 0; } return false; };
    go(); return v; };
  window.wrongDigits = () => { const s = solution(); return JSON.parse(localStorage[KEY]).values.filter((x, i) => x.val && x.val !== s[i]).length; };
  window.typeOne = () => { const g = JSON.parse(localStorage[KEY]), v = g.values.map((x) => x.val);   // the player's move: the right digit in the first empty cell
    const ok = (i, d) => { const r = Math.floor(i / 9), c = i % 9; for (let k = 0; k < 9; k++) if (v[r * 9 + k] === d || v[k * 9 + c] === d || v[(Math.floor(r / 3) * 3 + Math.floor(k / 3)) * 9 + Math.floor(c / 3) * 3 + k % 3] === d) return false; return true; };
    const go = () => { const i = v.indexOf(0); if (i < 0) return true; for (let d = 1; d <= 9; d++) if (ok(i, d)) { v[i] = d; if (go()) return true; v[i] = 0; } return false; };
    const k = g.values.findIndex((x) => !x.val); go(); g.values[k].val = v[k]; localStorage[KEY] = JSON.stringify(g); draw(); };
})()"""
bad = 0
def check(cond, what):
    global bad
    print(('   ✓ ' if cond else '   ✗ ') + what)
    if not cond: bad += 1

with sync_playwright() as p:
    b = p.chromium.launch()
    def page(game=None, key='main_game', killer=False):
        pg = b.new_page(viewport={"width": 1280, "height": 800}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('file://' + STAGE)
        pg.evaluate("([s, k, killer]) => { localStorage.clear(); localStorage.setItem('main_game', s); localStorage.setItem(k, s); localStorage.setItem('sdkh_fairplay_ok', '1');"
                    " window.SDKH_KEY = k; if (killer) document.documentElement.dataset.sdkhType = 'killer'; draw(); }", [game or GAME, key, killer])
        pg.evaluate(PLAY); pg.add_style_tag(content=CSS); pg.add_script_tag(content=JS); pg.wait_for_timeout(600)
        return pg, errs
    t = lambda pg, s: pg.evaluate(f"(document.querySelector('{s}')||{{}}).textContent||''")
    empty = lambda pg: pg.evaluate("JSON.parse(localStorage[window.SDKH_KEY || 'main_game']).values.filter(v => !v.val).length")
    twice = lambda pg, act: (pg.click(f'.sdkh-panel [data-act={act}]'), pg.click(f'.sdkh-panel [data-act={act}]'))

    print('== sudoku.com · Fill singles: only the singles visible on the board')
    pg, errs = page(); n0 = empty(pg); pg.click('.sdkh-panel [data-act=fill]'); pg.wait_for_timeout(2500)
    check(n0 - empty(pg) == 2 and pg.evaluate('wrongDigits()') == 0 and t(pg, '.sdkh-status').startswith('Filled 2 cells'),
          f"typed the 2 visible singles, not the 18 that need an earlier hint ({n0 - empty(pg)} typed: {t(pg, '.sdkh-status')[:50]})")
    pg.close()

    print('== sudoku.com · Killer (cages and solution as sudoku.com saves them, no digit given)')
    K = json.load(open(os.path.join(ROOT, 'tests', 'fixtures', 'killer-sample.json')))
    KGAME = json.dumps({"values": [{"val": 0, "editable": True, "conflict": False, "mistake": False} for _ in range(81)], "notes": [None] * 81,
                        "mode": "killer", "id": 2, "cages": K['cages'], "solution": K['solution']})
    ksol = K['solution']
    kwrong = lambda pg: pg.evaluate("s => JSON.parse(localStorage.main_game_killer).values.filter((x, i) => x.val && x.val !== s[i]).length", ksol)
    pg, errs = page(KGAME, 'main_game_killer', True)
    badge = t(pg, '.sdkh-grade'); cages_n = pg.evaluate("(() => { const el = document.querySelector('.sdkh-cat[data-cat=cages]'); return el && !el.hidden ? +el.querySelector('.sdkh-count').textContent : -1; })()")
    check(badge == 'killer' and 'Hardest step' in pg.evaluate("document.querySelector('.sdkh-grade').title") or 'hardest step' in pg.evaluate("document.querySelector('.sdkh-grade').title"),
          f"badge: killer, with the hardest step ({badge}: {pg.evaluate('document.querySelector(`.sdkh-grade`).title')[:60]})")
    check(cages_n > 0, f'cage hints listed: Cage sums & 45 rule ({cages_n})')
    n0 = empty(pg); pg.click('.sdkh-panel [data-act=fill]'); pg.wait_for_timeout(2000)
    check(0 < n0 - empty(pg) and kwrong(pg) == 0, f"Fill singles on a killer: {n0 - empty(pg)} digits (one-cell cages, last cells), all right ({t(pg, '.sdkh-status')[:40]})")
    pg.click('.sdkh-panel [data-act=assist]'); pg.wait_for_timeout(400)
    seen_cage = False
    for _ in range(3):   # where to look → what → why
        card = pg.evaluate("(document.querySelector('.sdkh-assist .sdkh-assist-text') || {}).textContent || ''")
        seen_cage = seen_cage or 'cage' in card.lower() or '45' in card
        pg.evaluate("(() => { const b = [...document.querySelectorAll('.sdkh-assist-btns button')].find((x) => /next|more|›/i.test(x.textContent)); if (b) b.click(); })()"); pg.wait_for_timeout(300)
    check(seen_cage and not errs, 'Assist explains a cage hint: ' + card[:110].replace('\n', ' '))
    pg.click('.sdkh-panel [data-act=assist]'); pg.wait_for_timeout(200)
    twice(pg, 'turbo'); pg.wait_for_timeout(6000)
    check(empty(pg) == 0 and kwrong(pg) == 0 and t(pg, '.sdkh-status').startswith('Finished'), f"Finish · turbo solves the killer, every digit right ({t(pg, '.sdkh-status')[:70]})")
    check(not errs, 'no page errors ' + (str(errs) if errs else '')); pg.close()
    pg, errs = page(KGAME, 'main_game_killer', True)
    pg.evaluate("document.documentElement.dataset.sdkhPaceScale = '0.02'"); twice(pg, 'human')
    for _ in range(80):
        pg.wait_for_timeout(500)
        if not t(pg, '.sdkh-status').startswith('Human-style'): break
    check(empty(pg) == 0 and kwrong(pg) == 0 and 'Finished at human pace' in t(pg, '.sdkh-status'), f"Finish · human-style solves it too ({t(pg, '.sdkh-status')[:50]})")
    check(not errs, 'no page errors ' + (str(errs) if errs else '')); pg.close()

    print('== sudoku.com · Finish · turbo')
    pg, errs = page(); twice(pg, 'turbo'); pg.wait_for_timeout(4000)
    check(empty(pg) == 0 and t(pg, '.sdkh-status').startswith('Finished:'), f"turbo solved it ({t(pg, '.sdkh-status')[:50]})")
    check(not errs, 'no page errors ' + (str(errs) if errs else '')); pg.close()

    print('== sudoku.com · Finish · human-style')
    pg, errs = page(); n0 = empty(pg)
    pg.evaluate("document.documentElement.dataset.sdkhPaceScale = '0.3'"); twice(pg, 'human'); pg.wait_for_timeout(3500)
    running = t(pg, '.sdkh-panel [data-act=human]'); pg.click('.sdkh-panel [data-act=human]'); pg.wait_for_timeout(700)
    check(running == '■ Stop' and t(pg, '.sdkh-status').startswith('Stopped after') and 0 < n0 - empty(pg) < n0
          and t(pg, '.sdkh-panel [data-act=human]') == '🚶 Finish · human-style', f"■ Stop stops it ({t(pg, '.sdkh-status')[:40]}, {n0 - empty(pg)} typed)")
    twice(pg, 'human'); pg.wait_for_timeout(1500); pg.evaluate('typeOne()'); pg.wait_for_timeout(2500)
    check('the grid changed' in t(pg, '.sdkh-status'), 'stops when the player types meanwhile: ' + t(pg, '.sdkh-status')[:60])
    pg.evaluate("document.documentElement.dataset.sdkhPaceScale = '0.02'"); twice(pg, 'human')
    for _ in range(60):
        pg.wait_for_timeout(500)
        if not t(pg, '.sdkh-status').startswith('Human-style'): break
    check(empty(pg) == 0 and 'Finished at human pace' in t(pg, '.sdkh-status'), f"human-style solved it ({t(pg, '.sdkh-status')[:50]})")
    check(not errs, 'no page errors ' + (str(errs) if errs else '')); pg.close()

    print('== sudoku.com · tab in the background during Finish')
    for mode in ('human', 'turbo'):
        pg, errs = page(); hide = lambda on: pg.evaluate(f"document.documentElement.dataset.sdkhTestHidden = '{'1' if on else '0'}'")
        pg.evaluate("document.documentElement.dataset.sdkhPaceScale = '0.1'"); twice(pg, mode)
        pg.wait_for_timeout(1200 if mode == 'human' else 60); hide(True); pg.wait_for_timeout(600)
        n1 = empty(pg); pg.wait_for_timeout(2500); n2 = empty(pg)
        paused = t(pg, '.sdkh-status')
        check(n1 == n2 and 'background' in paused, f"{mode}: nothing typed while the tab is hidden ({n1 - n2}), status: {paused[:45]}")
        hide(False)
        for _ in range(80):
            pg.wait_for_timeout(500)
            if empty(pg) == 0 or t(pg, '.sdkh-status').startswith('Stopped'): break
        check(empty(pg) == 0 and pg.evaluate('wrongDigits()') == 0, f"{mode}: went on when back, solved with no wrong digit ({t(pg, '.sdkh-status')[:50]})")
        check(not errs, 'no page errors ' + (str(errs) if errs else '')); pg.close()

    print('== sudoku.com · a digit that lands in the wrong cell is caught and undone')
    for mode in ('human', 'turbo'):
        pg, errs = page(); pg.evaluate("document.documentElement.dataset.sdkhPaceScale = '0.05'"); twice(pg, mode)
        pg.wait_for_timeout(900 if mode == 'human' else 150); pg.evaluate('dropClicks = 1')
        for _ in range(40):
            pg.wait_for_timeout(250)
            if t(pg, '.sdkh-status').startswith('Stopped'): break
        st = t(pg, '.sdkh-status')
        check('wrong cell' in st and 'undone' in st and pg.evaluate('wrongDigits()') == 0, f"{mode}: stopped, the wrong digit undone ({st[:70]})")
        twice(pg, mode)
        for _ in range(80):
            pg.wait_for_timeout(500)
            if empty(pg) == 0 or t(pg, '.sdkh-status').startswith('Stopped'): break
        check(empty(pg) == 0 and pg.evaluate('wrongDigits()') == 0, f'{mode}: Finish again solves it')
        check(not errs, 'no page errors ' + (str(errs) if errs else '')); pg.close()
    b.close()
print('\n✓ sudoku.com finish passed' if not bad else f'\n✗ {bad} failed'); sys.exit(1 if bad else 0)
