"""A brand-new visitor taps Guest: no code, no login. Usage: python3 test/match.py SCREENSHOT_FOLDER"""
import sys, pathlib
from playwright.sync_api import sync_playwright

here = pathlib.Path(__file__).resolve().parent
ns = {'__file__': str(here / 'e2e.py'), '__name__': 'stub'}
exec((here / 'e2e.py').read_text().split('shots = pathlib.Path')[0], ns)   # stand-in database only
base, tree = ns['base'], ns['tree']
url = (here.parent / 'www/index.html').as_uri()
shots = pathlib.Path(sys.argv[1]); shots.mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    b = pw.chromium.launch(); errors = []
    def phone():
        c = b.new_context(viewport={'width': 390, 'height': 844})
        c.add_init_script(f'window.UKC_TEST={{auth:"{base}/auth",token:"{base}/auth",config:{{db:"{base}",key:"k"}}}}')
        p = c.new_page(); p.on('pageerror', lambda e: errors.append(str(e))); p.goto(url); return p
    def guest():
        g = phone(); g.click('text=Watch as Guest'); return g
    a = phone()
    pick = lambda: a.locator('.sheet [data-i]').first.click()
    run = lambda r: a.click(f'[data-do=run][data-v="{r}"]')
    def openers():
        for r in ['s', 'ns', 'bw']: a.click(f'[data-do=pick][data-v={r}]'); pick()
    a.click('#nav a[href="#/settings"]'); a.fill('#em', 'a@b.com'); a.fill('#pw', 'secret1'); a.click('[data-do=in]'); a.wait_for_selector('#rules')
    assert "auth.uid === 'admin1'" in a.input_value('#rules')
    a.click('[data-do=check]'); a.wait_for_selector('text=The Guest button is switched on')
    a.click('#back'); a.click('text=+ New tournament'); a.fill('#name', 'City Cup'); a.fill('#overs', '1'); a.click('[data-do=add]')
    for i, n in enumerate(['Lions', 'Tigers', 'Eagles']):
        a.locator('.tn').nth(i).fill(n); a.locator('.tp').nth(i).fill(f'{n} Ali\n{n} Babar\n{n} Faisal')
    a.click('[data-do=make]'); a.click('[data-do=share]'); a.wait_for_selector('#lk'); a.click('[data-close]')
    a.locator('a.card').first.click(); a.locator('[data-do=start]').first.click(); openers(); run(4); run(1); a.click('[data-do=ex][data-v=wd]'); pick()
    g = guest(); g.wait_for_selector('.big:text("6/0")')
    # first innings: no target box yet
    assert g.locator('.chase').count() == 0
    a.click('[data-do=wicket]'); pick(); pick(); g.wait_for_selector('.big:text("6/1")')
    a.click('[data-do=pick][data-v=s]'); pick(); run(6); run(2)
    g.wait_for_selector('.big:text("14/1")')
    g.click('[data-do=mtab][data-v=talk]'); g.wait_for_selector('.cm.out'); txt = g.locator('.cmo').inner_text()
    assert 'WICKET!' in txt and 'Wide' in txt and 'SIX' in txt, txt
    assert g.locator('.cm.out .cm-t').count() == 1, g.locator('.cm.out').evaluate_all('e=>e.map(x=>x.outerHTML)')
    # scorer sees the same picture rows and still has every button on one screen
    assert a.locator('.prow.player.strike .face').count() == 1 and a.locator('.prow.bowler .face').count() == 1
    assert a.locator('.pad').bounding_box()['y'] + a.locator('.pad').bounding_box()['height'] <= 844, 'scoring buttons need scrolling'
    # no sideways scrolling on a 360px phone, any tab
    for tab in ['live', 'card', 'talk', 'sum']:
        g.click(f'[data-do=mtab][data-v={tab}]'); g.wait_for_timeout(200)
        assert g.evaluate('document.documentElement.scrollWidth') <= 390, tab
    # second innings: target, need, balls left, required run rate
    run(0); a.click('[data-do=second]'); openers(); run(1)
    g.click('[data-do=mtab][data-v=live]'); g.wait_for_selector('.chase')
    ct = g.locator('.chase').text_content()
    assert '15' in ct and 'Target' in ct and 'Required run rate' in ct and 'Balls left' in ct, ct
    g.wait_for_selector('.chase b:text("14")')   # need 14
    g.wait_for_selector('.chase b:text("5")')    # balls left (1 over = 6, 1 bowled)
    g.screenshot(path=str(shots / 'chase.png'), full_page=True)
    print('PASS: target, need, balls left and required run rate shown in a chase; first innings shows none')
    # Urdu on the new screens, right-to-left, names untouched
    g.evaluate("Lang.set('ur')"); g.reload(); g.wait_for_selector('.prow.bowler')
    assert g.evaluate('document.documentElement.dir') == 'rtl'
    page = g.locator('main').inner_text()
    assert 'ہدف' in page and 'مطلوبہ رن ریٹ' in page and 'Tigers Ali' in page, page
    g.evaluate("document.getElementById('splash') && document.getElementById('splash').remove()")
    g.screenshot(path=str(shots / 'urdu-live.png'), full_page=True)
    g.click('[data-do=mtab][data-v=talk]'); g.wait_for_selector('.cm'); g.click('[data-do=minn][data-v="0"]'); g.wait_for_selector('.cm.out'); tt = g.locator('main').inner_text()
    assert 'کمنٹری' in g.locator('.mtabs').inner_text() and 'وکٹ!' in tt and 'چھکا!' in tt, tt
    assert g.evaluate('document.documentElement.scrollWidth') <= 390
    g.screenshot(path=str(shots / 'urdu-commentary.png'), full_page=True)
    g.click('[data-do=mtab][data-v=sum]'); g.wait_for_selector('svg.chart'); assert 'خلاصہ' in g.locator('.mtabs').inner_text()
    print('PASS: Urdu on live, commentary and summary screens, right-to-left, no sideways scroll')
    # finish: result banner and match result in Summary
    g.evaluate("Lang.set('en')"); g.reload()
    run(6); run(6); run(4)
    g.wait_for_selector('text=won by'); g.click('[data-do=mtab][data-v=sum]'); g.wait_for_selector('.resbanner.done')
    assert g.locator('.resbanner .rb-t').inner_text().count('won by') == 1
    g.evaluate("var s=document.getElementById('splash'); if(s) s.remove()"); g.screenshot(path=str(shots / 'result.png'), full_page=True)
    assert g.locator('.pad, [data-do=run], [data-do=vlink]').count() == 0
    print('PASS: finished match shows result banner and top performers; guest has no scorer buttons')
    # tablet: wider layout, nothing overflows
    c2 = b.new_context(viewport={'width': 820, 'height': 1180}); c2.add_init_script(f'window.UKC_TEST={{auth:"{base}/auth",token:"{base}/auth",config:{{db:"{base}",key:"k"}}}}')
    tb = c2.new_page(); tb.goto(g.url); tb.wait_for_selector('.mhead')
    tb.evaluate("var s=document.getElementById('splash'); if(s) s.remove()")
    for tab in ['live', 'card', 'talk', 'sum']:
        tb.click(f'[data-do=mtab][data-v={tab}]'); tb.wait_for_timeout(250)
        assert tb.evaluate('document.documentElement.scrollWidth') <= 820, tab
        tb.screenshot(path=str(shots / f'tablet-{tab}.png'), full_page=True)
    g.click('[data-do=mtab][data-v=card]'); g.screenshot(path=str(shots / 'scorecard.png'), full_page=True)
    g.click('[data-do=mtab][data-v=talk]'); g.screenshot(path=str(shots / 'commentary.png'), full_page=True)
    print('PASS: tablet width 820: all four tabs fit without sideways scrolling')
    assert not errors, errors
    b.close()
