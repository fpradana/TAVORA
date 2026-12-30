import pathlib, subprocess, tempfile, os, re, sys
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
output=pathlib.Path(sys.argv[1]).resolve()
output.mkdir(parents=True,exist_ok=True)
base=pathlib.Path(tempfile.mkdtemp(prefix='tavora-ms5-', dir=os.environ['LOCALAPPDATA']))
priv=base/'Private'; priv.mkdir()
ps=f"$sid=[Security.Principal.WindowsIdentity]::GetCurrent().User;$a=[IO.Directory]::GetAccessControl('{priv}');$a.SetOwner($sid);$a.SetAccessRuleProtection($true,$false);foreach($r in $a.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])){{$a.RemoveAccessRuleAll($r)}};foreach($i in @($sid,[Security.Principal.SecurityIdentifier]::new('S-1-5-18'),[Security.Principal.SecurityIdentifier]::new('S-1-5-32-544'))){{$a.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($i,'FullControl','ContainerInherit,ObjectInherit','None','Allow'))}};[IO.Directory]::SetAccessControl('{priv}',$a)"
subprocess.run(['powershell.exe','-NoProfile','-Command',ps],check=True)
proc=subprocess.Popen(['node',str(root/'apps/production-web/launch.mjs'),str(priv/'Data'),'0','0','--no-open'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,cwd=root)
try:
    line=proc.stdout.readline(); print(line,flush=True)
    url=re.search(r'http://127.0.0.1:\d+',line).group()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True)
        page=browser.new_page(viewport={'width':1440,'height':900})
        errors=[]; page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto(url); page.locator('#b-biz').fill('QA Sprint Five'); page.locator('#b-out').fill('Outlet Synthetic'); page.locator('#b-user').fill('owner'); page.locator('#b-pass').fill('SyntheticQA!2026')
        page.locator('#btn-bootstrap').click(timeout=3000) if page.locator('#btn-bootstrap').count() else page.locator('#btn-onboard').click(timeout=3000)
        page.wait_for_timeout(1000); print('onboard',page.locator('body').inner_text()[:400],flush=True)
        assert page.locator('#f-tax').input_value() == ''
        assert page.locator('#f-svc').input_value() == ''
        page.locator('#btn-fin-draft').click()
        assert page.locator('#f-tax').evaluate('(el) => !el.validity.valid')
        page.locator('button[data-view="catalog"]').click()
        page.locator('[data-ctab="categories"]').click()
        page.locator('#cat-id').fill('qa-cat')
        page.locator('#cat-name').fill('QA Category')
        page.locator('#btn-save-cat').click()
        page.locator('[data-edit-cat="qa-cat"]').click()
        page.locator('#cat-name').fill('QA Edited')
        page.locator('#cat-active').select_option('0')
        page.locator('#btn-save-cat').click()
        page.get_by_text('QA Edited',exact=True).wait_for()
        page.locator('[data-edit-cat="qa-cat"]').click()
        assert page.locator('#cat-active').input_value() == '0'
        page.locator('#cat-active').select_option('1')
        page.locator('#btn-save-cat').click()
        page.locator('[data-edit-cat="qa-cat"]').click()
        assert page.locator('#cat-active').input_value() == '1'
        page.locator('[data-ctab="items"]').click()
        page.locator('#m-name').fill('Synthetic Dish')
        page.locator('#m-sku').fill('QA01')
        page.locator('#m-price').fill('17000')
        page.locator('#m-cat').select_option('qa-cat')
        page.locator('#btn-save-item').click()
        page.get_by_role('heading',name='Synthetic Dish').wait_for()
        page.locator('button[data-view="customer"]').click()
        page.get_by_role('heading',name='Synthetic Dish').wait_for()
        print('category create/edit/archive/restore, item creation and customer visibility PASS',flush=True)
        for view in ['owner','catalog','backoffice','customer','waiter','kds','cashier']:
            page.locator(f'button[data-view="{view}"]').click()
            page.wait_for_timeout(500)
            assert 'RATE_LIMITED' not in page.locator('body').inner_text()
            for width in [360,390,768,1280,1440]:
                page.set_viewport_size({'width':width,'height':900})
                page.screenshot(path=str(output / f'{width}-{view}.png'),full_page=True)
                assert page.evaluate('document.documentElement.scrollWidth - innerWidth') == 0
                print(width,view,'PASS',flush=True)
        page.locator('#btn-logout').click()
        page.locator('#l-user').fill('owner')
        page.locator('#l-pass').fill('wrong-password')
        page.locator('#btn-login').click()
        page.wait_for_timeout(300)
        assert page.locator('#l-user').is_visible()
        page.locator('#l-pass').fill('SyntheticQA!2026')
        page.locator('#btn-login').click()
        page.locator('button[data-view="owner"]').wait_for()
        print('logout, incorrect credential and successful login PASS',flush=True)
        print('page_errors',errors,flush=True)
        assert not errors
        browser.close()
finally:
    proc.stdin.write('stop\n'); proc.stdin.flush()
    try: proc.wait(timeout=15)
    except: proc.kill()
    print('fixture',base,flush=True)
