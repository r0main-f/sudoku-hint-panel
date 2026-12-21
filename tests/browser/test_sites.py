#!/usr/bin/env python3
"""The panel on other sudoku sites, end to end, in Chromium with the extension loaded.
Each site is served from a stand-in page (site_mocks.py) under its real address, so the
manifest's matches, the frames (Web Sudoku) and the site adapters all run as on the real site.
  python3 tests/browser/test_sites.py [site…]      (needs Playwright + Chromium)"""
import re, os, sys, tempfile
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from site_mocks import PAGES
EXT = os.path.join(os.path.dirname(os.path.dirname(HERE)), 'extension')
only = sys.argv[1:]
fails = []
# in the classic.game stand-in: the player types the right digit in the first empty cell (9×9)
SOLVE_ONE = """(() => { const g = val.slice(), ok = (i, d) => { const r = Math.floor(i / 9), c = i % 9;
  for (let k = 0; k < 9; k++) if (g[r * 9 + k] === d || g[k * 9 + c] === d || g[(Math.floor(r / 3) * 3 + Math.floor(k / 3)) * 9 + Math.floor(c / 3) * 3 + k % 3] === d) return false; return true; };
  const go = () => { const i = g.indexOf(0); if (i < 0) return true; for (let d = 1; d <= 9; d++) if (ok(i, d)) { g[i] = d; if (go()) return true; g[i] = 0; } return false; };
  go(); const k = val.indexOf(0); val[k] = g[k]; draw(); })()"""

# classic.game stand-in: cells with a typed (not the puzzle's, not faded-out) digit
TYPED = """[...document.querySelectorAll('[aria-label^=cell-r]')].filter(b=>[...b.querySelectorAll('[style*=SemiBold]')].some(d=>!d.closest('[style*="opacity:0"]'))).length"""

