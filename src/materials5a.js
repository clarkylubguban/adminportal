import { getCurrentAdminAuthSession } from "./lib/supabaseClient.js";
import { getApprovedAdminUser } from "./services/adminUsers.js";
import {
  correctMaterialRow,
  materialCorrectionHistory,
  previewCorrection,
  purchaseBasis,
  quotePurchaseLine,
  materialWorkflow,
  convertPurchaseQuantityToBase,
  createRawMaterial,
  isMaterialEnvironment,
  getMaterialLibrary,
  getMaterialPurchaseCostHistory,
  receiveMaterialStock,
  previewMaterialReceipt,
  saveMaterialUnitConfig,
} from "./services/adminMaterials.js";

const state = {
  edit: null,
  lines: [],
  session: null,
  user: null,
  library: null,
  loading: false,
  loaded: false,
  active: false,
  modal: null,
  historyRows: [],
  historyLoading: false,
  saving: false,
  message: "",
  error: "",
};
const root = document.querySelector("#root");
let scheduled = false;
let enhancing = false;

if (root && isMaterialEnvironment()) {
  new MutationObserver(() => scheduleEnhance()).observe(root, { childList: true });
  document.addEventListener("click", handleClick, true);
  document.addEventListener("input", onCorrectionInput,true);
  document.addEventListener("change", onCorrectionInput,true);
  document.addEventListener("input", updateReceiptPreview, true);
  document.addEventListener("input", e=>updateWorkflow(e.target.closest("[data-material-form]")),true);
  document.addEventListener("input", handleLineInput, true);
  document.addEventListener("change", handleLineInput, true);
  document.addEventListener("submit", reviewLine, true);
  document.addEventListener("submit", handleSubmit, true);
  window.addEventListener("popstate", () => {
    state.active = false;
    scheduleEnhance(true);
  });
  scheduleEnhance(true);
}

function scheduleEnhance(force = false) {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(async () => {
    scheduled = false;
    if (enhancing) return;
    enhancing = true;
    try {
      await enhanceInventoryPage(force);
    } finally {
      enhancing = false;
    }
  });
}

async function enhanceInventoryPage(force = false) {
  const page = document.querySelector(".inventory-page");
  if (!page) {
    state.edit=null;
    state.lines = [];
    state.library = state.user = state.session = state.modal = null;
    state.historyRows = [];
    state.message = state.error = "";
    state.loaded = false;
    state.active = false;
    return;
  }
  const tabs = page.querySelector(".inventory-tabs");
  if (!tabs) return;

  let tab = tabs.querySelector("[data-phase5a-materials-tab]");
  if (!tab) {
    tab = document.createElement("button");
    tab.type = "button";
    tab.dataset.phase5aMaterialsTab = "true";
    tab.textContent = "Raw Materials";
    tabs.append(tab);
  }
  tab.classList.toggle("active", state.active);

  let panel = page.querySelector("#phase5a-materials-panel");
  if (!panel) {
    panel = document.createElement("section");
    panel.id = "phase5a-materials-panel";
    panel.className = "phase5a-materials-panel";
    tabs.insertAdjacentElement("afterend", panel);
  }
  panel.hidden = !state.active;

  const heading = page.querySelector(".inventory-heading");
  for (const child of page.children) {
    if (child === heading || child === tabs || child === panel) continue;
    child.hidden = state.active;
  }
  if (state.active) {
    renderPanel(panel);
    if (force || (!state.loaded && !state.loading)) await loadLibrary();
  }
}

async function loadLibrary() {
  if (state.loading) return;
  state.loading = true;
  state.library = state.user = state.session = null;
  state.error = "";
  const panel = document.querySelector("#phase5a-materials-panel");
  if (panel) renderPanel(panel);
  try {
    state.session = await getCurrentAdminAuthSession();
    if (!state.session?.access_token) throw new Error("Please sign in again to access Raw Materials.");
    state.user = await getApprovedAdminUser(state.session);
    if (!["owner", "admin"].includes(String(state.user?.role || "").toLowerCase())) {
      state.library = { materials: [], locations: [], status: "restricted" };
    } else {
      state.library = await getMaterialLibrary(state.session);
      if (state.library.status === "error") throw state.library.error || new Error("Unable to load Raw Materials.");
    }
    state.loaded = true;
  } catch (error) {
    state.error = error?.message || "Unable to load Raw Materials.";
  } finally {
    state.loading = false;
    const currentPanel = document.querySelector("#phase5a-materials-panel");
    if (currentPanel && state.active) renderPanel(currentPanel);
  }
}

