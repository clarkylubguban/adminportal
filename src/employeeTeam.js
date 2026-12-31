import {bindMemos, employeeRequest} from './employeeAccess.js';
import {shopDisplay} from './employeeQr.js';
import {openShift} from './employeeShift.js';
import {createTaskDraft,approveAndAssignTask,createIdempotencyKey} from './services/tasks.js';

const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const money=n=>Number(n).toLocaleString('en-PH',{style:'currency',currency:'PHP'});
const time=t=>t?new Date(t).toLocaleTimeString('en-PH',{timeZone:'Asia/Manila',hour:'numeric',minute:'2-digit'}):'—';
const pending=t=>['TO_DO','IN_PROGRESS','NEEDS_REVISION'].includes(t.status);
const outstanding=t=>pending(t)||t.status==='FOR_REVIEW';
const badge=(label,style='')=>`<span class="et-tag ${style}">${esc(label)}</span>`;
const tabs={overview:'Overview',today:'Today',payroll:'Payroll',access:'Access'};

function row(u,tab,today){
 if(tab==='payroll'){
  const p=u.pay;
  const status=p.confirmed?badge('Released','green'):p.paidEarly?badge(p.pending?'Paid early · review':'Paid early · finalize','amber'):p.earlyOffer?badge('Early release available','green'):p.pending?badge(p.pending+' for review','amber'):
    !p.days?badge('No paid shifts'):p.end>today?badge('In progress'):badge('Ready','green');
  return [status,money(p.gross),money(p.deduction),`<b>${money(p.net)}</b>${p.paidEarly?`<small> · Paid early ${money(p.paidEarly)}</small>`:""}`,p.confirmed?'Payslip':'Review'];
 }
 if(tab==='access')return [u.hasPin?badge('PIN set','green'):badge('No PIN','amber'),esc(u.start||'—'),esc(u.end||'—'),u.pending?badge(u.pending+' pending','amber'):'Up to date','Schedule'];
 const done=u.tasks.filter(t=>t.status==='DONE').length;
 const status=u.out?badge('Shift ended'):u.in?badge('On shift','green'):badge(u.status||'No time in','amber');
 return [status,time(u.in)+(u.late?`<small>${Number(u.late)} min late</small>`:''),time(u.out),
  u.tasks.length?`${done} / ${u.tasks.length}<progress max="${u.tasks.length}" value="${done}"></progress>`:'—','Tasks'];
}

// Overview uses the same PH workday and assignment scope as Today.
function overview({people}){
 const rows=people.map((u,i)=>({
   u,i,done:u.tasks.filter(t=>t.status==='DONE'),
   open:u.tasks.filter(outstanding)
 }));
 const missing=rows.filter(({u})=>!u.in&&!u.out).length;
 const count=k=>rows.reduce((sum,r)=>sum+r[k].length,0);
 const stats=[['On duty',people.filter(u=>u.in&&!u.out).length],['Timed out',people.filter(u=>u.out).length],
   ['Tasks completed',count('done')],['Pending tasks',count('open')]];
 const tasks=(items,done)=>items.map(t=>`<div class="et-task">${esc(t.title)}${done?'':` <small>${esc(t.status.replaceAll('_',' ').toLowerCase())}</small>`}</div>`).join('');
 return `<div class="et-stats">${stats.map(([label,n])=>`<div>${label}<b>${n}</b></div>`).join('')}</div>
 <div class="et-roster"><div class="et-filters">
 <button data-filter="all">All staff · ${rows.length}</button>
 <button data-filter="pending">With pending · ${rows.filter(r=>r.open.length).length}</button>
 <button data-filter="missing">No time in · ${missing}</button></div>
 <div class="et-line et-head et-summary"><span>Employee</span><span>Attendance</span><span>Completed · today’s tasks</span><span>Pending</span></div>
 ${rows.map(({u,i,done,open})=>`<div class="et-line et-summary" data-person-index="${i}" data-open="${!!open.length}" data-missing="${!u.in&&!u.out}">
 <div class="et-id"><span class="et-avatar">${esc(u.name.trim().split(/\s+/).slice(0,2).map(w=>w[0]).join(''))}</span><b>${esc(u.name)}</b></div>
 <div>${u.out?badge('Timed out'):u.in?badge('On duty','green'):badge(u.status||'No time in','amber')}
 <small>${u.in?'In '+time(u.in):'No time in'}${u.out?' · Out '+time(u.out):''}</small>${u.late>0?`<small>${Number(u.late)} min late</small>`:''}</div>
 <div class="et-done"><small class="et-label">Completed</small>${tasks(done,true)||'<small>None recorded</small>'}</div>
 <div><small class="et-label">Pending</small>${tasks(open,false)||`<small>${u.tasks.length?'None pending':'No tasks assigned'}</small>`}</div>
 <button data-member="${i}" aria-label="Tasks for ${esc(u.name)}">Tasks</button></div>`).join('')}
 <p data-empty hidden>No matching employees.</p></div>`;
}

