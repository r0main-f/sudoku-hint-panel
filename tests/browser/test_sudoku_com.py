#!/usr/bin/env python3
"""Finish grid on the sudoku.com panel (content.js), on the store's stand-in page (store/tools/stage.html)
made playable: a click selects a cell, a digit key types it into the saved game, as on sudoku.com.
  python3 tests/browser/test_sudoku_com.py
Checks: Finish · turbo solves it; Finish · human-style solves it (50× faster for the test), ■ Stop stops
it, and it stops by itself when the player types a digit meanwhile."""
import json, os, sys
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
EXT, STAGE = os.path.join(ROOT, 'extension'), os.path.join(ROOT, 'store', 'tools', 'stage.html')
JS = '\n'.join(open(os.path.join(EXT, f)).read() for f in ['engine.js', 'explain.js', 'pace.js', 'content.js'])
CSS = open(os.path.join(EXT, 'content.css')).read()
P = '000041090004000006080000070000500000007300800002060305649802000721906000358000000'
GAME = json.dumps({"values": [{"val": int(c), "editable": c == '0', "conflict": False, "mistake": False} for c in P], "notes": [None] * 81, "mode": "classic", "id": 1})
PLAY = """(() => { const cv = document.querySelector('#game canvas'); let sel = -1;
  cv.addEventListener('click', (e) => { const r = cv.getBoundingClientRect(); sel = Math.floor((e.clientY - r.top) / r.height * 9) * 9 + Math.floor((e.clientX - r.left) / r.width * 9); });
  document.addEventListener('keydown', (e) => { const d = e.keyCode - 48; if (sel < 0 || d < 1 || d > 9) return;
    const g = JSON.parse(localStorage.main_game); if (!g.values[sel].editable) return; g.values[sel].val = d; localStorage.main_game = JSON.stringify(g); draw(); });
  window.typeOne = () => { const g = JSON.parse(localStorage.main_game), v = g.values.map((x) => x.val);   // the player's move: the right digit in the first empty cell
    const ok = (i, d) => { const r = Math.floor(i / 9), c = i % 9; for (let k = 0; k < 9; k++) if (v[r * 9 + k] === d || v[k * 9 + c] === d || v[(Math.floor(r / 3) * 3 + Math.floor(k / 3)) * 9 + Math.floor(c / 3) * 3 + k % 3] === d) return false; return true; };
    const go = () => { const i = v.indexOf(0); if (i < 0) return true; for (let d = 1; d <= 9; d++) if (ok(i, d)) { v[i] = d; if (go()) return true; v[i] = 0; } return false; };
    const k = g.values.findIndex((x) => !x.val); go(); g.values[k].val = v[k]; localStorage.main_game = JSON.stringify(g); draw(); };
})()"""
bad = 0
def check(cond, what):
    global bad
    print(('   ✓ ' if cond else '   ✗ ') + what)
    if not cond: bad += 1

with sync_playwright() as p:
    b = p.chromium.launch()
    def page():
        pg = b.new_page(viewport={"width": 1280, "height": 800}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('file://' + STAGE)
        pg.evaluate("s => { localStorage.clear(); localStorage.setItem('main_game', s); localStorage.setItem('sdkh_fairplay_ok', '1'); draw(); }", GAME)
        pg.evaluate(PLAY); pg.add_style_tag(content=CSS); pg.add_script_tag(content=JS); pg.wait_for_timeout(600)
        return pg, errs
    t = lambda pg, s: pg.evaluate(f"(document.querySelector('{s}')||{{}}).textContent||''")
    empty = lambda pg: pg.evaluate("JSON.parse(localStorage.main_game).values.filter(v => !v.val).length")
    twice = lambda pg, act: (pg.click(f'.sdkh-panel [data-act={act}]'), pg.click(f'.sdkh-panel [data-act={act}]'))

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
    b.close()
print('\n✓ sudoku.com finish passed' if not bad else f'\n✗ {bad} failed'); sys.exit(1 if bad else 0)
