import sys
from pathlib import Path
from openpyxl import load_workbook
from playwright.sync_api import sync_playwright

url=sys.argv[1] if len(sys.argv)>1 else Path('ticketlens/index.html').resolve().as_uri()
with sync_playwright() as p:
    browser=p.chromium.launch()
    for width in [360,1280]:
        page=browser.new_page(viewport={'width':width,'height':820})
        page.set_default_timeout(7000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(url)
        page.click('#lang')
        assert '5.000' in page.inner_text('.metrics')
        page.select_option('#status','open')
        assert '278' in page.inner_text('.metrics')
        page.click('#reset')
        for i in range(5):
            page.click(f'[data-page="{i}"]')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),i
            if i==1:
                page.click('#next')
                assert 'TL-0021' in page.inner_text('table')
            if i==2:
                page.select_option('#sort','rate')
            if i==3:
                page.fill('textarea','Quên mật khẩu')
                page.select_option('#impact','2')
                page.select_option('#urgency','2')
                page.click('form button')
                assert 'Access' in page.inner_text('#output')
                assert 'P1' in page.inner_text('#output')
            if i==4:
                page.select_option('#target','priority')
                page.select_option('#method','Random Forest')
                assert page.locator('.confusion tbody tr').count()==4
        page.click('[data-page="5"]')
        assert page.locator('#queue tbody tr').count()==10
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.select_option('#pool','same')
        page.select_option('#status','open')
        page.wait_for_selector('#queue .estimate')
        with page.expect_download() as report:
            page.click('#excel')
        with report.value.path().open('rb') as handle:
            check=load_workbook(handle)
            assert check['Queue'].max_row==11
            assert check['Scope']['B2'].value=='Same priority'
        page.click('#reset')
        page.set_input_files('#file',dict(name='test.csv',mimeType='text/csv',
            buffer=b'id,category,status,minutes,priority,agent,description\n1,IT,closed,60,P1,A,=1+1\n2,IT,open,,P2,B,<img>'))
        page.get_by_text('test.csv',exact=True).wait_for()
        with page.expect_download() as info:
            page.click('#excel')
        with info.value.path().open('rb') as f:
            book=load_workbook(f)
        assert book.sheetnames==['Summary','Tickets','Agents','Categories']
        assert book['Tickets']['C2'].data_type=='s'
        assert book['Tickets']['L2'].value=='met'
        page.evaluate('window.print=()=>{}')
        page.click('#pdf')
        assert page.pdf().startswith(b'%PDF')
        assert not errors,errors
        print(width,'passed')
        page.close()
    browser.close()