def check(cond, what):
    print(('   ✓ ' if cond else '   ✗ ') + what)
    if not cond: fails.append(what)
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), channel='chromium', headless=True,
        args=[f'--disable-extensions-except={EXT}', f'--load-extension={EXT}'], viewport={'width': 1300, 'height': 860})
    def route(r):
        url = r.request.url.split('#')[0]
        html = PAGES.get(url) or PAGES.get(url.rstrip('/') + '/') or PAGES.get(url.rstrip('/'))
        if html is not None: r.fulfill(body=html, content_type='text/html')
        elif r.request.resource_type in ('document', 'sub_frame'): r.fulfill(body='<html></html>', content_type='text/html')
        else: r.abort()
    ctx.route('**/*', route)
    for url in [u for u in PAGES if not u.startswith('https://west.')]:
        if only and not any(o in url for o in only): continue
        print('==', url)
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(url); pg.wait_for_timeout(1800)
        frame = pg.frames[1] if 'websudoku' in url else pg.main_frame
        ui = frame   # the panel: in the top page, or in the grid's frame when the top page is a frameset (Web Sudoku)
        t = lambda s: ui.evaluate(f"(document.querySelector('{s}')||{{}}).textContent||''")
        shown = lambda: ui.evaluate("(p => !!p && getComputedStyle(p).display !== 'none')(document.querySelector('.sdkh2-panel'))")
        if 'classic.game' in url:   # setup screen first: the panel stays out of the way until a game starts
            check(not shown(), 'no panel on the setup screen')
            frame.click('#start'); pg.wait_for_timeout(1500)
            if 'race' in url:
                check(not shown(), 'no panel in Race (played against others)')
                pg.close(); continue
        small = 'daily' in url and 'classic.game' in url   # classic.game's 6×6
        check(ui.evaluate("!!document.querySelector('.sdkh2-panel') && !document.querySelector('.sdkh2-panel').classList.contains('idle') && document.querySelector('.sdkh2-panel').getBoundingClientRect().width > 100"), 'panel shown and active on the grid')
        if small:
            check(t('.sdkh2-grade') == '6×6' and 'Hardest step' in ui.evaluate("document.querySelector('.sdkh2-grade').title"), f"6×6: size and hardest technique instead of /10 ({t('.sdkh2-grade')})")
            check(ui.evaluate("+((document.querySelector('.sdkh2-cats').textContent.match(/Single options(\\d+)/)||[])[1]||0)") > 0, 'hints counted on the 6×6 ' + t('.sdkh2-cats')[:40])
        else:
            check(t('.sdkh2-grade') == '7/10', f"difficulty badge ({t('.sdkh2-grade')})")
            check('Single options20' in t('.sdkh2-cats'), 'hints counted')
            # Fill singles, before any note is written: only the singles visible on the board as it is (step 1),
            # not those that need an earlier hint (with notes in the game, a single shown by the notes counts as visible)
            total = ui.evaluate("+((document.querySelector('.sdkh2-cats').textContent.match(/Single options(\\d+)/)||[])[1]||0)")
            ui.click('.sdkh2-panel [data-act=singles]'); pg.wait_for_timeout(2500)
            m = re.search(r'Filled (\d+) cell', t('.sdkh2-status'))
            n = int(m.group(1)) if m else 0
            check(1 <= n < total and t('.sdkh2-grade') not in ('', 'solved'), f"Fill singles typed only the visible singles: {n} of the {total} single options ({t('.sdkh2-status')[:40]})")
        if 'livesudoku' in url:   # a wrong digit typed by the player is named, and the hints come back once it's gone
            frame.evaluate("selectcell(0); document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'9',keyCode:57,which:57,bubbles:true}))"); pg.wait_for_timeout(900)
            check('A digit on the board is wrong' in t('.sdkh2-card') and 'r1c1' in t('.sdkh2-card'), 'wrong digit named: ' + t('.sdkh2-card')[30:120])
            frame.evaluate("selectcell(0); document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Delete',keyCode:46,which:46,bubbles:true}))"); pg.wait_for_timeout(900)
            check(t('.sdkh2-grade') == '7/10' and not t('.sdkh2-card'), 'hints back after fixing it')
        # notes: written into the game where the site has notes (NYT), drawn over the grid elsewhere
        typed0 = frame.evaluate(TYPED) if 'classic.game' in url else 0   # digits already typed (Fill singles)
        ui.click('.sdkh2-panel [data-act=opt]'); pg.wait_for_timeout(3000 if 'nytimes' in url else 500)
        NOTES_JS = {'livesudoku': "document.querySelectorAll('#playtable .hintnumber').length",
                    'sudokuonline': "document.querySelectorAll('.cell .annotation.on').length",
                    'classic.game': "document.querySelectorAll('[aria-label^=cell-r] .nt').length"}
        site_notes = next((js for k, js in NOTES_JS.items() if k in url), None)
        if site_notes:
            pg.wait_for_timeout(2500)
            n = frame.evaluate(site_notes)
            check(n > (20 if small else 80) and 'Optimized notes written' in t('.sdkh2-status'), f'Optimized notes typed into the game ({n} notes)')
            if 'classic.game' in url:
                check(frame.evaluate("document.querySelector('[aria-label=Notes] svg').getAttribute('fill')") == '#989795', 'pencil back off after writing notes')
                bad = frame.evaluate(TYPED) - typed0
                check(bad == 0, f'no digit typed while writing notes ({bad})')
            if 'livesudoku' in url:   # Pencil Marks switched off in the game: notes are drawn, never typed as answers
                ui.click('.sdkh2-panel [data-act=clearv]'); frame.evaluate("document.getElementById('allowmarks').click()"); pg.wait_for_timeout(1200)
                before = frame.evaluate("[...Array(81).keys()].filter(i=>document.querySelector('#td'+i+' .varcell')).length")
                ui.click('.sdkh2-panel [data-act=cands]'); pg.wait_for_timeout(1500)
                after = frame.evaluate("[...Array(81).keys()].filter(i=>document.querySelector('#td'+i+' .varcell')).length")
                drawn = frame.evaluate("document.querySelectorAll('.sdkh2-overlay .sdkh2-notes i.plain').length")
                check(after == before and drawn > 50, f'Pencil Marks off: no digit typed ({before}→{after}), candidates drawn ({drawn})')
                ui.click('.sdkh2-panel [data-act=cands]'); frame.evaluate("document.getElementById('allowmarks').click()"); pg.wait_for_timeout(1200)
                ui.click('.sdkh2-panel [data-act=opt]'); pg.wait_for_timeout(2500)
            if 'livesudoku' in url:   # one candidate can't be a pencil mark there: drawn over the grid instead
                pinned = frame.evaluate("document.querySelectorAll('.sdkh2-overlay .sdkh2-notes i.plain').length")
                check(pinned > 0 and 'drawn over the grid instead' in t('.sdkh2-status'), f'single candidates drawn over the grid ({pinned})')
        elif 'nytimes' in url:
            n = frame.evaluate("Object.values(JSON.parse(localStorage.getItem('xwd-sudoku-easy')).manualCandidates).reduce((t,c)=>t+Object.values(c).filter(Boolean).length,0)")
            check(n > 80 and 'Optimized notes written' in t('.sdkh2-status'), f'Optimized notes typed into the game ({n} notes)')
            check(frame.evaluate("document.querySelector('.su-keyboard__mode.normal').classList.contains('normalMode')"), 'game back in Normal mode after writing notes')
            pg.wait_for_timeout(800)
        else:
            plain = frame.evaluate("document.querySelectorAll('.sdkh2-overlay .sdkh2-notes i.plain').length")
            check(plain > 50, f'Optimized notes drawn over the grid ({plain})')
            ui.click('.sdkh2-panel [data-act=opt]'); pg.wait_for_timeout(300)
        ui.click('.sdkh2-panel [data-act=assist]'); pg.wait_for_timeout(300)
        ui.click('.sdkh2-card [data-act=more]'); ui.click('.sdkh2-card [data-act=more]'); pg.wait_for_timeout(400)
        check(t('.sdkh2-card').startswith('Why'), 'assist explains the first hint: ' + t('.sdkh2-card')[3:60])
        check(frame.evaluate("document.querySelectorAll('.sdkh2-overlay .sdkh2-cell').length") > 5, 'overlay drawn on the grid')
        ui.click('.sdkh2-card [data-act=apply]'); pg.wait_for_timeout(700)
        check('Done' in t('.sdkh2-status'), 'Apply typed the digit in the game')
        ui.click('.sdkh2-panel [data-act=assist]')
        # Finish · human-style: ■ Stop stops it (at 0.3× the human pace)
        pace = lambda x: ui.evaluate(f"document.documentElement.dataset.sdkhPaceScale = '{x}'")
        pace(0.3); ui.click('.sdkh2-panel [data-act=human]'); ui.click('.sdkh2-panel [data-act=human]'); pg.wait_for_timeout(3500)
        running = t('.sdkh2-panel [data-act=human]')
        ui.click('.sdkh2-panel [data-act=human]'); pg.wait_for_timeout(600)
        stopped = t('.sdkh2-status')
        check(running == '■ Stop' and stopped.startswith('Stopped after') and not stopped.startswith('Stopped after 0 ') and t('.sdkh2-grade') not in ('0/10', 'solved')
              and t('.sdkh2-panel [data-act=human]') == '🚶 Finish · human-style', f'human-style: ■ Stop stops it ({stopped[:40]})')
        if 'classic.game' in url and not small:   # the player types a digit meanwhile: it stops by itself
            pace(0.3); ui.click('.sdkh2-panel [data-act=human]'); ui.click('.sdkh2-panel [data-act=human]'); pg.wait_for_timeout(1500)
            frame.evaluate(SOLVE_ONE); pg.wait_for_timeout(2500)
            check('the grid changed' in t('.sdkh2-status'), 'human-style stops when the player types meanwhile: ' + t('.sdkh2-status')[:60])
        if 'classic.game' in url and not small:
            # a digit that lands in the wrong cell (one click lost) is caught and put back
            pace(0.05); ui.click('.sdkh2-panel [data-act=human]'); ui.click('.sdkh2-panel [data-act=human]'); pg.wait_for_timeout(900)
            frame.evaluate('window.dropClicks = 1')
            for _ in range(40):
                pg.wait_for_timeout(250)
                if t('.sdkh2-status').startswith('Stopped'): break
            check('wrong cell' in t('.sdkh2-status') and 'put back' in t('.sdkh2-status') and frame.evaluate('wrongDigits()') == 0,
                  'a digit in the wrong cell is caught and put back: ' + t('.sdkh2-status')[:70])
            # the tab goes to the background: these sites still take clicks there (checked live on NYT), so it goes on
            hide = lambda on: [x.evaluate(f"document.documentElement.dataset.sdkhTestHidden = '{'1' if on else '0'}'") for x in {ui, frame}]
            pace(0.1); ui.click('.sdkh2-panel [data-act=human]'); ui.click('.sdkh2-panel [data-act=human]'); pg.wait_for_timeout(1200)
            hide(True); pg.wait_for_timeout(600)
            n1 = frame.evaluate('val.filter(v => !v).length'); pg.wait_for_timeout(2500); n2 = frame.evaluate('val.filter(v => !v).length')
            check(n2 < n1 and 'Paused' not in t('.sdkh2-status'), f"keeps typing while the tab is in the background ({n1 - n2} digits in 2.5 s): {t('.sdkh2-status')[:50]}")
            for _ in range(80):
                pg.wait_for_timeout(500)
                if not t('.sdkh2-status').startswith('Human-style'): break
            hide(False)
            for _ in range(80):
                pg.wait_for_timeout(500)
                if not t('.sdkh2-status').startswith(('Human-style', 'Paused', 'Going on')): break
            check(t('.sdkh2-grade') == '0/10' and frame.evaluate('wrongDigits()') == 0 and 'Finished at human pace' in t('.sdkh2-status'),
                  f"solved it in the background, no wrong digit ({t('.sdkh2-status')[:45]})")
        human = any(k in url for k in ('nytimes', 'livesudoku')) or small or 'classic.game' in url
        if human and t('.sdkh2-grade') in ('0/10', 'solved'):
            pass
        elif human:   # the rest at human pace (50× faster for the test)
            pace(0.02); ui.click('.sdkh2-panel [data-act=human]'); ui.click('.sdkh2-panel [data-act=human]')
            for _ in range(60):
                pg.wait_for_timeout(500)
                if not t('.sdkh2-status').startswith('Human-style'): break
            check(t('.sdkh2-grade') in ('0/10', 'solved') and 'Finished at human pace' in t('.sdkh2-status'), f"Finish · human-style solved it in the game ({t('.sdkh2-status')[:50]})")
        else:
            ui.click('.sdkh2-panel [data-act=turbo]'); ui.click('.sdkh2-panel [data-act=turbo]'); pg.wait_for_timeout(5000)
            check(t('.sdkh2-grade') in ('0/10', 'solved') and 'Finished' in t('.sdkh2-status'), f"Finish · turbo solved it in the game ({t('.sdkh2-grade')})")
        if small:   # the next grid (Next difficulty: a 9×9), with the last grid's digits left faded out in its cells
            frame.click('#next'); pg.wait_for_timeout(1500)
            check(t('.sdkh2-grade') == '7/10' and 'Single options20' in t('.sdkh2-cats') and not t('.sdkh2-card'), f"next grid read right: 9×9, badge {t('.sdkh2-grade')}, no false wrong digit")
            ui.click('.sdkh2-panel [data-act=turbo]'); ui.click('.sdkh2-panel [data-act=turbo]'); pg.wait_for_timeout(5000)
            check(t('.sdkh2-grade') == '0/10' and 'Finished' in t('.sdkh2-status'), 'and finished it too (turbo)')
        check(not errs, 'no page errors ' + (str(errs) if errs else ''))
        pg.close()
    ctx.close()
print('\n' + (f'✗ {len(fails)} failed' if fails else '✓ all sites passed'))
sys.exit(1 if fails else 0)