function renderList({people,today},tab){
 const total=k=>money(people.reduce((s,u)=>s+Math.round(u.pay[k]*100),0)/100);
 const count=f=>people.filter(f).length;
 const summary=tab==='payroll'?[['Take-home total',total('net')],['Gross pay',total('gross')],['CA deductions',total('deduction')],['Released',count(u=>u.pay.confirmed)+' / '+people.length]]:
  tab==='access'?[['PINs set',count(u=>u.hasPin)],['No PIN',count(u=>!u.hasPin)],['Scheduled',count(u=>u.start)],['Unread memos',people.reduce((s,u)=>s+u.pending,0)]]:
  [['On shift',count(u=>u.in&&!u.out)+' / '+people.length],['No time in',count(u=>!u.in)],['Late today',count(u=>u.late>0)],['Pending tasks',people.reduce((s,u)=>s+u.tasks.filter(outstanding).length,0)]];
 const labels=tab==='payroll'?['Status','Gross pay','CA','Take-home']:tab==='access'?['PIN access','Start','End','Memos']:['Attendance','Time in','Time out','Tasks done'];
 return `<div class="et-stats">${summary.map(([k,v])=>`<div>${k}<b>${v}</b></div>`).join('')}</div>
 <div class="et-roster"><div class="et-line et-head"><span>Employee</span>${labels.map(k=>`<span>${k}</span>`).join('')}</div>
 ${people.map((u,i)=>{
   const cells=row(u,tab,today),action=cells.pop();
   const initials=u.name.split(/\s+/).slice(0,2).map(w=>w[0]).join('');
   return `<div class="et-line"><div class="et-id"><span class="et-avatar">${esc(initials)}</span><b>${esc(u.name)}</b></div>
   ${cells.map((v,n)=>`<div><small class="et-label">${labels[n]}</small>${v}</div>`).join('')}
   <button data-member="${i}" aria-label="${action} for ${esc(u.name)}">${action}</button></div>`
 }).join('')||'<p>No active staff.</p>'}</div>
 ${tab==='payroll'?'<p>Totals show earnings after CA, before early payments. Open Review for the amount still due. Estimates exclude pending shifts. CA posts once when the owner confirms payroll release.</p>':''}`;
}

// Use the Workboard commands and retain both retry keys until assignment succeeds.
export async function assignToday(job,session){
 const currentSession=()=>typeof session==="function"?session():session;
 if(!job.task)job.task=(await createTaskDraft(job.payload,currentSession(),job.key)).task;
 if(job.task.status==='DRAFT'){
  const {assignedUserId,reviewerUserId,submissionDeadline}=job.payload;
  job.task=(await approveAndAssignTask(job.task.id,{expectedVersion:job.task.version,
   assignedUserId,reviewerUserId,submissionDeadline,startDeadline:null,approvalDeadline:null},currentSession(),job.key+'-assign')).task;
 }
 if(!pending(job.task)||job.task.assignedUserId!==job.payload.assignedUserId)
  throw Error('Check this task in Workboard before retrying.');
}