function renderPanel(panel) {
  if (!state.active) return;
  const scrollLeft=panel.querySelector(".phase5a-table-wrap")?.scrollLeft || 0;
  const materials = state.library?.materials ?? [];
  const locations = state.library?.locations ?? [];
  const canWrite = ["owner", "admin"].includes(String(state.user?.role || "").toLowerCase());
  const costed = materials.filter((item) => item.costStatus === "CURRENT").length;
  const needsSetup = materials.filter((item) => !item.baseUnit || !item.purchaseUnit).length;
  panel.innerHTML = `
    <div class="phase5a-materials-heading">
      <div>
        <h2>Raw Materials</h2>
        <p>Material stock, purchase history and weighted-average cost.</p>
      </div>
      ${canWrite && !state.loading ? `<button class="primary-button" type="button" data-material-action="create">New material</button><button type="button" class="note-button" data-material-action="plan">Production BOM</button>` : ""}
      <button class="note-button" type="button" data-phase5a-refresh ${state.loading ? "disabled" : ""}>Refresh</button>
    </div>
    ${state.message ? `<div class="phase5a-notice success">${escapeHtml(state.message)}</div>` : ""}
    ${state.error ? `<div class="phase5a-notice error">${escapeHtml(state.error)}</div>` : ""}
    ${!state.user ? `<div class="phase5a-empty"><strong>Loading material access…</strong></div>` :
      !canWrite ? `<div class="phase5a-empty"><strong>Owner / Admin access only</strong><span>Material costs and purchase history are restricted to authorized administrators.</span></div>` :
      state.loading && !state.loaded ? `<div class="phase5a-empty"><strong>Loading materials…</strong></div>` :
      state.error && !state.loaded ? `<div class="phase5a-empty"><strong>Material library unavailable</strong><span>Refresh to try again.</span></div>` : `
        <div class="phase5a-summary">
          <div><span>Materials</span><strong>${materials.length}</strong></div>
          <div><span>Costed</span><strong>${costed}</strong></div>
          <div><span>Unit setup needed</span><strong>${needsSetup}</strong></div>
        </div>
        ${materials.length ? `
          <div class="phase5a-table-wrap">
            <table class="phase5a-table">
              <thead><tr><th>Material</th><th>On hand</th><th>Last purchase price</th><th>Average cost</th><th>Stock value</th><th>Status</th><th></th></tr></thead>
              <tbody>
                ${materials.map((item) => {
                  const editing=state.edit?.variant===item.variantId;
                  const ready = item.active && item.purchasable && item.readinessStatus === "READY_FOR_USE";
                  const configured = Boolean(item.baseUnit && item.purchaseUnit && item.unitsPerPurchaseUnit);
                  const status = !configured ? "SET UNITS" : item.costStatus === "NEEDS_RECONCILIATION" ? "RECONCILE" : !ready ? "NOT READY" : item.costStatus === "NOT_COSTED" ? "READY" : "CURRENT";
                  const statusClass = status === "CURRENT" ? "good" : status === "RECONCILE" ? "warn" : "muted";
                  return `<tr>
                    <td><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.code || item.sku || "No code")}</small></td>
                    ${editableCells(item)}
                    <td>${inPlace(averageLabel(item),editing ? '<output data-mc-average></output><small data-mc-sub></small>' : "")}</td>
                    <td>${inPlace(item.inventoryValue === null ? "—" : formatMoney(item.inventoryValue),editing?'<output data-mc-value></output>':"")}</td>
                    <td><span class="phase5a-status ${statusClass}">${status}</span></td>
                    <td class="phase5a-actions">
                      <span class="mc-original" ${editing?'inert aria-hidden="true"':""}>
                      <button type="button" data-material-action="units" data-variant-id="${item.variantId}">Units</button>
                      <button type="button" data-material-action="receive" data-variant-id="${item.variantId}" ${!configured || status === "RECONCILE" || !ready || !locations.length || !canWrite ? "disabled" : ""}>Receive</button>
                      <button type="button" data-material-action="move" data-variant-id="${item.variantId}" ${!configured || !ready || status==="RECONCILE" || !locations.length ? "disabled" : ""}>Stock</button>
                      <button type="button" data-material-action="history" data-variant-id="${item.variantId}">History</button>
                      </span>
                      ${editing?`<span class="mc-overlay">${correctionControls(item)}</span>`:""}
                    </td>
                  </tr>`;
                }).join("")}
              </tbody>
            </table>
          </div>
          ${locations.length && materials.some(canPurchase) ? purchaseLines(materials) : ""}` : `
            <div class="phase5a-empty">
              <strong>No Material / Supply products yet</strong>
              <span>Choose New material to start tracking shared supplies.</span>
            </div>`}
        `}
    ${state.edit ? correctionDialog()+'<div role="alert" data-mc-notice></div>' : ""}
    ${state.modal ? renderModal(materials, locations) : ""}
  `;
  if (scrollLeft) panel.querySelector(".phase5a-table-wrap").scrollLeft=scrollLeft;
  if (state.edit && panel.querySelector("[data-mc-save]")) refreshCorrection(panel);
  for (const form of panel.querySelectorAll?.("[data-purchase-line]") || []) {
    refreshLine(form,state.lines.find(l=>l.key===form.dataset.purchaseLine));
  }
  if (state.modal?.line) {
    const form=panel.querySelector('[data-material-form="receive"]');
    form.elements.purchaseQuantity.value=state.modal.line.qty;
    form.elements.totalPurchaseCost.value=state.modal.line.total;
    form.elements.purchaseQuantity.readOnly=form.elements.totalPurchaseCost.readOnly=true;
    updateReceiptPreview({target:form});
  }
  if (state.modal) updateWorkflow(panel.querySelector("[data-material-form]"));
}

