/* TRRY 100 x 150 mm direct thermal documents. Read-only rendering. */
(function(root){
"use strict";
const W=400,H=600,S=2,M=16,R=384,B=568, C='#000';
const safe=v=>String(v??'').trim();
const clean=v=>safe(v).replace(/[^A-Za-z0-9_-]/g,'-').slice(0,80)||'document';
function render(s,makeCanvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;}){
 if(!s||!safe(s.ref)||!s.data)throw Error('Confirmed reference required');
 const p=s.data,prod=s.kind==='production',pages=[];let c,g,y;
 if(prod&&s.released!==true)throw Error('Released job required');
 function font(z,b=false){g.font=(b?700:400)+' '+z+'px Inter, Arial, sans-serif';}
 function tx(t,x,v,z=14,b=false){font(z,b);g.fillStyle=C;g.fillText(t,x,v);}
 function rule(v){g.strokeStyle=C;g.lineWidth=.8;g.beginPath();g.moveTo(M,v);g.lineTo(R,v);g.stroke();}
 function wrap(v,width,z=14,b=false){font(z,b);const out=[];for(const par of safe(v).split(/\r?\n/)){let l='';for(const word of par.split(/\s+/)){if(!word)continue;const t=l?l+' '+word:word;if(g.measureText(t).width<=width){l=t;continue}if(l)out.push(l);l='';for(const ch of word){if(l&&g.measureText(l+ch).width>width){out.push(l);l=''}l+=ch;}}out.push(l)}return out.length?out:[''];}
 function page(){c=makeCanvas(W*S,H*S);g=c.getContext('2d');g.scale(S,S);g.fillStyle='#fff';g.fillRect(0,0,W,H);g.textBaseline='alphabetic';pages.push(c);tx('TRRY.',M,38,32,true);g.textAlign='right';tx(prod?'PRODUCTION JOB SLIP':'WALK-IN INQUIRY SLIP',R,22,13,true);tx(prod?'INTERNAL COPY':'PENDING QUOTATION',R,38,10,true);g.textAlign='left';rule(46);y=51;for(const l of wrap(s.ref,R-M,18,true)){tx(l,M,y+18,18,true);y+=22;}if(prod&&s.inquiryRef){tx('Inquiry: '+safe(s.inquiryRef),M,y+12,11);y+=15;}rule(y+4);y+=10;}
 function ensure(n){if(y+n>B)page();}
 function para(v,z=13,b=false,x=M,width=R-M){if(!safe(v))return;for(const l of wrap(v,width,z,b)){ensure(z+5);tx(l,x,y+z,z,b);y+=z+5;}}
 function head(v){ensure(40);rule(y+3);y+=9;para(v.toUpperCase(),13,true);}
 function field(k,v){if(safe(v))para(k+': '+safe(v),13);}
 function mark(v){g.strokeStyle=C;g.lineWidth=1;g.strokeRect(M,y+2,10,10);tx(v,M+16,y+12,12);y+=17;}
 // Only use a placement sketch for supported T-shirt fits, never as final artwork.
 function shirt(area){const a=area.toLowerCase();if(!['T-shirt','Boxtee','Oversize','Dri-fit'].includes(p.item)||!/(chest|front|back|neck|sleeve)/.test(a))return false;ensure(90);let x=M+2,t=y+4;g.lineWidth=1.1;g.strokeStyle=C;g.beginPath();[[20,0],[7,5],[0,22],[12,28],[18,19],[18,64],[52,64],[52,19],[58,28],[70,22],[63,5],[50,0]].forEach(([a,b],i)=>i?g.lineTo(x+a,t+b):g.moveTo(x+a,t+b));g.quadraticCurveTo(x+35,t+12,x+20,t);g.closePath();g.stroke();let mx=35,my=28,mw=8,mh=5;if(/left chest/.test(a))mx=43;else if(/right chest/.test(a))mx=23;else if(/neck/.test(a))my=5;else if(/upper back/.test(a)){my=14;mw=19;mh=21;}else if(/full/.test(a)){my=20;mw=22;mh=30;}else if(/lower/.test(a))my=49;else if(/left sleeve/.test(a)){mx=61;my=17;}else if(/right sleeve/.test(a)){mx=9;my=17;}g.fillStyle=C;g.fillRect(x+mx-mw/2,t+my,mw,mh);tx(/back|neck/.test(a)?'BACK':'FRONT',x+16,t+77,10,true);return true;}
 page();para([p.name,p.company].filter(Boolean).join(' / '),14,true);if(!prod)field('Mobile',p.contact);
 para([p.item,p.color,p.fabric,p.supply&&p.supply+' supplied'].filter(Boolean).join(' / '),14,true);
 const sizes=Object.entries(p.sizes||{}).filter(([,n])=>Number(n)>0);
 para((p.qty||sizes.reduce((a,[,n])=>a+Number(n),0)+' pcs').toUpperCase(),20,true);
 if(sizes.length)para(sizes.map(([k,n])=>k+' '+n).join('   |   '),14,true);else field('Sizes',p.sizeText);
 field('Deadline',p.deadline);if(prod)field('Assigned',p.assigned);else{field('Fulfillment',p.delivery);field('Address',p.location);}
 (p.placements||[]).forEach((r,i)=>{head(String(i+1).padStart(2,'0')+'  '+safe(r.area));const d=r.recommend?'TRRY to recommend size':r.dimensions||((r.width!=null&&r.height!=null)?r.width+' x '+r.height+' in':'Size to verify');const col=r.match?'Match artwork - to verify':r.colorText||(r.colors||[]).join(', ')||(r.service==='DTF print'?'Full color':'To verify');const detail=[safe(r.service)+(r.style?' / '+r.style:''),d+' | '+col,'Personalized: '+(r.personalized||'To verify'),prod?'Refer to approved artwork':('Artwork: '+safe(r.artwork))];if(prod&&detail.reduce((n,v,j)=>n+wrap(v,R-M-86,j===0?14:12,j===0).length,0)<=5&&shirt(safe(r.area))){const start=y;let x=M+86;for(const [j,v] of detail.entries()){for(const l of wrap(v,R-x,j===0?14:12,j===0)){tx(l,x,y+14,j===0?14:12,j===0);y+=17;}}y=Math.max(y,start+87);}else detail.forEach((v,j)=>para(v,j===0?14:12,j===0));if(!prod&&r.url)field('Link',r.url);});
 if(p.notes){head(prod?'Production notes':'Customer notes');para(p.notes,12);}
 if(prod){head('Quality check');ensure(88);['Correct garment / sizes / qty','Placement and color','Print / embroidery quality','Ready for packing'].forEach(mark);field('QC by','________________________');}
 else{head('Received for Admin review');para('Inquiry only. Not an invoice, quotation, payment receipt or confirmed order.',12);}
 for(let i=0;i<pages.length;i++){g=pages[i].getContext('2d');rule(579);tx('TRRY APPAREL',M,592,10,true);g.textAlign='right';tx('Page '+(i+1)+' / '+pages.length,R,592,10);g.textAlign='left';}
 return pages;
}
const bytes=s=>new TextEncoder().encode(s);
function pdf(pages){if(!pages.length)throw Error('No pages');let len=0;const chunks=[],offset=[0],push=v=>{const b=typeof v==='string'?bytes(v):v;chunks.push(b);len+=b.length;},obj=(n,f)=>{offset[n]=len;push(n+' 0 obj\n');f();push('\nendobj\n');};push('%PDF-1.4\n');obj(1,()=>push('<< /Type /Catalog /Pages 2 0 R >>'));obj(2,()=>push('<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>'));pages.forEach((c,i)=>{const k=3+i*3,j=Uint8Array.from(atob(c.toDataURL('image/jpeg',.98).split(',')[1]),ch=>ch.charCodeAt(0));const stream='q\n283.46457 0 0 425.19685 0 0 cm\n/Im0 Do\nQ\n';obj(k,()=>push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 283.46457 425.19685] /Resources << /XObject << /Im0 '+(k+1)+' 0 R >> >> /Contents '+(k+2)+' 0 R >>'));obj(k+1,()=>{push('<< /Type /XObject /Subtype /Image /Width '+c.width+' /Height '+c.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+j.length+' >>\nstream\n');push(j);push('\nendstream');});obj(k+2,()=>push('<< /Length '+bytes(stream).length+' >>\nstream\n'+stream+'endstream'));});const xref=len;push('xref\n0 '+offset.length+'\n0000000000 65535 f \n');for(let i=1;i<offset.length;i++)push(String(offset[i]).padStart(10,'0')+' 00000 n \n');push('trailer\n<< /Size '+offset.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');return new Blob(chunks,{type:'application/pdf'});}
function preview(pages,target){target.replaceChildren(...pages.map((c,i)=>{const im=document.createElement('img');im.src=c.toDataURL('image/png');im.alt='Thermal slip page '+(i+1);im.style.cssText='display:block;width:min(100%,400px);height:auto;margin:0 auto 12px;border:1px solid #ddd';return im;}));}
function download(pages,ref,kind='Inquiry'){const u=URL.createObjectURL(pdf(pages)),a=document.createElement('a');a.href=u;a.download='TRRY-'+kind+'-'+clean(ref)+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);}
async function print(pages){const frame=document.createElement('iframe');frame.title='Thermal print';frame.style.cssText='position:fixed;width:1px;height:1px;opacity:0;border:0;pointer-events:none';document.body.append(frame);try{const d=frame.contentDocument;d.open();d.write('<!doctype html><html><head><title>TRRY 100 x 150 mm</title><style>@page{size:100mm 150mm;margin:0}html,body{margin:0;padding:0}img{display:block;width:100mm;height:150mm;break-after:page;page-break-after:always}img:last-child{break-after:auto;page-break-after:auto}</style></head><body></body></html>');d.close();const images=pages.map(c=>{const i=d.createElement('img');i.src=c.toDataURL('image/png');d.body.append(i);return i;});await Promise.all(images.map(i=>i.decode()));frame.contentWindow.focus();frame.contentWindow.print();}finally{setTimeout(()=>frame.remove(),120000);}}
root.TRRYInquirySlip={render,pdf,preview,download,print};
})(typeof window!=='undefined'?window:globalThis);