function taskDialog(root,u,today,session,actor,canAssign,reload){
 const panel=document.createElement('dialog');
 panel.className='employee-shift';
 panel.innerHTML=`<header><b>${esc(u.name)} · Tasks</b><button data-close>Close</button></header>
 <article><section>${u.tasks.map(t=>`<div class="es-row"><span>${esc(t.title)}</span><small>${esc(t.status.replaceAll('_',' '))}</small></div>`).join('')||'No tasks due today.'}</section>
 ${canAssign?`<section><h3>Assign for today</h3><form><label>Task<input name="title" required maxlength="200"></label>
 <label>Due (PH)<input name="due" type="time" required value="18:00"></label>
 <button class="es-action">Assign</button></form><p>You will review this task in Workboard.</p></section>`:'<p>Task creation requires Workboard access.</p>'}
 <div role="alert"></div></article>`;
 root.append(panel);panel.showModal();
 panel.onclose=()=>panel.remove();
 panel.querySelector('[data-close]').onclick=()=>panel.close();
 let job;
 panel.onsubmit=async e=>{
  e.preventDefault();
  const form=e.target,button=form.querySelector('button'),msg=panel.querySelector('[role=alert]');
  if(button.disabled)return;
  const title=form.elements.title.value.trim(),submissionDeadline=today+'T'+form.elements.due.value+':00+08:00';
  if(!title||Date.parse(submissionDeadline)<=Date.now()){msg.textContent='Enter a task and a future deadline today.';return}
  if(!job)job={key:createIdempotencyKey('team'),payload:{title,brief:title,sourceType:'MANUAL',priority:'MEDIUM',
    assignedUserId:u.id,reviewerUserId:actor,timeTrackingMode:'EXPECTED',draftApprovalRequired:false,scheduledDate:today,submissionDeadline}};
  button.disabled=true;msg.textContent='Assigning…';
  try{
   await assignToday(job,session);
   panel.close();reload();
  }catch(err){
   msg.textContent=(job.task?'Draft saved. ':'')+err.message;
   if(!job.task&&err.status>=400&&err.status<500)job=null;
   if(job){form.querySelectorAll('input').forEach(i=>i.readOnly=true);button.textContent='Retry'}
   button.disabled=false;
  }
 };
}