function renderModal(materials, locations) {
  const item = materials.find((row) => row.variantId === state.modal.variantId);
  if (state.modal.type === "move") return movementForm(item);
  if (state.modal.type === "recipe") return recipeForm();
  if (state.modal.type === "plan") return planForm(state.modal.plan);
  if (state.modal.type === "detach") return workflowForm("detach","Remove BOM assignment?",
    "<p>"+escapeHtml(state.modal.order.ref || state.modal.order.id)+" will complete without automatic deduction.</p>","Remove assignment");
  if (state.modal.type === "create") {
    return `<div class="phase5a-overlay" data-material-close-overlay>
      <form class="phase5a-modal" data-material-form="create" role="dialog" aria-modal="true" aria-label="Add material">
        <header><h3>Add material</h3><button type="button" data-material-close>×</button></header>
        <label>Material name<input name="name" required maxlength="120" placeholder="DTF powder" /></label>
        <label>Purchase unit<select name="unit" required>
          <option value="kg">Kilograms (kg)</option><option value="m">Meters (m)</option>
          <option value="l">Liters (L)</option><option value="pcs">Pieces (pcs)</option><option value="roll">Roll (film)</option>
        </select></label>
        <label data-roll hidden>Meters per roll<input name="meters" type="number" min="0.001" step="0.001" disabled></label>
        <footer><button type="button" class="note-button" data-material-close>Cancel</button>
          <button class="primary-button" type="submit">Save material</button></footer>
      </form></div>`;
  }
  if (state.modal.type === "history") {
    return `
      <div class="phase5a-overlay" data-material-close-overlay>
        <section class="phase5a-modal" role="dialog" aria-modal="true" aria-label="Purchase history">
          <header><div><h3>Purchase History</h3><p>${escapeHtml(item?.name || "Material")}</p></div><button type="button" data-material-close>×</button></header>
          ${state.historyLoading ? `<div class="phase5a-empty">Loading purchase history…</div>` : state.historyRows.length ? `
            <div class="phase5a-history-wrap"><table class="phase5a-table">
              <thead><tr><th>Date</th><th>Purchased</th><th>Unit cost</th><th>Total</th><th>Base cost</th><th>Supplier</th><th>Reference</th></tr></thead>
              <tbody>${state.historyRows.map((row) => `<tr>
                <td>${formatDate(row.received_at)}</td>
                <td>${formatNumber(row.purchase_quantity)} ${escapeHtml(row.purchase_unit)}</td>
                <td>${formatMoney(row.purchase_unit_cost)}</td>
                <td>${formatMoney(row.total_cost)}</td>
                <td>${formatMoney(row.base_unit_cost)} / ${escapeHtml(row.base_unit)}</td>
                <td>${escapeHtml(row.supplier_id ? state.library.suppliers.find(s => s.id === row.supplier_id)?.name || "Unavailable" : "—")}</td>
                <td>${escapeHtml(row.reference || "—")}</td>
              </tr>`).join("")}</tbody>
            </table></div>` : `<div class="phase5a-empty"><strong>No purchase history yet</strong><span>Receipts will appear here and cannot be edited or deleted.</span></div>`}
          ${correctionLog(state.modal.corrections)}
          ${state.historyLoading ? "" : changeLog(state.modal.log || [])}
          ${state.error ? escapeHtml(state.error) : ""}
        </section>
      </div>`;
  }
  if (!item) return "";
  if (state.modal.type === "units") {
    return `
      <div class="phase5a-overlay" data-material-close-overlay>
        <form class="phase5a-modal" data-material-form="units" role="dialog" aria-modal="true">
          <header><div><h3>Material Units</h3><p>${escapeHtml(item.name)}</p></div><button type="button" data-material-close>×</button></header>
          <label>Base unit
            <select name="baseUnit" required ${item.baseUnitLocked ? "disabled" : ""}>
              ${["pcs","g","ml","mm"].map((unit) => `<option value="${unit}" ${item.baseUnit === unit ? "selected" : ""}>${unit}</option>`).join("")}
            </select>
            ${item.baseUnitLocked ? `<input type="hidden" name="baseUnit" value="${escapeHtml(item.baseUnit)}" />` : ""}
          </label>
          <label>Purchase unit
            <input name="purchaseUnit" required maxlength="24" placeholder="e.g. kg, meter, roll" value="${escapeHtml(item.purchaseUnit)}" />
          </label>
          <label>How many base units in one purchase unit?
            <input name="unitsPerPurchaseUnit" type="number" min="1" step="1" required value="${escapeHtml(item.unitsPerPurchaseUnit ?? "")}" placeholder="e.g. 1000" />
          </label>
          <p class="phase5a-hint">Example: 1 kg = 1,000 g. Base unit locks after the first receipt or stock movement; purchase unit and conversion can still change for future receipts.</p>
          ${state.error ? `<div class="phase5a-notice error">${escapeHtml(state.error)}</div>` : ""}
          <footer><button type="button" class="note-button" data-material-close>Cancel</button><button type="submit" class="primary-button" ${state.saving ? "disabled" : ""}>${state.saving ? "Saving…" : "Save units"}</button></footer>
        </form>
      </div>`;
  }
  return `
    <div class="phase5a-overlay" data-material-close-overlay>
      <form class="phase5a-modal" data-material-form="receive" role="dialog" aria-modal="true">
        <header><div><h3>${state.modal.line ? "Review purchase" : "Receive Material"}</h3><p>${escapeHtml(item.name)} · Cost is recorded in purchase history.</p></div><button type="button" data-material-close>×</button></header>
        <label>Inventory location
          <select name="locationId" required>
            ${locations.map((location) => `<option value="${location.id}">${escapeHtml(location.name || location.location_code || "Location")}</option>`).join("")}
          </select>
        </label>
        <label>Purchase quantity (${escapeHtml(item.purchaseUnit === "l" ? "L" : item.purchaseUnit)})
          <input name="purchaseQuantity" type="number" min="0.000001" step="0.000001" required placeholder="e.g. 5" />
        </label>
        <label>Total purchase cost (₱)
          <input name="totalPurchaseCost" type="number" min="0" step="0.000001" required placeholder="e.g. 1850" />
        </label>
        <output class="phase5a-notice success" data-receipt-preview aria-live="polite">Enter quantity and total cost to see the cost per unit.</output>
        <label>Supplier <span>Optional</span>
          <select name="supplierId">
            <option value="">No supplier selected</option>
            ${state.library.suppliers.map(s => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`).join("")}
          </select>
        </label>
        <label>Reference <span>Optional</span><input name="reference" maxlength="120" placeholder="Invoice / delivery reference" /></label>
        <label>Note <span>Optional</span><textarea name="note" rows="2" maxlength="500" placeholder="Short receiving note"></textarea></label>
        <p class="phase5a-hint">Receiving updates stock and weighted-average cost. Previous purchase records stay unchanged.</p>
        ${state.error ? `<div class="phase5a-notice error">${escapeHtml(state.error)}</div>` : ""}
        <footer><button type="button" class="note-button" data-material-close>${state.modal.line ? "Back to edit" : "Cancel"}</button><button type="submit" class="primary-button" ${state.saving ? "disabled" : ""}>${state.saving ? "Receiving…" : "Confirm receipt"}</button></footer>
      </form>
    </div>`;
}

function handleClick(event) {
  if (state.saving) return;
  const cell=event.target.closest("[data-mc-open]");
  if (cell && !state.modal && !state.edit) {
    const item=itemFor(cell.dataset.id);
    startCorrection(item,item.edit.location,cell.dataset.mcOpen);
    return;
  }
  if (state.edit) {
    const panel=document.querySelector("#phase5a-materials-panel");
    if (event.target.closest("[data-mc-cancel]")) {
      state.edit=null;
      renderPanel(panel);
    } else if (event.target.closest("[data-mc-save]")) {
      reviewCorrection(panel);
    } else if (event.target.closest("[data-mc-back]")) {
      panel.querySelector(".mc-dialog").close();
    } else if (event.target.closest("[data-mc-confirm]")) {
      if(panel.querySelector(".mc-dialog").open) saveCorrection(panel);
    } else if (event.target.closest("#phase5a-materials-panel button")) {
      event.preventDefault();
      panel.querySelector("[data-mc-notice]").textContent="Save or cancel this correction first.";
    }
    return;
  }
  const add=event.target.closest("[data-add-line]");
  const remove=event.target.closest("[data-remove-line]");
  if (add || remove) {
    if (state.modal) return;
    if (add) state.lines.push({key:crypto.randomUUID(),variant:"",qty:"",price:"",total:"",mode:"price"});
    if (remove) state.lines=state.lines.filter(l=>l.key!==remove.dataset.removeLine);
    state.message=state.error="";
    renderPanel(document.querySelector("#phase5a-materials-panel"));
    if (add) document.querySelector(".purchase-line:last-of-type select")?.focus();
    return;
  }
  const tab = event.target.closest("[data-phase5a-materials-tab]");
  if (tab) {
    event.preventDefault();
    event.stopImmediatePropagation();
    state.active = true;
    state.message = "";
    state.error = "";
    const page = document.querySelector(".inventory-page");
    if (page) {
      const tabs = page.querySelector(".inventory-tabs");
      const panel = page.querySelector("#phase5a-materials-panel");
      if (tabs && panel) {
        tabs.querySelectorAll("button").forEach((button) => button.classList.toggle("active", button === tab));
        panel.hidden = false;
        for (const child of page.children) {
          if (child !== page.querySelector(".inventory-heading") && child !== tabs && child !== panel) child.hidden = true;
        }
        renderPanel(panel);
      }
    }
    if (!state.loaded && !state.loading) loadLibrary();
    return;
  }
  if (event.target.closest(".inventory-tabs [data-inventory-tab]")) {
    state.active = false;
    state.modal = null;
    return;
  }
  const close = event.target.closest("[data-material-close]");
  if (close) {
    state.modal = null;
    state.error = "";
    const panel = document.querySelector("#phase5a-materials-panel");
    if (panel) renderPanel(panel);
    return;
  }
  if (event.target.matches("[data-material-close-overlay]")) {
    state.modal = null;
    state.error = "";
    const panel = document.querySelector("#phase5a-materials-panel");
    if (panel) renderPanel(panel);
    return;
  }
  const refresh = event.target.closest("[data-phase5a-refresh]");
  if (refresh) {
    state.loaded = false;
    state.message = "";
    loadLibrary();
    return;
  }
  const detach=event.target.closest("[data-detach]");
  if (detach) {
    const order=state.modal.plan.orders.find(o=>o.id===detach.dataset.detach);
    state.modal={type:"detach",order};
    renderPanel(document.querySelector("#phase5a-materials-panel"));
    return;
  }
  const action = event.target.closest("[data-material-action]");
  if (action) {
    const variantId = action.dataset.variantId;
    state.error = "";
    state.message = "";
    if (action.dataset.materialAction==="plan") return openPlan();
    if (["create", "units","move","recipe"].includes(action.dataset.materialAction)) {
      state.modal = { type: action.dataset.materialAction, variantId, key:crypto.randomUUID() };
      renderPanel(document.querySelector("#phase5a-materials-panel"));
    } else if (action.dataset.materialAction === "receive") {
      state.modal = { type: "receive", variantId, key: crypto.randomUUID() };
      renderPanel(document.querySelector("#phase5a-materials-panel"));
    } else if (action.dataset.materialAction === "history") {
      const modal = state.modal = { type: "history", variantId };
      state.historyRows = [];
      state.historyLoading = true;
      renderPanel(document.querySelector("#phase5a-materials-panel"));
      Promise.all([getMaterialPurchaseCostHistory(variantId, state.session),materialWorkflow({kind:"log",variant:variantId},state.session),materialCorrectionHistory(variantId,state.session)])
        .then(([rows,log,corrections]) => { modal.corrections=corrections; modal.log=log; if (state.modal === modal) state.historyRows = rows ?? []; })
        .catch((error) => { state.error = error?.message || "Unable to load purchase history."; })
        .finally(() => {
          if (state.modal !== modal) return;
          state.historyLoading = false;
          const panel = document.querySelector("#phase5a-materials-panel");
          if (panel) renderPanel(panel);
        });
    }
  }
}

function updateReceiptPreview(event) {
  const form = event.target.closest('[data-material-form="receive"]');
  if (!form) return;
  const item = state.library.materials.find(row => row.variantId === state.modal.variantId);
  const output = form.querySelector("[data-receipt-preview]");
  const quantity = form.elements.purchaseQuantity.value;
  const total = form.elements.totalPurchaseCost.value;
  output.classList.remove("error");
  if (!quantity || !total) {
    output.textContent = "Enter quantity and total cost to see the cost per unit.";
    return;
  }
  try {
    const { baseQuantity, unitCost, baseCost } = previewMaterialReceipt(quantity, total, item.unitsPerPurchaseUnit);
    const unit = item.purchaseUnit === "l" ? "L" : item.purchaseUnit;
    const lines = [formatMoney(unitCost) + "/" + unit];
    if (item.purchaseUnit !== item.baseUnit) lines.push(formatMoney(baseCost) + "/" + item.baseUnit);
    const quote=quotePurchaseLine(item,quantity,total,"total");
    if (item.purchaseUnit==="roll" && quote.unit==="m") lines.push(formatMoney(quote.price)+"/m");
    lines.push("Projected average "+formatMoney(quote.average)+"/"+quote.unit);
    lines.push("Stock to receive " + formatNumber(baseQuantity) + " " + item.baseUnit);
    output.textContent = lines.join("  ·  ");
  } catch (error) {
    output.classList.add("error");
    output.textContent = error.message;
  }
}

async function handleSubmit(event) {
  const form = event.target.closest("[data-material-form]");
  if (!form) return;
  event.preventDefault();
  if (state.saving) return;
  state.saving = true;
  state.error = "";
  const panel = document.querySelector("#phase5a-materials-panel");
  const data = new FormData(form);
  const type = form.dataset.materialForm;
  try {
    form.querySelector('[type="submit"]').disabled = true;
    if (["move","recipe","plan","detach"].includes(type)) {
      let d;
      if(type==="move") d=movementInput(form);
      if(type==="recipe") d={kind:"recipe",...Object.fromEntries(data),lines:recipeLines(form)};
      if(type==="plan") d={kind:"assign",...Object.fromEntries(data)};
      if(type==="detach") d={kind:"detach",order:state.modal.order.id,recipe:state.modal.order.recipe};
      await materialWorkflow(d,state.session);
      state.message=({move:"Stock updated.",recipe:"BOM saved. Open Production BOM to assign an order.",plan:"BOM assigned. Stock will be deducted at completion.",detach:"Assignment removed."})[type];
    } else if (type === "create") {
      if(data.get("unit")==="roll") await materialWorkflow({kind:"roll",name:data.get("name"),meters:data.get("meters")},state.session);
      else await createRawMaterial(Object.fromEntries(data), state.session);
      state.message = "Material ready to receive.";
    } else if (type === "units") {
      await saveMaterialUnitConfig({
        variantId: state.modal.variantId,
        baseUnit: data.get("baseUnit"),
        purchaseUnit: data.get("purchaseUnit"),
        unitsPerPurchaseUnit: Number(data.get("unitsPerPurchaseUnit")),
      }, state.session);
      state.message = "Material units saved.";
    } else {
      const receiptKey=state.modal.key;
      const result = await receiveMaterialStock({
        variantId: state.modal.variantId,
        locationId: data.get("locationId"),
        purchaseQuantity: data.get("purchaseQuantity"),
        totalPurchaseCost: data.get("totalPurchaseCost"),
        supplierId: data.get("supplierId"),
        reference: data.get("reference"),
        note: data.get("note"),
        idempotencyKey: `material-receipt-${state.modal.key}`,
      }, state.session);
      state.lines=state.lines.filter(line=>line.key!==receiptKey);
      const payload = Array.isArray(result) ? result[0] : result;
      state.message = payload?.idempotent_replay ? "This receipt was already recorded. No duplicate stock was added." : "Material received. Weighted-average cost updated.";
    }
    state.modal = null;
    state.loaded = false;
    await loadLibrary();
  } catch (error) {
    form.querySelector('[type="submit"]').disabled = false;
    form.querySelector('[role="alert"]')?.remove();
    const alert = document.createElement("div");
    alert.className = "phase5a-notice error";
    alert.setAttribute("role", "alert");
    alert.textContent = materialError(error);
    form.append(alert);
  } finally {
    state.saving = false;
    const currentPanel = document.querySelector("#phase5a-materials-panel");
    if (!state.modal && currentPanel && state.active) renderPanel(currentPanel);
  }
}

function formatMoney(value) {
  return new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 8 }).format(Number(value || 0));
}
function formatNumber(value) {
  return new Intl.NumberFormat("en-PH", { maximumFractionDigits: 6 }).format(Number(value || 0));
}
function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" });
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

// The plan is attached to a confirmed order. The database posts it at completion.
function workflowForm(type, title, body, button) {
  return `<div class="phase5a-overlay" data-material-close-overlay>
    <form class="phase5a-modal mat-work" data-material-form="${type}" role="dialog" aria-modal="true">
      <header><h3>${title}</h3><button type="button" data-material-close aria-label="Close">×</button></header>
      ${body}
      ${button ? `<footer><button type="button" class="note-button" data-material-close>Cancel</button>
       <button type="submit" class="primary-button">${button}</button></footer>` : ""}
    </form></div>`;
}

function choice(value, text) {
  return `<option value="${escapeHtml(value)}">${escapeHtml(text)}</option>`;
}
function locationPicker() {
  return `<label>Location<select required name="location">${state.library.locations.map(l=>choice(l.id,l.name)).join("")}</select></label>`;
}
function itemFor(id) { return state.library.materials.find(i => i.variantId === id); }
function showStock(item, location) { return Number(item.stockByLocation[location] || 0); }
function displayQty(i, n) {
  const base = formatNumber(n)+" "+i.baseUnit;
  return i.unitsPerPurchaseUnit > 1 ? formatNumber(n/i.unitsPerPurchaseUnit)+" "+(i.purchaseUnit==="roll" && n!==i.unitsPerPurchaseUnit?"rolls":i.purchaseUnit)+" ("+base+")" : base;
}
function entryUnits(i) {
  const units = new Map([[i.purchaseUnit,Number(i.unitsPerPurchaseUnit)]]);
  if (i.baseUnit==="mm") units.set("m",1000);
  units.set(i.baseUnit,1);
  return Array.from(units, ([name,factor])=>choice(factor,name)).join("");
}
function movementForm(i) {
  return workflowForm("move","Stock · "+escapeHtml(i.name),`
    ${locationPicker()}
    <p class="phase5a-hint" data-stock-now></p>
    <label>Action<select name="kind" required>
      <option value="">Choose an action</option>
      <option value="opening">Opening balance</option>
      <option value="consume">Consume manually</option>
      <option value="count">Adjust to physical count</option>
    </select></label>
    <p class="phase5a-hint" data-instruction></p>
    <div class="mat-pair"><label><span data-qty-label>Quantity</span><input type="number" name="quantity" step="0.000001" min="0" required></label>
    <label>Unit<select name="factor">${entryUnits(i)}</select></label></div>
    <label hidden data-opening>Total value of remaining stock (₱)<input type="number" name="value" min="0" step="0.000001" disabled></label>
    <label>Reason or reference<input name="reason" maxlength="180" required></label>
    <output aria-live="polite" data-preview></output>`,"Save movement");
}
function recipeForm() {
  const rows = state.library.materials.filter(i=>i.active && i.purchasable && i.baseUnit && i.readinessStatus==="READY_FOR_USE");
  return workflowForm("recipe","New bill of materials",`
    <label>Recipe name<input name="name" required maxlength="100" placeholder="DTF print"></label>
    <label>One unit of output<input name="output" required maxlength="24" placeholder="meter, shirt or batch"></label>
    <p class="phase5a-hint">Enter the amount used per output unit. Leave unused materials blank. Save a new version when the formula changes.</p>
    ${rows.map(i=>`<label>${escapeHtml(i.name)} (${escapeHtml(i.baseUnit)})<input type="number" min="0.000001" step="0.000001" data-line="${i.variantId}"></label>`).join("")}
    <output data-preview></output>`,rows.length?"Save BOM":"");
}
function planForm(plan) {
  if (!plan) return workflowForm("plan","Production BOM",escapeHtml(state.error || "Loading orders…"));
  const {orders,recipes,posted}=plan;
  const free=orders.filter(o=>!o.recipe);
  const assigned=orders.filter(o=>o.recipe);
  const recipeName=o=>recipes.find(r=>r.id===o.recipe);
  const name=o=>o.ref || o.id;
  return workflowForm("plan","Production BOM",`
    <button type="button" class="note-button" data-material-action="recipe">New BOM</button>
    ${recipes.length ? `<label>Recipe<select name="recipe" required>${recipes.map(r=>choice(r.id,r.name+" / "+r.output_unit)).join("")}</select></label>
      <label>Production order<select required name="order"><option value="">Select order</option>
      ${free.map(o=>choice(o.id,name(o)+" · "+(o.qty||"—")+" · "+(o.stage||"queued"))).join("")}</select></label>
      ${locationPicker()}
      <label><span data-output-label>Output quantity</span><input name="quantity" required type="number" step="0.000001" min="0.000001"></label>
      <output data-preview></output>
      <p class="phase5a-hint">Stock is deducted once at Completed. Assignment does not reserve stock. Skip manual consumption for this job.</p>` : "Create a recipe to assign materials to a production order."}
    ${!free.length ? "<p>No unassigned production orders.</p>" : ""}
    ${assigned.length ? "<strong>Pending deductions</strong>" : ""}
    ${assigned.map(o=>`<div>${escapeHtml(name(o))} · ${escapeHtml(recipeName(o)?.name)} × ${formatNumber(o.amount)}
      <button type="button" class="note-button" data-detach="${o.id}">Review assignment</button></div>`).join("")}
    ${posted.length ? "<strong>Completed · material cost</strong>" : ""}
    ${posted.map(o=>`<div>${escapeHtml(o.order_reference)} · ${escapeHtml(o.name)} × ${formatNumber(o.output_quantity)} · ${formatMoney(o.material_cost)}</div>`).join("")}
    `,free.length && recipes.length?"Assign BOM":"");
}
function changeLog(rows) {
  return `<h3>Stock movements</h3>${rows.length ? rows.map(x=>`<div class="mat-log">
    <strong>${escapeHtml(({opening:"Opening",consume:"Consumed",count:"Adjusted",bom:"Production"})[x.kind])} · ${formatNumber(x.delta)} ${escapeHtml(x.unit)} · ${formatMoney(x.value)}</strong>
    <small>${formatDate(x.date)} · ${escapeHtml(x.location)} · Balance ${formatNumber(x.after)} ${escapeHtml(x.unit)}</small>
    <small>${escapeHtml(x.reason)}</small></div>`).join("") : "No opening, consumption or adjustments yet."}`;
}

function movementInput(form) {
  const i=itemFor(state.modal.variantId);
  const {location,kind,quantity,factor,reason,value}=Object.fromEntries(new FormData(form));
  const expected=showStock(i,location);
  const qty=kind==="count" && quantity!=="" && Number(quantity)===0 ? 0 : convertPurchaseQuantityToBase(quantity,factor);
  return {variant:i.variantId, unit:i.baseUnit, location, expected, kind, quantity:qty,
    reason:reason.trim(), key:state.modal.key, value:kind==="opening"?value:null};
}
function recipeLines(form) {
  return [...form.querySelectorAll("[data-line]")].filter(el=>el.value).map(el=>({
    variant:el.dataset.line, unit:itemFor(el.dataset.line).baseUnit, quantity:el.value
  }));
}
function updateWorkflow(form) {
  if (!form || !state.modal) return;
  const f=form.elements;
  const type=form.dataset.materialForm;
  if (type==="create") {
    const roll=f.unit.value==="roll";
    f.meters.disabled=!roll;
    f.meters.required=roll;
    form.querySelector("[data-roll]").hidden=!roll;
    return;
  }
  const out=form.querySelector("[data-preview]");
  if (!out) return;
  out.textContent="";
  if (type==="move") {
    const i=itemFor(state.modal.variantId);
    const current=showStock(i,f.location.value);
    const kind=f.kind.value;
    form.querySelector("[data-stock-now]").textContent="On hand · "+displayQty(i,current);
    f.kind.querySelector('[value="opening"]').disabled=current>0;
    form.querySelector("[data-opening]").hidden=kind!=="opening";
    f.value.disabled=kind!=="opening";
    f.value.required=kind==="opening";
    form.querySelector("[data-qty-label]").textContent=({opening:"Remaining quantity",consume:"Amount used",count:"Actual count"})[kind]||"Quantity";
    form.querySelector("[data-instruction]").textContent=({
      opening:"Enter only unused stock and its remaining value. Available before the first movement at this location.",
      consume:"For usage outside a BOM. Do not enter materials already assigned to production.",
      count:"Enter the actual remaining quantity. The difference uses the current average cost."
    })[kind]||"";
    if (!f.quantity.value || !kind) return;
    try {
      const d=movementInput(form);
      const next=kind==="consume"?current-d.quantity:d.quantity;
      out.textContent=next<0?"Insufficient stock":"After saving · "+displayQty(i,next);
    } catch(e) {out.textContent=e.message;}
    return;
  }
  const assign=type==="plan";
  const recipe=assign && state.modal.plan.recipes.find(r=>r.id===f.recipe.value);
  if (assign) form.querySelector("[data-output-label]").textContent="Output quantity ("+recipe.output_unit+")";
  const n=assign?Number(f.quantity.value||1):1;
  let cost=0, known=true;
  const lines=(assign?recipe.lines:recipeLines(form)).map(line=>{
    const i=itemFor(line.variant);
    const q=Number(line.quantity)*n;
    if (!i || i.baseUnit!==line.unit) {known=false; return "Material or unit unavailable";}
    if (i.averageCostPerBaseUnit==null) known=false;
    else cost+=q*i.averageCostPerBaseUnit;
    return i.name+" · "+formatNumber(q)+" "+line.unit+(assign && q>showStock(i,f.location.value)?" · short stock":"");
  });
  if (lines.length) out.textContent=lines.join("\n")+"\n"+(known?"Estimated material cost "+formatMoney(cost):"Estimate pending stock valuation");
}
function openPlan() {
  const modal=state.modal={type:"plan"};
  const panel=document.querySelector("#phase5a-materials-panel");
  renderPanel(panel);
  materialWorkflow({kind:"list"},state.session).then(plan=>{modal.plan=plan;})
    .catch(e=>{if(state.modal===modal) state.error=e.message;})
    .finally(()=>{if(state.modal===modal) renderPanel(panel);});
}

function materialError(error) {
  const fallback = error?.message || "Unable to save material changes.";
  try {
    const detail = JSON.parse(fallback.slice(fallback.indexOf("{")));
    if (detail.code === "23505") return "Already saved. Refresh before trying again.";
    if (detail.code === "P0001" || detail.code === "22023") return detail.message;
  } catch { /* Plain validation message */ }
  return fallback;
}

function canPurchase(i) {
  return i && i.active && i.purchasable && i.readinessStatus === "READY_FOR_USE" &&
    i.unitsPerPurchaseUnit && i.costStatus !== "NEEDS_RECONCILIATION";
}

function averageLabel(i) {
  if (i.averageCostPerBaseUnit == null || !i.onHandBase) return "—";
  const { unit, factor } = purchaseBasis(i);
  const display = formatMoney(i.inventoryValue * factor / i.onHandBase) + " / " + escapeHtml(unit);
  return factor === 1 ? display : display + `<small>${formatMoney(i.averageCostPerBaseUnit)} / ${escapeHtml(i.baseUnit)}</small>`;
}

function purchaseLines(materials) {
  const options = materials.filter(canPurchase);
  return `<section class="purchase-lines" aria-label="New purchases">
    ${state.lines.length ? '<h3>New purchases</h3><p>Review and confirm each line separately. The projected average includes only that line and saved stock.</p>' : ""}
    ${state.lines.map(line=>{
      const item=options.find(i=>i.variantId===line.variant);
      const qtyUnit=item?.purchaseUnit === "l" ? "L" : item?.purchaseUnit;
      const unit=item ? purchaseBasis(item).unit : "unit";
      return `<form class="purchase-line" data-purchase-line="${line.key}">
        <label>Material<select name="variant" required>
          <option value="">Select material</option>
          ${options.map(i=>`<option value="${escapeHtml(i.variantId)}" ${i===item?"selected":""}>${escapeHtml(i.name)} · ${escapeHtml(i.code)}</option>`).join("")}
        </select></label>
        <label>Qty ${qtyUnit?"("+escapeHtml(qtyUnit)+")":""}<input aria-label="Purchase quantity" type="number" name="qty" min="0.000001" step="0.000001" required value="${escapeHtml(line.qty)}"></label>
        <label>₱ / ${escapeHtml(unit)}<input aria-label="Purchase price per ${escapeHtml(unit)}" name="price" type="number" min="0" step="0.000001" value="${escapeHtml(line.price)}"></label>
        <label>Total (₱)<input name="total" type="number" min="0" step="0.000001" value="${escapeHtml(line.total)}"></label>
        <label>Projected avg.<output aria-live="polite">—</output></label>
        <div><button class="note-button" type="submit">Review</button>
        <button type="button" aria-label="Remove draft line" data-remove-line="${line.key}">×</button></div>
        <small role="alert"></small>
      </form>`;
    }).join("")}
    <button type="button" data-add-line>+ Add material</button>
    <span>New purchase line</span>
  </section>`;
}

function refreshLine(form, line) {
  const item=itemFor(line.variant);
  const f=form.elements;
  const output=form.querySelector("output");
  const error=form.querySelector("small");
  const button=form.querySelector("[type=submit]");
  button.disabled=true;
  output.textContent="—";
  error.textContent="";
  const other=line.mode==="price"?"total":"price";
  line[other]=f[other].value="";
  if (!canPurchase(item) || !line.qty || !line[line.mode]) return;
  if (line.conversion && line.conversion !== JSON.stringify([item.purchaseUnit,item.unitsPerPurchaseUnit,item.baseUnit])) {
    error.textContent="Unit setup changed. Reselect the material before reviewing.";
    return;
  }
  try {
    const quote=quotePurchaseLine(item,line.qty,line[line.mode],line.mode);
    line[other]=f[other].value=quote[other];
    output.textContent=formatMoney(quote.average)+"/"+quote.unit;
    button.disabled=false;
  } catch (e) { error.textContent=e.message; }
}

function handleLineInput(event) {
  const form=event.target.closest("[data-purchase-line]");
  if (!form || state.saving) return;
  const line=state.lines.find(l=>l.key===form.dataset.purchaseLine);
  const {name,value}=event.target;
  if (name==="variant") {
    if (event.type!=="change") return;
    const item=itemFor(value);
    Object.assign(line,{variant:value,qty:"",price:"",total:"",mode:"price",
      conversion:item && JSON.stringify([item.purchaseUnit,item.unitsPerPurchaseUnit,item.baseUnit])});
    renderPanel(document.querySelector("#phase5a-materials-panel"));
    document.querySelector(`[data-purchase-line="${line.key}"] [name=qty]`)?.focus();
    return;
  }
  if (!["price","qty","total"].includes(name)) return;
  line[name]=value;
  if (name!=="qty") line.mode=name;
  refreshLine(form,line);
}

function reviewLine(event) {
  const form=event.target.closest("[data-purchase-line]");
  if (!form) return;
  event.preventDefault();
  if (state.saving || state.modal || state.edit) return;
  const line=state.lines.find(l=>l.key===form.dataset.purchaseLine);
  refreshLine(form,line);
  if (form.querySelector("[type=submit]").disabled) return;
  state.modal={type:"receive",variantId:line.variant,key:line.key,line};
  renderPanel(document.querySelector("#phase5a-materials-panel"));
}

function inPlace(original,editor) {
  return editor ? `<span class="mc-original" inert aria-hidden="true">${original}</span><span class="mc-overlay">${editor}</span>` : original;
}

function editableCells(item) {
  const a=item.edit;
  const qty=escapeHtml(displayQty(item,item.onHandBase));
  const price=a?.price == null ? "—" : formatMoney(a.price)+" / "+escapeHtml(a.unit);
  if (!a?.qty || !canPurchase(item)) return `<td>${qty}</td><td>${price}</td>`;
  const button=(field,label)=>`<button class="mc-cell" type="button" data-mc-open="${field}" data-id="${item.variantId}"
    title="Edit ${field}" ${state.edit?"disabled":""}>${label}</button>`;
  const editing=state.edit?.variant===item.variantId;
  const date=a.date?`<small>${formatDate(a.date)}</small>`:"";
  const cost=a.price!=null && a.retained ? button("price",price) : price;
  return `<td>${inPlace(button("qty",qty),editing?correctionField(item,"qty"):"")}</td>
    <td>${inPlace(cost+date,editing && a.price!=null && a.retained ? correctionField(item,"price")+date : "")}</td>`;
}

// Both modes use the same table cells. Only the editor is out of flow.
function correctionField(item,key) {
  const a=item.edit, e=state.edit;
  const qty=key==="qty";
  const locked=!qty && (!a.retained || a.location!==e.location);
  const unit=escapeHtml(a.unit);
  const secondary=qty ? (a.factor===1 ? "" : `<span data-mc-base></span>`) : "";
  const width=Math.max(2,String(e[key]).length+1);
  return `<label class="mc-inline">
    ${qty?"":"₱"}<input type="text" inputmode="decimal" autocomplete="off" data-mc="${key}"
      aria-label="${qty?"Actual count":"Latest purchase price"} in ${unit}"
      style="width:${width}ch" value="${escapeHtml(e[key])}" ${locked?"readonly":""}>
    ${qty?"":"/ "}${unit} ${secondary}</label>`;
}

function correctionControls(item) {
  const locations=state.library.locations.filter(l=>Object.hasOwn(item.edit.balances,l.id));
  return `<div class="mc-controls">
    ${locations.length>1?`<select data-mc="location" aria-label="Count location">
      ${locations.map(l=>`<option value="${l.id}" ${state.edit.location===l.id?"selected":""}>${escapeHtml(l.name)}</option>`).join("")}
    </select>`:""}
    <button type="button" data-mc-cancel>Cancel</button>
    <button type="button" data-mc-save disabled>Save</button>
  </div>`;
}

function correctionDialog() {
  const e=state.edit;
  const item=itemFor(e.variant);
  const loc=state.library.locations.find(l=>l.id===e.location);
  return `<dialog class="phase5a-modal mc-dialog" aria-labelledby="mc-title">
    <h3 id="mc-title">Confirm correction</h3>
    <p>${escapeHtml(item.name)} · ${escapeHtml(loc?.name)}</p>
    <div data-mc-summary></div>
    <label>Reason<input data-mc="reason" value="${escapeHtml(e.reason)}" required maxlength="240" placeholder="Reason for this correction" autofocus></label>
    <div role="alert" data-mc-error></div>
    <footer><button type="button" class="note-button" data-mc-back>Back</button>
    <button type="button" class="primary-button" data-mc-confirm disabled>Confirm</button></footer>
  </dialog>`;
}

function reviewCorrection(panel) {
  const dialog=panel.querySelector(".mc-dialog");
  const e=state.edit, a=itemFor(e.variant).edit;
  const p=previewCorrection(a,e);
  if (!p.changed) return;
  const lines=[];
  if (p.quantity!==a.balances[e.location]) lines.push("On hand · "+formatNumber(a.balances[e.location]/a.factor)+" → "+formatNumber(p.quantity/a.factor)+" "+a.unit);
  if (p.price!==a.price) lines.push("Purchase price · "+formatMoney(a.price)+" → "+formatMoney(p.price)+" / "+a.unit);
  lines.push("Stock value · "+formatMoney(a.value)+" → "+formatMoney(p.value));
  dialog.querySelector("[data-mc-summary]").textContent=lines.join("\n");
  dialog.oncancel=event=>{if(state.saving) event.preventDefault();};
  dialog.showModal();
}

function refreshCorrection(panel) {
  const e=state.edit, item=itemFor(e.variant), a=item.edit;
  const save=panel.querySelector("[data-mc-save]");
  const confirm=panel.querySelector("[data-mc-confirm]");
  const avg=panel.querySelector("[data-mc-average]");
  const value=panel.querySelector("[data-mc-value]");
  const base=panel.querySelector("[data-mc-base]");
  const sub=panel.querySelector("[data-mc-sub]");
  const notice=panel.querySelector("[data-mc-notice]");
  const error=panel.querySelector("[data-mc-error]");
  save.disabled=confirm.disabled=true;
  error.textContent=notice.textContent="";
  avg.textContent=value.textContent="—";
  if(base) base.textContent="";
  if(sub) sub.textContent="";
  try {
    const p=previewCorrection(a,e);
    if(base) base.textContent="("+formatNumber(p.quantity)+" "+item.baseUnit+")";
    if (p.average!=null) {
      avg.textContent=formatMoney(p.average)+" / "+a.unit;
      if(sub) sub.textContent=formatMoney(p.value/p.after)+" / "+item.baseUnit;
    }
    value.textContent=formatMoney(p.value);
    save.disabled=!p.changed || state.saving;
    confirm.disabled=save.disabled || !e.reason.trim();
  } catch(err) { notice.textContent=err.message; }
}

function startCorrection(item,location,focus) {
  const a=item.edit;
  state.edit={variant:item.variantId,location,key:crypto.randomUUID(),reason:"",
    qty:String(a.balances[location]/a.factor),price:String(a.price??"")};
  const panel=document.querySelector("#phase5a-materials-panel");
  renderPanel(panel);
  const input=panel.querySelector('[data-mc="'+focus+'"]');
  input?.focus({preventScroll:true});
  input?.select();
}

function onCorrectionInput(event) {
  const key=event.target.dataset?.mc;
  if (!key || !state.edit || state.saving) return;
  if (key==="location") {
    if(event.type==="change") startCorrection(itemFor(state.edit.variant),event.target.value,"qty");
    return;
  }
  if (!["qty","price","reason"].includes(key)) return;
  state.edit[key]=event.target.value;
  if(key!=="reason" && event.target.style) event.target.style.width=Math.max(2,event.target.value.length+1)+"ch";
  refreshCorrection(document.querySelector("#phase5a-materials-panel"));
}

async function saveCorrection(panel) {
  if (state.saving || !state.edit) return;
  const e=state.edit;
  const a=itemFor(e.variant).edit;
  const error=panel.querySelector("[data-mc-error]");
  try {
    const {quantity,price,changed}=previewCorrection(a,e);
    if (!changed || !e.reason.trim()) return;
    state.saving=true;
    panel.querySelectorAll("[data-mc], [data-mc-save], [data-mc-cancel], [data-mc-back], [data-mc-confirm]").forEach(el=>el.disabled=true);
    await correctMaterialRow({variant:e.variant,location:e.location,quantity,price,token:a.token,
      reason:e.reason.trim(),key:e.key},state.session);
    state.edit=null;
    state.message="Correction saved. View History for the original and revised values.";
    await loadLibrary();
  } catch(err) {
    state.saving=false;
    renderPanel(panel);
    reviewCorrection(panel);
    const alert=panel.querySelector("[data-mc-error]") || error;
    alert.textContent=materialError(err);
  } finally { state.saving=false; }
}

function correctionLog(rows) {
  if (!rows?.length) return "";
  const money=n=>n==null?"—":formatMoney(n);
  return `<h3>Corrections</h3>${rows.map(r=>{
    const a=r.before,b=r.after,unit=escapeHtml(a.unit);
    return `<div class="mat-log"><strong>${escapeHtml(r.actor)} · ${escapeHtml(r.location)}</strong>
      <small>${escapeHtml(new Date(r.date).toLocaleString("en-PH",{timeZone:"Asia/Manila"}))} · ${escapeHtml(r.reason)}</small>
      <div>On hand (all locations) · ${formatNumber(a.qty/a.factor)} → ${formatNumber(b.qty/b.factor)} ${unit}</div>
      <div>Purchase price · ${money(a.price)} → ${money(b.price)} / ${unit}</div>
      <div>Average · ${money(a.average)} → ${money(b.average)} / ${unit}</div>
      <div>Stock value · ${money(a.value)} → ${money(b.value)}</div></div>`;
  }).join("")}`;
}
