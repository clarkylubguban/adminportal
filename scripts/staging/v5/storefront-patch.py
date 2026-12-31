import re
s=open('shop.orig.js').read()
def cut(a,b,v):
 global s
 i=s.index(a);s=s[:i]+v+s[s.index(b,i):]
def rep(a,b):
 global s
 assert a in s,a
 s=s.replace(a,b)
cut('var N=[["TRRY','var k=pe(fa())','''const catalog=window.stageCatalog;
var N=catalog.map(p=>[p.name,p.cat,+p.price,p.brand,p.multi&&p.colors[0]||"Default"]),
Cu=N.map((p,i)=>i),Gi=[],Ht=()=>true,
_i=i=>catalog[i].multi&&catalog[i].colors.length?catalog[i].colors:["Default"],
key=(i,color,size)=>catalog[i].multi?(catalog[i].colors.length?color:"")+"|"+(catalog[i].sizes.length?size:""):"single",
Go=(i,c=N[i][4])=>(catalog[i].multi&&catalog[i].sizes.length?catalog[i].sizes:["One size"]).filter(z=>!catalog[i].off.includes(key(i,c,z))),
price=(i,c,z)=>Number(catalog[i].prices[key(i,c,z)]??N[i][2]),
stock=(i,c,z)=>Number(catalog[i].qty[key(i,c,z)]||0),
gu=e=>e.reduce((a,t)=>a+t.q*price(t.i,t.color,t.size),0),
pics=(i,c)=>{let p=catalog[i],a=p.photos.filter(f=>!c||!f.color||f.color===c).sort((a,b)=>Number(b.id===p.cover)-Number(a.id===p.cover));return a.length?a.map(t=>t.src):["data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="]},
qd=i=>pics(i)[0];
''')
cut('function Zi({','[u,o]=(0,Su.useState)', '''function Zi({item:e,name:a,angle:t,color}){let urls=pics(e,color),l=urls.map((_,i)=>"Photo "+(i+1)),''')
cut('L=s=>s===0?',';return(0,Re.jsxs)("section"', 'L=s=>urls[s],x=s=>{d(!1),o((s+urls.length)%urls.length)}')
rep('" / 6 ','" / "+urls.length+" ')
cut('var M=pe(fa()),qe=Gi.map','Ki="Torralba','var h=pe(fa()),le=pe(Fa()),Pt=e=>"₱"+Number(e).toLocaleString("en-PH"),WS={Black:"#111",White:"#fff",Gray:"#888",Navy:"#164"},')
cut('rx=e=>','function ji()', '''rx=e=>(0,h.jsx)("img",{src:qd(e),alt:N[e][0]});async function sx(){throw Error("Staging only")}''')
cut('(0,le.useEffect)(()=>{fetch("/api/bestsellers")','let pl=', '')
cut('l(JSON.parse(localStorage.trryBag','let S=pl.current','E(!0)},[]),(0,le.useEffect)(()=>{')
cut(',(0,h.jsx)("button",{onClick:()=>a("My orders")',']}),Wi=', ',(0,h.jsx)("span",{children:"STAGING · TEST PRODUCTS"})')
rep('px(Ie)','px(0)')
rep('src:Ht(S)?"/gallery/"+S+"-1.webp":"/"+S+".webp"','src:pics(S)[1]||qd(S)')
rep('(0,h.jsx)(Qi,{open:_o}),','')
cut('mx.map(S=>en(S)),','(0,h.jsxs)("footer"', 'mx.map(S=>en(S))]})]})]}),')
cut('(0,h.jsxs)("footer"', 'ref:pl,', '(0,h.jsxs)("dialog",{className:e==="Product"?"productModal":e==="Shopping cart"?"orderSheet":"",ref:pl,')
rep('item:String(f),angle:cx,name:N[f][0]+" "+L})','item:String(f),angle:cx,name:N[f][0]+" "+L,color:L},f+L)')
rep('Pt(N[f][2])','Pt(price(f,L,r))')
rep('onClick:()=>x(S)','onClick:()=>{x(S);n("");c(1)}')
rep('Go(f).map(S','Go(f,L).map(S')
rep('onClick:()=>n(S),children:S','disabled:stock(f,L,S)<1,onClick:()=>{n(S);c(1)},children:S')
rep('(0,h.jsx)(Yi,{})','catalog[f].guide&&(0,h.jsxs)("details",{className:"fitGuide",children:[(0,h.jsx)("summary",{children:"Size guide"}),(0,h.jsx)("p",{style:{whiteSpace:"pre-line"},children:catalog[f].guide})]})')
rep('children:["Quantity ",Wi(s,c)]})','children:["Quantity ",Wi(s,c)]}),(0,h.jsx)("div",{className:"copy",ref:node=>{if(node)window.showCopy(node,catalog[f].desc)}})')
rep('if((t[zd]?.q||0)+s>99)','if((t[zd]?.q||0)+s>Math.min(99,stock(f,L,r)))')
rep('Limit of 99 per variant.','Quantity exceeds available test stock.')
rep('Pt(s*N[f][2])','Pt(s*price(f,L,r))')
rep('Pt(S.q*N[S.i][2])','Pt(S.q*price(S.i,S.color,S.size))')
rep('Go(S.i).map','Go(S.i,S.color).map')
rep('if(m(""),ot<0)','if(Ie.q+(t[ot]?.q||0)>stock(Ie.i,Ie.color,S))return m("Insufficient test stock");if(m(""),ot<0)')
rep('Wi(S.q,Ie=>l(','Wi(S.q,Ie=>Ie>stock(S.i,S.color,S.size)?m("Insufficient test stock"):l(')
rep('Store pickup: GCash payment first. Maxim delivery: cash on delivery (COD).','Test cart only. No payment or inventory changes.')
rep('onClick:()=>{ml.current=crypto.randomUUID(),a("Checkout")},children:["Checkout "', 'disabled:true,children:["Staging only "')
open('public/shop.js','w').write(s)
s=open('patch.py').read().split("rep('onClick:()=>{ml.current")[0]
exec(s)
rep('async function sx(){throw Error("Staging only")}', '''async function sx(data){
 if(!data.lines)throw Error("Staging only");
 let {method,payment,barangay,city}=data.checkout;
 const p={id:data.id,mode:'TEST',method,payment,total:gu(data.lines),items:data.lines.map(z=>({code:catalog[z.i].code,key:key(z.i,z.color,z.size),q:z.q,price:price(z.i,z.color,z.size)}))};
 if(method==='maxim'){p.barangay=barangay.trim();p.city=city.trim()}
 const receipt=await window.testReceipt(p);
 for(let row of data.lines){let k=key(row.i,row.color,row.size);catalog[row.i].qty[k]=Math.max(0,catalog[row.i].qty[k]-row.q)}
 return receipt
}''')
rep('Vi(s.q*N[s.i][2])','Vi(s.q*price(s.i,s.color,s.size))')
rep('onClick:()=>{ml.current=crypto.randomUUID(),a("Checkout")}', 'onClick:()=>{ml.current=crypto.randomUUID();a("Checkout")}')
rep('L("email","Email","email",!0)','L("email","Email","email")')
rep('customer:"",phone:"",email:""','customer:"Test Customer",phone:"09000000000",email:"demo@example.invalid"')
rep('street:"",barangay:""','street:"Test street",barangay:"Poblacion"')
rep('children:"Contact"','children:"Test checkout · Dummy details only"')
rep('children:n?"Pay for your order in cash on delivery. We will confirm the actual rider fee before booking.":"Wait for stock confirmation and GCash instructions. Pay via GCash before collecting your order."','children:"Simulation only. No payment, booking or inventory deduction."')
rep('Place order','Submit test order')
rep('Pending stock confirmation. Wait for our call or text before paying or visiting.','Test receipt saved. No sale, payment or delivery. Test stock resets after 10 minutes.')
rep('onClick:()=>a("My orders"),children:"View my orders"','onClick:Vo,children:"Continue shopping"')
rep('Unable to verify your request. Check your details and connection, then retry.','Check delivery area, price and stock. Refresh if availability changed.')
rep('className:"purchase"','className:"purchase",autoComplete:"off"')
rep('Store pickup: GCash payment first. Maxim delivery: cash on delivery (COD).','Test checkout only.') if False else None
rep('e.map((s,c)=>(0,k.jsxs)("div"','e.map((s,c)=>(0,k.jsxs)("div"')
rep('value:Ie,children:[Ie," / ",S.color]','value:Ie,disabled:stock(S.i,S.color,Ie)<S.q,children:[Ie," / ",S.color]')
rep('style:{background:WS[S]}','style:{background:WS[S]||"#ddd"}')
s=s.replace(r'We\u2019ll contact you to confirm availability. No payment due now.', 'Test only. No contact details are sent.')
open('public/shop.js','w').write(s)
import re
s=open('public/start.js').read().split('window.testReceipt=')[0]
key=re.search("apikey:'[^']+'",s)[0]
open('public/start.js','w').write(s+"""window.testReceipt=async p=>{
 const r=await fetch('https://fszkypwovpdthqfobxrk.supabase.co/rest/v1/rpc/trry_v5_stage_checkout',{method:'POST',headers:{"""+key+""",'Content-Type':'application/json'},body:JSON.stringify({p}),cache:'no-store'});
 if(!r.ok)throw Error('Rejected');
 const receipt=await r.json();if(receipt.test!==true||receipt.id!==p.id||+receipt.total!==p.total)throw Error('Invalid test receipt');return receipt
};
""")