export function mountEmployeeTeam(root,{role,actor,session,rpc,canAssign}){
 if(!root||!['owner','admin'].includes(role))return;
 const owner=role==='owner',who=actor();
 let tab='overview',filter='all',start='',seq=0,data,timer,previous='';
 const daily=()=>tab==='today'||tab==='overview';
 const alive=()=>root.isConnected&&actor()===who;
 const access=p=>employeeRequest(p,session().access_token);
 root.innerHTML=`<div class="et-flex"><div><h1>Employees</h1><small data-date></small></div>
 <div><button data-shop-code aria-expanded="false">Shop QR</button> <button data-refresh>Refresh</button> ${owner?'<button data-display>Shop PC</button> <button class="et-primary" data-memos>Memos & PINs</button>':''}</div></div>
 <div data-qr-panel hidden></div>
 <div class="et-bar"><div>${(owner?Object.keys(tabs):['overview','today']).map(k=>`<button data-tab="${k}">${tabs[k]}</button>`).join('')}</div>
 <div data-range hidden><input type="month" aria-label="Payroll month"><select aria-label="Cutoff"><option value="01">1–15</option><option value="16">16–end</option></select></div></div>
 <input data-search type="search" aria-label="Search employee" placeholder="Search employee"><div role="alert"></div><div data-rows></div>`;
 const find=s=>root.querySelector(s),list=find('[data-rows]'),error=find('[role=alert]'),range=find('[data-range]');
 const search=find('[data-search]');
 function applyFilters(){
  if(tab!=='overview')return;
  const term=search.value.trim().toLowerCase();
  let visible=0;
  list.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===filter));
  list.querySelectorAll('[data-person-index]').forEach(el=>{
   const match=filter==='all'||el.dataset[filter==='pending'?'open':'missing']==='true';
   el.hidden=!match||!data.people[el.dataset.personIndex].name.toLowerCase().includes(term);
   if(!el.hidden)visible++;
  });
  const empty=list.querySelector('[data-empty]');
  if(empty)empty.hidden=visible>0;
 }
 search.oninput=applyFilters;
 const display=shopDisplay(root,()=>rpc('employee_shop_qr_v1',{}));
 function onVisible(){if(!document.hidden&&daily()&&!root.querySelector('dialog[open]'))reload(true)}
 document.addEventListener('visibilitychange',onVisible);
 if(owner)find('[data-display]').onclick=()=>{
  const panel=document.createElement('dialog');
  panel.className='employee-shift memo-panel';
  panel.innerHTML=`<header><b>Attendance display</b><button data-close>Close</button></header>
   <article><section><p>On the shop PC, open POS → Attendance QR. Enter the code shown on that PC only.</p>
   <form><label>Shop PC code<input name="pair" required autocomplete="off" maxlength="24" placeholder="XXXX XXXX XXXX XXXX"></label>
   <button class="es-action">Authorize PC</button></form>
   <p role="status">Checking…</p><button data-revoke hidden>Disconnect shop PC</button></section></article>`;
  root.append(panel);panel.showModal();
  panel.onclose=()=>panel.remove();
  panel.querySelector('[data-close]').onclick=()=>panel.close();
  const msg=panel.querySelector('[role=status]'),off=panel.querySelector('[data-revoke]'),form=panel.querySelector('form');
  async function run(op,pairing){
   form.inert=true;off.disabled=true;
   try{
    const {enabled}=await access({op,pairing});
    off.hidden=!enabled;
    msg.textContent=enabled?'One PC authorized. Open Attendance QR on that PC.':'No PC authorized.';
    form.reset();
   }catch(e){msg.textContent=e.message}
   finally{form.inert=false;off.disabled=false}
  }
  off.onclick=()=>{if(confirm('Stop the current shop QR display?'))run('displayRevoke')};
  form.onsubmit=e=>{
   e.preventDefault();
   const code=form.elements.pair.value.toLowerCase().replace(/[ -]/g,'');
   if(!/^[a-f0-9]{16}$/.test(code)){msg.textContent='Enter the 16 characters on the shop screen.';return}
   if(off.hidden||confirm('Replace the authorized PC? The previous display will stop.'))run('displayApprove',code);
  };
  run('displayStatus');
 };
 if(owner)bindMemos(root,access,true,()=>reload());
 const observer=new MutationObserver(()=>{
   if(!alive()){observer.disconnect();display.dispose();document.removeEventListener('visibilitychange',onVisible);clearTimeout(timer);seq++;root.querySelectorAll('dialog').forEach(d=>d.close())}
 });
 observer.observe(document.getElementById('root'),{childList:true,subtree:true});
 function schedule(){
   clearTimeout(timer);
   if(alive())timer=setTimeout(()=>document.hidden||(!daily()&&root.querySelector('dialog[open]'))?schedule():reload(true),daily()?5000:15000);
 }
 async function reload(quiet=false){
  if(!alive())return;
  clearTimeout(timer);
  const n=++seq;
  if(!quiet){list.textContent='Loading employees…';previous='';error.textContent=''}
  root.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===tab));
  find('[data-shop-code]').hidden=!daily();
  if(!daily())display.hide();
  search.hidden=tab!=='overview';
  range.hidden=tab!=='payroll';
  try{
   const next=await rpc('employee_team_v1',{tab:daily()?'today':tab,start:tab==='payroll'?start||null:null});
   if(n!==seq||!alive())return;
   data=next;
   if(tab==='payroll'){
    start=data.start;range.querySelector('input').value=start.slice(0,7);range.querySelector('select').value=start.slice(-2);
   }
   find('[data-date]').textContent=data.today+' · Philippine time';
   const html=tab==='overview'?overview(data):renderList(data,tab);
   if(previous!==html){list.innerHTML=html;previous=html;applyFilters()}
   error.textContent='';
  }catch(e){
   if(n===seq&&alive()){list.replaceChildren();previous='';error.textContent=e.message||'Unable to load employees.'}
  }finally{if(n===seq)schedule()}
 }
 range.onchange=()=>{
  const month=range.querySelector('input').value;if(!month)return;
  start=month+'-'+range.querySelector('select').value;reload();
 };
 root.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b||b.closest('dialog'))return;
  if(b.hasAttribute('data-refresh'))return reload();
  if(b.dataset.filter){filter=b.dataset.filter;applyFilters();return}
  if(b.dataset.tab){tab=b.dataset.tab;return reload()}
  if(!b.hasAttribute('data-member'))return;
  const u=data.people[Number(b.dataset.member)];
  if(daily())return taskDialog(root,u,data.today,session,who,canAssign,reload);
  if(!owner)return;
  const modal=openShift({actor,access,focus:tab,rpc:p=>rpc('employee_shift_v2',{
    ...(tab==='payroll'?{p_from:start}:{}),...p,p_employee:u.id})});
  modal.addEventListener('close',()=>reload(),{once:true});
 });
 reload();
}

