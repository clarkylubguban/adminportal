// The production order owns state. Never create a second Workboard task.
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => "&#"+c.charCodeAt(0)+";");
export function mergeJobs(tasks, feed) {
  const hidden = new Set(feed.linked || []);
  const jobs = new Map();
  for (const j of feed.jobs || []) {
    if (j.incoming) continue;
    const id = "production:"+j.job;
    jobs.set(id,{id,taskCode:j.code,title:j.title,status:j.status,production:j,
      sourceType:"PRODUCTION",sourceRecordId:j.job,completedAt:j.completedAt,
      submissionDeadline:j.due ? j.due+"T23:59:59+08:00" : null});
  }
  return [...tasks.filter(t=>!hidden.has(t.id)&&!t.production),...jobs.values()];
}
function controls(j) {
  const button=(op,label)=>`<button type="button" data-job-op="${op}" data-job-id="${esc(j.job)}" data-version="${j.version}">${label}</button>`;
  if (j.incoming) return button("accept","Accept & continue")+button("decline","Decline");
  if (j.pending) return button("cancel","Cancel transfer");
  if (j.status==="DONE") return "";
  return `<a href="/production?order=${encodeURIComponent(j.ref)}">Open production</a>`+
    (j.status==="IN_PROGRESS"&&j.qty>0?button("request","Hand Over"):"");
}
export function jobCard(j) {
  const progress=j.qty>0&&j.status==="IN_PROGRESS"? (j.qty-j.pieces)+" pcs left":"";
  const history=(j.history||[]).map(h=>`<p>${esc(h.from)} → ${esc(h.to)} · ${h.pieces} pcs · ${esc(h.decision||"Pending")} · ${esc(new Date(h.decided||h.at).toLocaleString("en-PH",{timeZone:"Asia/Manila"}))}</p>`).join("");
  return `<article class="my-task-card"><div class="my-task-card-main">
  <small>${j.incoming?"Incoming job":j.pending?"Waiting for acceptance":"Production"} · ${esc(j.status.replaceAll("_"," "))}</small>
  <strong>${esc(j.title)}</strong><small>${esc(j.due||"")} ${progress}</small>
  ${j.note?'<p>'+esc(j.note)+'</p>':""}${history?'<details><summary>Transfer history</summary>'+history+'</details>':""}
  </div><div class="my-task-card-actions">${controls(j)}</div></article>`;
}
export function handoverForm(j,workers) {
  const modal=document.createElement("dialog");
  modal.style.cssText="width:min(430px,95vw);border:1px solid #ddd;border-radius:16px;padding:20px;color:#17191c;font:inherit";
  modal.innerHTML=`<form method="dialog"><strong>Hand Over · ${esc(j.code)}</strong>
    <p>${esc(j.title)}</p><label>Transfer to<select required name="to"><option value="">Choose employee</option>
    ${workers.map(w=>'<option value="'+esc(w.id)+'">'+esc(w.name)+'</option>').join("")}</select></label>
    <label>Total pieces completed<input name="pieces" type="number" step="1" required min="${j.pieces}" max="${j.qty-1}" value="${j.pieces}"></label>
    <output></output><label>Note (optional)<input name="note" maxlength="300"></label>
    <button type="submit" value="send">Confirm transfer</button> <button formnovalidate value="cancel">Cancel</button></form>`;
  const form=modal.querySelector("form"), count=form.elements.pieces;
  for(const el of form.querySelectorAll("input,select,button"))el.style.cssText="display:block;width:100%;box-sizing:border-box;padding:10px;margin:8px 0;border:1px solid #ccc;border-radius:8px;font:inherit";
  form.querySelector("button").style.background="#bbfc35";
  count.oninput=()=>form.querySelector("output").textContent=count.validity.valid?(j.qty-count.value)+" remaining":"Check quantity";
  count.oninput();
  document.body.append(modal);
  return new Promise(resolve=>{
    modal.onclose=()=>{modal.remove();resolve(modal.returnValue==="send"?Object.fromEntries(new FormData(form)):null)};
    modal.showModal();
  });
}
