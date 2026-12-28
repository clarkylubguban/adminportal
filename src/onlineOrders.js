const clock=t=>new Date(t).toLocaleString('en-PH',{timeZone:'Asia/Manila',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
const status=o=>o.closed?'Previously released':['New','Confirmed','Preparing',o.rider?'Out for delivery':'Ready for pickup','Completed'][o.stage]
function action(o){
 if(o.stage===4||o.closed)return ''
 if(!o.stage)return 'confirm'
 if(!o.paid && (o.method==='gcash'||o.stage===3))return 'pay'
 return ['','prepare','ready','complete'][o.stage]
}
const next=o=>({confirm:o.brand==='TRRY'?'Confirm stock':'Confirm order',prepare:'Start preparing',ready:o.rider?'Mark out for delivery':'Mark ready for pickup',pay:o.method==='gcash'?'Verify GCash payment':'Record cash received',complete:'Complete order'})[action(o)]
function convert(o){
 return {...o,id:o.code,key:o.k,time:clock(o.placed),email:o.email||'',items:(o.items||[]).map(i=>({...i,item:i.product,qty:i.q})),
 events:[['Order placed',clock(o.placed)],...o.events.map(e=>[e.label,clock(e.at)])],
 p:o.paid?3:o.method==='cash'&&o.rider?2:0}
}
export async function mountOnlineOrders(root,rpc){
 if(!root)return
 root.textContent='Loading online orders…'
 let orders
 try{orders=(await rpc({action:'list'})).map(convert)}catch{root.textContent='Online Orders unavailable. Check admin access and refresh.';return}
 const pay=['Unpaid','Awaiting verification','COD','Paid']
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const currency=n=>'₱'+n.toLocaleString('en-PH')
 const fulfillment=o=>o.rider?'Delivery':'Pickup'
 const badge=(v,cls)=>'<span class="ooBadge '+cls+'">'+v+'</span>'
 let selected=null,stage=-1
 root.innerHTML=`<div class="ooHead"><div><span>RETAIL &nbsp; / &nbsp; WEBSITE SALES</span><h1>Online Orders</h1></div><span class="ooDemo">TRRY · STLOLAB</span></div>
 <div class="ooCard"><div class="ooTools"><div id="ooBrands">${['All brands','TRRY','STLOLAB'].map((v,i)=>'<button aria-pressed="'+(!i)+'">'+v+'</button>').join('')}</div>
 <input type="search" placeholder="Search order or customer" aria-label="Search online orders">
 <select aria-label="Fulfillment"><option>All fulfillment</option><option>Pickup</option><option>Delivery</option></select>
 <select aria-label="Payment"><option>All payments</option>${pay.map(x=>'<option>'+x+'</option>').join('')}</select></div>
 <div class="ooTabs"></div><div class="ooTable"></div><div class="ooFoot"><span aria-live="polite"></span><button>Refresh</button></div></div>
 <dialog aria-label="Online order details"></dialog>`
 const $=q=>root.querySelector(q),dialog=$('dialog'),[mode,payment]=root.querySelectorAll('select')
 let brand='All brands'
 function draw(){
 const query=$('input').value.trim().toLowerCase()
 const base=orders.filter(o=>(brand==='All brands'||o.brand===brand)&&(!mode.selectedIndex||fulfillment(o)===mode.value)&&(!payment.selectedIndex||pay[o.p]===payment.value)&&[o.id,o.name,...o.items.map(i=>i.item)].join(' ').toLowerCase().includes(query))
 $('.ooTabs').innerHTML=['All orders','New','Confirmed','Preparing','Pickup / Delivery','Completed'].map((name,i)=>`<button data-stage="${i-1}" aria-pressed="${stage===i-1}">${name} <span>${i?base.filter(o=>o.stage===i-1).length:base.length}</span></button>`).join('')
 const rows=base.filter(o=>stage<0||stage===o.stage)
 $('.ooTable').innerHTML=rows.length?`<table><thead><tr>${['Order','Brand','Customer','Fulfillment','Payment','Total','Status',''].map(v=>'<th>'+v+'</th>').join('')}</tr></thead><tbody>${rows.map(o=>`<tr data-id="${o.k}"><td><button>${esc(o.id)}</button><small>${o.time}</small></td><td><b class="ooBrand">${o.brand}</b></td><td><b>${esc(o.name)}</b><small>${o.items[0]?.qty} × ${esc(o.items[0]?.item)} · ${esc(o.items[0]?.size)}${o.items.length>1?" +"+(o.items.length-1):""}</small></td><td>${fulfillment(o)}</td><td>${badge(pay[o.p],'p'+o.p)}<small>${esc(o.method)}</small></td><td><b>${currency(o.total)}</b></td><td>${badge(status(o),'s'+o.stage)}</td><td>›</td></tr>`).join('')}</tbody></table>`:'<p class="ooEmpty">No matching orders.</p>'
 $('.ooFoot span').textContent=rows.length+' of '+orders.length+' orders'
 }
 function detail(o){
 selected=o
 const action=next(o)
 dialog.innerHTML=`<div class="ooHead"><div><span>${o.brand} / ONLINE ORDER</span><h2>${esc(o.id)}</h2></div><button aria-label="Close">×</button></div>
 <div class="ooPair">${badge(status(o),'s'+o.stage)}<small>${o.time}</small></div>
 <h3>Customer</h3><b>${esc(o.name)}</b><p>${esc(o.phone)} ${esc(o.email)}</p>
 <h3>Order items</h3>${o.items.map(i=>`<div class="ooPair"><div><b>${esc(i.item)}</b><small>${esc(i.color)} · Size ${esc(i.size)} · Qty ${i.qty}</small></div><b>${currency(i.qty*i.price)}</b></div>`).join('')}
 <h3>Fulfillment</h3><b>${o.rider?'Delivery':'Store pickup'}</b><p>${o.rider?esc(o.address):'Iligan City'}${o.rider?(!o.fee?' · Maxim · actual rider fee paid separately':' · Fee '+currency(o.fee)):''}</p>
 <h3>Payment</h3><div class="ooPair"><b>${esc(o.method)}</b>${badge(pay[o.p],'p'+o.p)}</div>
 <p>${esc(o.reference||'')}</p>
 <h3>Activity</h3>${o.events.map(([name,time])=>`<div class="ooPair"><small>${esc(name)}</small><small>${time}</small></div>`).join('')}
 <div class="ooBottom"><div class="ooPair"><b>Order total</b><b>${currency(o.total)}</b></div>
 ${o.method==='unselected'&&!o.closed?'<label>Confirm payment method <select id="retailMethod"><option value="">Choose…</option><option value="gcash">GCash</option><option value="cash">Cash</option></select></label>':''}
 ${o.method==='gcash'&&!o.closed&&o.stage===1&&!o.paid?'<label>Verified GCash reference <input id="retailRef" maxlength="100"></label>':''}
 <p role="alert"></p>
 ${action?'<button data-next>'+action+'</button>':o.closed?'<b>Previous handover · Read only</b>':o.stage===4?'<b>Order completed</b>':''}</div>`
 if(!dialog.open){dialog.showModal();dialog.scrollTop=0}
 }
 root.onclick=async e=>{
 const target=e.target.closest('button,tr[data-id]')
 if(!target)return

 if(target.closest('#ooBrands')){
 brand=target.textContent
 root.querySelectorAll('#ooBrands button').forEach(b=>b.setAttribute('aria-pressed',String(b===target)))
 }else if(target.hasAttribute('data-stage'))stage=Number(target.dataset.stage)
 else if(target.closest('[data-id]'))return detail(orders.find(o=>o.k===target.closest('[data-id]').dataset.id))
 else if(target.closest('.ooFoot'))return mountOnlineOrders(root,rpc)
 else if(target.hasAttribute('data-next')){
 const button=target;button.disabled=true
 try{const row=selected
 const changed=convert(await rpc({action:action(row),k:row.k,brand:row.brand,rev:row.events.length-1,method:$('#retailMethod')?.value,reference:$('#retailRef')?.value}))
 Object.assign(row,changed);if(dialog.open&&selected===row)detail(row)}
 catch(err){button.disabled=false;dialog.querySelector('[role=alert]').textContent='Update failed. Check payment details or refresh the order.';return}
  }else if(target.closest('dialog'))dialog.close()
 draw()
 }
 dialog.onclick=e=>{if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)dialog.close()}
 $('input').oninput=mode.onchange=payment.onchange=draw
 draw()
}
