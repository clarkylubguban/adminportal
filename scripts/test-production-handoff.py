"""Offline component check: real My Tasks handlers and cards, simulated RPC."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
s=(root/'src/main.js').read_text()
handlers=s[s.index('function bindMyTasksEvents()'):s.index('  document.getElementById("my-tasks-search")?.addEventListener')]+'}'
mod=(root/'src/productionTasks.js').read_text().replace('export function ','function ')
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--disable-gpu','--no-sandbox'])
 for width in [320,390,1440]:
  p=b.new_page(viewport={'width':width,'height':800})
  p.set_default_timeout(1800)
  p.add_style_tag(content='\n'.join(x for x in (root/'src/styles.css').read_text().splitlines() if not x.startswith('@import')))
  p.add_script_tag(content=mod+'\n'+handlers+"""
    let hasLoadedOpsInquiries=true,adminAuthSession={access_token:'simulation'},taskWriteEpoch=0;
    const getCurrentRoute=()=>'My Tasks', loadOpsBoardInquiries=()=>{};
    const j={job:'123',ref:'TRY-1',code:'ORD-1',version:0,title:'ORD-1 · Caps × 50',status:'IN_PROGRESS',qty:50,pieces:0};
    const feed={jobs:[j],workers:[{id:'two',name:'Clark'}],linked:['old']};
    async function productionRpc(p){
      if(p?.op==='request'){
        j.pending=true;j.incoming=true;j.version++;j.pieces=Number(p.pieces);j.note=p.note;
      }
      if(p?.op==='accept'){j.pending=false;j.incoming=false}
      return feed;
    }
    function loadMyTasks(){
      document.body.innerHTML='<section class="my-tasks-page"><div class="my-task-list">'+jobCard(j)+'</div></section>';
      bindMyTasksEvents()
    }
    loadMyTasks();
  """)
  assert p.evaluate("mergeJobs([{id:'old'},{id:'keep'}],{...feed,jobs:[j,j]}).length===2")
  p.click('[data-job-op=request]')
  p.select_option('select','two')
  p.fill('input[name=pieces]','20')
  p.fill('input[name=note]','<img src=x> Test')
  p.click('[value=send]')
  p.wait_for_selector('[data-job-op=accept]')
  assert not p.locator('img').count()
  assert p.evaluate('mergeJobs([],feed).length===0')
  p.click('[data-job-op=accept]')
  p.wait_for_selector('[data-job-op=request]')
  assert '30 pcs left' in p.inner_text('body')
  assert p.evaluate('mergeJobs([],feed).length===1')
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  print('passed',width)
  p.close()
