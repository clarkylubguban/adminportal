import { getCurrentAdminAuthSession } from "./lib/supabaseClient.js";
import { getApprovedAdminUser } from "./services/adminUsers.js";
import {
  createRawMaterial,
  isMaterialEnvironment,
  getMaterialLibrary,
  getMaterialPurchaseCostHistory,
  receiveMaterialStock,
  previewMaterialReceipt,
  saveMaterialUnitConfig,
} from "./services/adminMaterials.js";

const state = {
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
  document.addEventListener("input", updateReceiptPreview, true);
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
      ${canWrite && !state.loading ? `<button class="primary-button" type="button" data-material-action="create">Add material</button>` : ""}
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
              <thead><tr><th>Material</th><th>On hand</th><th>Average cost</th><th>Stock value</th><th>Status</th><th></th></tr></thead>
              <tbody>
                ${materials.map((item) => {
                  const ready = item.active && item.purchasable && item.readinessStatus === "READY_FOR_USE";
                  const configured = Boolean(item.baseUnit && item.purchaseUnit && item.unitsPerPurchaseUnit);
                  const status = !configured ? "SET UNITS" : item.costStatus === "NEEDS_RECONCILIATION" ? "RECONCILE" : !ready ? "NOT READY" : item.costStatus === "NOT_COSTED" ? "READY" : "CURRENT";
                  const statusClass = status === "CURRENT" ? "good" : status === "RECONCILE" ? "warn" : "muted";
                  return `<tr>
                    <td><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.code || item.sku || "No code")}</small></td>
                    <td>${formatNumber(item.onHandBase)} ${escapeHtml(item.baseUnit || "—")}</td>
                    <td>${item.averageCostPerBaseUnit === null ? "—" : formatMoney(item.averageCostPerBaseUnit) + " / " + escapeHtml(item.baseUnit)}</td>
                    <td>${item.inventoryValue === null ? "—" : formatMoney(item.inventoryValue)}</td>
                    <td><span class="phase5a-status ${statusClass}">${status}</span></td>
                    <td class="phase5a-actions">
                      <button type="button" data-material-action="units" data-variant-id="${item.variantId}">Units</button>
                      <button type="button" data-material-action="receive" data-variant-id="${item.variantId}" ${!configured || status === "RECONCILE" || !ready || !locations.length || !canWrite ? "disabled" : ""}>Receive</button>
                      <button type="button" data-material-action="history" data-variant-id="${item.variantId}">History</button>
                    </td>
                  </tr>`;
                }).join("")}
              </tbody>
            </table>
          </div>` : `
            <div class="phase5a-empty">
              <strong>No Material / Supply products yet</strong>
              <span>Choose Add material to start tracking shared supplies.</span>
            </div>`}
        `}
    ${state.modal ? renderModal(materials, locations) : ""}
  `;
}

function renderModal(materials, locations) {
  const item = materials.find((row) => row.variantId === state.modal.variantId);
  if (state.modal.type === "create") {
    return `<div class="phase5a-overlay" data-material-close-overlay>
      <form class="phase5a-modal" data-material-form="create" role="dialog" aria-modal="true" aria-label="Add material">
        <header><h3>Add material</h3><button type="button" data-material-close>×</button></header>
        <label>Material name<input name="name" required maxlength="120" placeholder="DTF powder" /></label>
        <label>Purchase unit<select name="unit" required>
          <option value="kg">Kilograms (kg)</option><option value="m">Meters (m)</option>
          <option value="l">Liters (L)</option><option value="pcs">Pieces (pcs)</option>
        </select></label>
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
        <header><div><h3>Receive Material</h3><p>${escapeHtml(item.name)} · Cost is recorded in purchase history.</p></div><button type="button" data-material-close>×</button></header>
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
        <footer><button type="button" class="note-button" data-material-close>Cancel</button><button type="submit" class="primary-button" ${state.saving ? "disabled" : ""}>${state.saving ? "Receiving…" : "Confirm receipt"}</button></footer>
      </form>
    </div>`;
}

function handleClick(event) {
  if (state.saving) return;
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
  const action = event.target.closest("[data-material-action]");
  if (action) {
    const variantId = action.dataset.variantId;
    state.error = "";
    state.message = "";
    if (["create", "units"].includes(action.dataset.materialAction)) {
      state.modal = { type: action.dataset.materialAction, variantId };
      renderPanel(document.querySelector("#phase5a-materials-panel"));
    } else if (action.dataset.materialAction === "receive") {
      state.modal = { type: "receive", variantId, key: crypto.randomUUID() };
      renderPanel(document.querySelector("#phase5a-materials-panel"));
    } else if (action.dataset.materialAction === "history") {
      const modal = state.modal = { type: "history", variantId };
      state.historyRows = [];
      state.historyLoading = true;
      renderPanel(document.querySelector("#phase5a-materials-panel"));
      getMaterialPurchaseCostHistory(variantId, state.session)
        .then((rows) => { if (state.modal === modal) state.historyRows = rows ?? []; })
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
    if (type === "create") {
      await createRawMaterial(Object.fromEntries(data), state.session);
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
    alert.textContent = error?.message || "Unable to save material changes.";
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
