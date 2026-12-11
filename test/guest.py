"""A brand-new visitor taps Guest: no code, no login. Usage: python3 test/guest.py SCREENSHOT_FOLDER"""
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
    early = guest(); early.wait_for_selector('text=No live match right now'); early.wait_for_selector('text=No completed matches yet')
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
    a.locator('a.card').first.click(); a.locator('[data-do=start]').first.click(); openers(); run(4); run(1)
    # the visitor who was already waiting is taken to the match without doing anything
    early.wait_for_selector('.big:text("5/0")', timeout=25000)
    print('PASS: waiting guest moved to the live match by itself')
    g = guest(); g.wait_for_selector('.big:text("5/0")'); assert g.locator('textarea, input').count() == 0
    run(6); g.wait_for_selector('.big:text("11/0")')
    assert g.locator('.pad, [data-do=run], [data-do=vlink]').count() == 0
    # inline broadcast rows: a picture sits directly beside each name and its figures
    for sel in ['.prow.player.strike', '.prow.player:not(.strike)', '.prow.bowler']:
        row = g.locator(sel); assert row.count() == 1, sel
        assert row.locator('.face').count() == 1 and row.locator('b').count() == 1 and row.locator('.pr-fig').count() == 1, sel
        fb, nb = row.locator('.face').bounding_box(), row.locator('.pr-main').bounding_box()
        gap = (nb['x'] - (fb['x'] + fb['width'])) if 'bowler' not in sel else (fb['x'] - (nb['x'] + nb['width']))
        assert -2 <= gap <= 24 and abs((fb['y'] + fb['height'] / 2) - (nb['y'] + nb['height'] / 2)) < 40, ('photo not beside name', sel, fb, nb)
        assert fb['width'] >= 52, ('photo too small', sel, fb)
    bb, sb = g.locator('.prow.bowler').bounding_box(), g.locator('.prow.strike').bounding_box()
    assert bb['x'] > sb['x'], 'bowler should sit on the opposite side from the batters'
    assert 'SR' in g.locator('.prow.strike').inner_text() and 'Econ' in g.locator('.prow.bowler').inner_text()
    g.evaluate("var s=document.getElementById('splash'); if(s) s.remove()")
    g.screenshot(path=str(shots / 'guest-live.png'), full_page=True)
    g.click('[data-do=mtab][data-v=talk]'); g.wait_for_selector('.cm'); assert 'FOUR' in g.locator('.cmo').inner_text() and 'SIX' in g.locator('.cmo').inner_text()
    g.screenshot(path=str(shots / 'guest-commentary.png'), full_page=True)
    g.click('[data-do=mtab][data-v=sum]'); g.wait_for_selector('svg.chart'); g.screenshot(path=str(shots / 'guest-summary.png'), full_page=True)
    g.click('[data-do=mtab][data-v=live]'); g.wait_for_selector('.prow.bowler')
    print('PASS: guest sees photos beside striker, non-striker and bowler, plus commentary and chart')
    # profile from the scorecard: this match and tournament, only what was recorded
    g.click('[data-do=mtab][data-v=card]'); g.locator('table a.name').first.click(); g.wait_for_selector('text=Current match'); g.wait_for_selector('text=Tournament totals')
    assert g.locator('text=No bowling recorded in this match').count() == 1 and g.locator('text=No bowling recorded yet').count() == 1
    g.screenshot(path=str(shots / 'guest-profile.png'), full_page=True)
    run(0); g.wait_for_timeout(1000)
    g.click('#back'); g.click('[data-do=mtab][data-v=live]'); g.wait_for_selector('.big:text("11/0")')
    for sel in ['.prow.player', '.prow.bowler', '.card .row.mut a.link']:
        if 'link' in sel: g.click('[data-do=mtab][data-v=card]')
        g.locator(sel).first.click(); g.wait_for_selector('text=Tournament totals'); g.click('#back')
        g.click('[data-do=mtab][data-v=live]'); g.wait_for_selector('.score')
    g.click('#back'); g.click('[data-do=tab][data-v=teams]'); g.locator('a.person').last.click(); g.wait_for_selector('text=No batting recorded yet')
    assert g.locator('[data-do=edit], [data-do=photo]').count() == 0
    print('PASS: names open profiles from cards, scorecard, partnerships and team list')
    # finish the match
    run(0); run(0); a.click('[data-do=second]'); openers(); run(6); run(6); a.wait_for_selector('text=won by')
    a.wait_for_selector('text=Live viewers are up to date')
    assert [v['live'] for v in tree['featured'].values()] == ['']
    n = guest(); n.wait_for_selector('text=No live match right now'); assert n.locator('a.card.match.done').count() == 1
    n.screenshot(path=str(shots / 'guest-none.png'), full_page=True)
    n.locator('a.card.match').click(); n.wait_for_selector('text=won by'); n.click('[data-do=mtab][data-v=card]'); n.locator('table a.name').first.click(); n.wait_for_selector('text=This match')
    n.goto(url + '#/guest'); n.click('[data-do=stats]'); n.wait_for_selector('text=Top run scorers')
    print('PASS: no live match shows completed results and statistics')
    # organiser hides it from guests
    a.click('#back'); a.click('[data-do=tab][data-v=teams]'); a.click('[data-do=hide]'); a.wait_for_timeout(1500)
    h = guest(); h.wait_for_selector('text=No completed matches yet')
    a.click('[data-do=hide]'); a.wait_for_timeout(1500); assert len(tree['featured']) == 1
    a.click('[data-do=del]'); pick(); a.wait_for_selector('text=No tournaments yet'); assert not tree['featured'] and not [k for k in tree['tournaments'] if len(k) == 24]
    assert not errors, errors
    print('PASS: hide, show and delete update the guest list')
    b.close()
