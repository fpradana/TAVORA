"""Focused Chromium fixture: lane grouping, station filter, actions and responsive layout. No server mutation."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
R=Path(__file__).resolve().parents[1]; out=R/'docs/screenshots_ea15'; out.mkdir(exist_ok=True)
css=(R/'apps/owner-lab/style.css').read_text()+(R/'apps/ops-lab/style.css').read_text()
src=(R/'apps/ops-lab/app.js').read_text().split('(async()=>{try{session=read(sessionKey);',1)[0].replace('location.pathname','window.__path')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);p=b.new_page(viewport={'width':1440,'height':900});p.set_default_timeout(3000)
 p.set_content('<style>'+css+'</style><div id="app"></div>')
 p.evaluate('window.__path="/ops/kitchen"')
 t=[{'id':'12345678-a','tableName':'Meja 01','status':'QUEUED','station':'GENERAL','version':1,'createdAt':0,'lines':[{'qty':2,'name':'Nasi Goreng · Telur'},{'qty':1,'name':'Es Teh'}]},{'id':'12345678-b','tableName':'Meja 02','status':'PREPARING','station':'HOT','version':1,'createdAt':0,'lines':[{'qty':1,'name':'Mie Goreng'}]}]
 t.append({'id':'00000000-old','tableName':'Meja 03','status':'QUEUED','station':'GENERAL','version':1,'createdAt':-60000,'lines':[{'qty':1,'name':'Ayam Geprek'}]})
 p.evaluate('(t)=>{window.fetch=async()=>({ok:true,json:async()=>({tickets:t,serverTime:420000,authority:{state:"ACTIVE",epoch:1}})})}',t)
 p.add_script_tag(content='(()=>{'+src+'''\nsession={tenantId:'fixture'};me={name:'Dapur Demo',role:'KIT',capabilities:['kitchen']};shell();tickets().then(()=>{const status=E('p',{class:'ops-live'},'Pembaruan otomatis setiap 5 detik.');main.before(status);window.__ready=true;});})()''')
 p.wait_for_function('window.__ready===true');assert p.locator('[data-lane=QUEUED] .panel').count()==2;assert p.locator('[data-lane=PREPARING] .panel').count()==1;assert p.get_by_role('button',name='Mulai memasak',exact=True).count()==2;assert p.get_by_role('button',name='Siap disajikan',exact=True).count()==1
 assert p.get_by_text('Sejak masuk · 7 mnt',exact=True).count()==2;assert p.locator('.ea15-kitchen .ea15-ticket').count()==3;assert 'Meja 03' in p.locator('[data-lane=QUEUED] .panel').first.inner_text();p.screenshot(path=str(out/'kds_fixture.png'));print('PASS status lanes and actions')
 p.get_by_label('Filter station').select_option('HOT');assert p.locator('[data-lane=QUEUED] .panel').count()==0;assert p.locator('[data-lane=PREPARING] .panel').count()==1;print('PASS station filter')
 p.get_by_label('Filter station').select_option('');p.set_viewport_size({'width':390,'height':844});assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');p.screenshot(path=str(out/'kds_mobile_fixture.png'),full_page=True);print('PASS 390px KDS layout')
 b.close()
print('SUMMARY 3/3')
