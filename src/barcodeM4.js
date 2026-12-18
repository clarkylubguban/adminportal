import { getCurrentAdminAuthSession } from "./lib/supabaseClient.js";
import { getApprovedAdminUser } from "./services/adminUsers.js";
import {
  buildLabelBatch,
  isPrintable,
  labelQuantity,
  matchesBarcodeRow,
  canManageBarcodesForRole,
  canPrintBarcodesForRole,
  generateVariantBarcode,
  getBarcodeManagerRows,
  lookupVariantByBarcode,
} from "./services/adminBarcodes.js";
import { createBarcodeScanner } from "./shared/barcodeScanner.js";
import { renderCode128Svg } from "./shared/code128.js";

const LABEL_SIZE = { width: 30, height: 20 };
const PRINTER_ICON = `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"
  fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M6 8V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v5"/>
  <path d="M6 18H4a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-2"/>
  <path d="M18 12h.01"/><rect x="6" y="14" width="12" height="8" rx="1"/>
</svg>`;

const state = {
  session: null,
  user: null,
  rows: [],
  loadState: "idle",
  error: "",
  quantities: new Map(),
  byId: new Map(),
  feedback: "",
  saving: false,
  inventoryFeedback: "",
  loading: null,
  enhancing: false,
  enhanceScheduled: false,
  pendingForce: false,
  search: "",
  filter: "all",
  route: null,
};

const root = document.querySelector("#root");
if (root) {
  const observer = new MutationObserver(() => scheduleEnhance());
  observer.observe(root, { childList: true, subtree: false });
}
window.addEventListener("popstate", () => { closeBarcodeManager(); scheduleEnhance(true); });
window.addEventListener("focus", () => scheduleEnhance(true));
scheduleEnhance(true);

createBarcodeScanner({
  enabled: () => Boolean(document.querySelector(".inventory-page")),
  onScan: (code) => handleInventoryScan(code),
  minLength: 4,
});

function scheduleEnhance(force = false) {
  state.pendingForce = state.pendingForce || force;
  if (state.enhanceScheduled) return;
  state.enhanceScheduled = true;
  const frame = typeof requestAnimationFrame === "function" ? requestAnimationFrame : (callback) => setTimeout(callback, 16);
  frame(async () => {
    const runForce = state.pendingForce;
    state.enhanceScheduled = false;
    state.pendingForce = false;
    syncBarcodeRoute();
    if (state.enhancing) return;
    state.enhancing = true;
    try {
      await enhanceM4(runForce);
    } catch (error) {
      console.warn("M4 barcode enhancement unavailable.", error);
    } finally {
      state.enhancing = false;
    }
  });
}

async function enhanceM4(force = false) {
  const inventoryPage = document.querySelector(".inventory-page");
  if (!inventoryPage) return;
  await ensureData(force && Boolean(document.querySelector(".m4-barcode-modal")));
  if (inventoryPage.isConnected) patchInventory(inventoryPage);
}

async function ensureData(force = false) {
  if (!force && ["success", "missing", "empty"].includes(state.loadState)) return;
  if (state.loading) return state.loading;

  state.loading = (async () => {
    state.loadState = "loading";
    state.error = "";
    const session = await getCurrentAdminAuthSession();
    state.session = session;
    if (!session?.access_token) {
      state.user = null;
      state.rows = [];
      state.loadState = "empty";
      return;
    }
    const [user, result] = await Promise.all([
      getApprovedAdminUser(session),
      getBarcodeManagerRows(session),
    ]);
    if (state.user?.userId !== user?.userId) state.quantities.clear();
    state.user = user;
    state.rows = result.rows ?? [];
    state.loadState = result.status === "missing" ? "missing" : "success";
    state.error = result.error?.message ?? "";
  })();

  try {
    await state.loading;
  } finally {
    state.loading = null;
  }
}

// The shell only renders this page for users with Master Catalog access.
// Keep one dialog across shell rerenders, including while its data loads.
function syncBarcodeRoute() {
  const page = document.querySelector("[data-m4-barcode-page]");
  if (!page) {
    if (state.route) closeBarcodeManager();
    return;
  }
  if (state.route?.error) {
    page.querySelector('[role="status"]').textContent = state.route.error;
    page.querySelector("a").hidden = false;
    return;
  }
  if (state.route) return;
  const route = { error: "" };
  state.route = route;
  state.feedback = "";
  state.filter = "all";
  state.search = "";
  openBarcodeManager().catch(error => {
    if (state.route !== route) return;
    route.error = getBarcodeErrorMessage(error);
    syncBarcodeRoute();
  });
}

function exitBarcodeRoute() {
  if (window.history.state?.labelsFromAdmin && window.history.length > 1) {
    window.history.back();
  } else {
    window.location.replace("/catalog");
  }
}

function patchInventory(page) {
  const input = page.querySelector("#inventory-search");
  const searchPlaceholder = "Search product, variant, SKU, or scan barcode...";
  if (input && input.placeholder !== searchPlaceholder) input.placeholder = searchPlaceholder;
  if (!page.querySelector(".m4-inventory-scanner")) {
    const tabs = page.querySelector(".inventory-tabs");
    tabs?.insertAdjacentHTML("afterend", `
      <section class="m4-inventory-scanner" aria-label="Inventory barcode scanner">
        <strong>USB SCANNER READY</strong>
        <span data-m4-inventory-feedback>${escapeHtml(state.inventoryFeedback || "Inventory scan is read-only.")}</span>
      </section>
    `);
  } else {
    const feedback = page.querySelector("[data-m4-inventory-feedback]");
    const nextFeedback = state.inventoryFeedback || "Inventory scan is read-only.";
    if (feedback && feedback.textContent !== nextFeedback) feedback.textContent = nextFeedback;
  }
  const stockCount = page.querySelector('[data-inventory-parked="stock-count"]');
  const stockCountTitle = "STOCK COUNT SCANNER READY / POSTING BLOCKED BY MISSING COUNT AUTHORITY";
  if (stockCount && stockCount.title !== stockCountTitle) stockCount.title = stockCountTitle;
}

async function openBarcodeManager(previous) {
  const route = state.route;
  await ensureData(true);
  if (previous && !previous.isConnected) return;
  if (route !== state.route || !document.querySelector("[data-m4-barcode-page]")) return;
  if (!state.user) throw new Error("Sign in again to view barcodes.");
  document.querySelector(".m4-barcode-overlay")?.remove();
  state.byId = new Map(state.rows.map(row => [row.variantId, row]));
  for (const id of state.quantities.keys()) {
    if (!isPrintable(state.byId.get(id))) state.quantities.delete(id);
  }
  const canManage = state.loadState === "success" && !state.error && canManageBarcodesForRole(state.user?.role);
  const canPrint = canPrintBarcodesForRole(state.user?.role);
  const missingCount = state.rows.filter((row) => String(row.status || "").toUpperCase() === "MISSING").length;
  const readyCount = state.rows.filter((row) => String(row.status || "").toUpperCase() === "READY").length;
  const overlay = document.createElement("div");
  overlay.className = "m4-barcode-overlay";
  overlay.innerHTML = `
    <div class="m4-barcode-backdrop" data-m4-close></div>
    <section class="m4-barcode-modal" role="dialog" aria-modal="true" aria-label="Barcode and labels">
      <header class="m4-barcode-header">
        <div>
          <span>MASTER CATALOG · BARCODE & LABELS</span>
          <h2>Barcode & Labels</h2>
          <p>XPrinter XP-236B · CODE128 · browser print through Windows driver</p>
        </div>
        <button class="m4-icon-button" data-m4-close type="button" aria-label="Close">X</button>
      </header>
      <div data-m4-feedback role="status" ${state.feedback || state.error ? "" : "hidden"}>${escapeHtml(state.error || state.feedback)}</div>
      <div class="m4-barcode-findbar">
        <label class="m4-barcode-search">
          <span>Find item</span>
          <input data-m4-search type="search" value="${escapeHtml(state.search)}" placeholder="Search product, variant, SKU, or barcode..." autocomplete="off">
        </label>
        <div class="m4-barcode-filter-group" role="group" aria-label="Barcode status filter">
          <button class="m4-barcode-filter-button ${state.filter === "all" ? "active" : ""}" data-m4-filter="all" type="button" aria-pressed="${state.filter === "all"}">All <small>${state.rows.length}</small></button>
          <button class="m4-barcode-filter-button ${state.filter === "missing" ? "active" : ""}" data-m4-filter="missing" type="button" aria-pressed="${state.filter === "missing"}">Missing <small>${missingCount}</small></button>
          <button class="m4-barcode-filter-button ${state.filter === "ready" ? "active" : ""}" data-m4-filter="ready" type="button" aria-pressed="${state.filter === "ready"}">Ready <small>${readyCount}</small></button>
        </div>
        <strong class="m4-barcode-visible-count" data-m4-visible-count>${state.rows.length} shown</strong>
      </div>
      <div class="m4-barcode-toolbar">
        <button class="m4-action m4-secondary" data-m4-clear type="button">Clear selection</button>
        ${canManage && missingCount ? '<button class="m4-action m4-secondary" data-m4-generate-missing type="button">Generate Missing</button>' : ""}
        <button class="m4-action" data-m4-print-selected type="button" title="Print Selected after review" disabled>Review 0 labels</button>
        <span class="m4-selected-summary" aria-live="polite"></span>
      </div>
      <div class="m4-barcode-rule"><strong>STOCK RULE</strong><span>Generate, scan, print, and reprint never change inventory.</span></div>
      <div class="m4-barcode-table-wrap">
        <table class="m4-barcode-table" aria-label="Product labels">
          <thead><tr><th></th><th>Product / Variant</th><th>SKU</th><th>Barcode</th><th>Status</th><th>Label qty</th><th>Action</th></tr></thead>
          <tbody>${state.rows.map((row) => renderBarcodeRow(row, canManage, canPrint)).join("")}</tbody>
        </table>
        <div class="m4-barcode-no-results" data-m4-no-results hidden>No matching product, SKU, or barcode.</div>
      </div>
    </section>
  `;
  document.body.appendChild(overlay);
  bindBarcodeManager(overlay);
  applyBarcodeFilters(overlay);
  if (window.matchMedia("(pointer:fine)").matches) overlay.querySelector("[data-m4-search]").focus();
}

function variantDetails(row) {
  const details = String(row.variantLabel ?? "").trim();
  return /^default$/i.test(details) ? "" : details;
}

function variantName(row) {
  return [row.productName, variantDetails(row)].filter(Boolean).join(" · ");
}

function renderLabelHeading(row) {
  const details = variantDetails(row);
  return `<strong>${escapeHtml(row.productName)}</strong>${details ? `<span>${escapeHtml(details)}</span>` : ""}`;
}

function renderBarcodeRow(row, canManage, canPrint) {
  const id = escapeHtml(row.variantId);
  const name = escapeHtml(variantName(row));
  const qty = state.quantities.get(row.variantId) || 0;
  const enabled = canPrint && isPrintable(row);
  const aliases = (row.secondaryBarcodes || []).map(alias =>
    `<small class="m4-sub">${alias.source === "SUPPLIER" ? "Supplier" : "Alternate"} · ${escapeHtml(alias.code)}</small>`
  ).join("");
  return `
    <tr data-m4-variant="${id}">
      <td><input aria-label="Select ${name}" data-m4-select type="checkbox" ${qty ? "checked" : ""} ${enabled ? "" : "disabled"}></td>
      <td><div class="m4-name"><strong>${name}</strong><span>Physical product</span></div></td>
      <td class="m4-sku">${escapeHtml(row.sku || "-")}</td>
      <td class="m4-barcode-code">${escapeHtml(row.barcode?.code || "Not generated")}${aliases}</td>
      <td><span class="m4-status m4-status-${statusClass(row.status)}">${escapeHtml(row.status)}</span></td>
      <td>${enabled ? `<div class="m4-qty">
        <button type="button" data-step="-1" aria-label="Decrease ${name}">−</button>
        <input data-qty inputmode="numeric" type="number" min="0" max="9999" step="1" value="${qty}" aria-label="Labels for ${name}">
        <button type="button" data-step="1" aria-label="Increase ${name}">+</button>
      </div>` : "—"}</td>
      <td>${row.barcode
        ? `<button class="m4-reprint" data-m4-reprint="${id}" type="button"
            aria-label="Reprint Label for ${name}" data-tooltip="Reprint Label"
            ${enabled ? "" : "disabled"}>${PRINTER_ICON}</button>`
        : `<button class="m4-action compact-action m4-secondary" data-m4-generate="${id}" type="button" ${canManage ? "" : "disabled"}>Generate Barcode</button>`}
      </td>
    </tr>`;
}

function setQuantity(tr, value) {
  const id = tr.dataset.m4Variant;
  const input = tr.querySelector("[data-qty]");
  if (!input || !isPrintable(state.byId.get(id))) return;
  const qty = labelQuantity(value);
  if (qty) state.quantities.set(id, qty);
  else state.quantities.delete(id);
  if (String(qty) !== input.value && (value !== "" || document.activeElement !== input)) input.value = String(qty);
  tr.querySelector("[data-m4-select]").checked = qty > 0;
}

function bindBarcodeManager(overlay) {
  const search = overlay.querySelector("[data-m4-search]");
  overlay.querySelectorAll("[data-m4-close]").forEach(button => button.addEventListener("click", exitBarcodeRoute));
  search.addEventListener("input", () => {
    state.search = search.value;
    applyBarcodeFilters(overlay);
  });
  overlay.addEventListener("keydown", event => {
    if (event.key !== "Escape" || overlay.querySelector("dialog[open]")) return;
    if (event.target === search && search.value) {
      state.search = search.value = "";
      applyBarcodeFilters(overlay);
    } else exitBarcodeRoute();
    event.preventDefault();
  });
  overlay.querySelectorAll("[data-m4-filter]").forEach(button => button.addEventListener("click", () => {
    state.filter = button.dataset.m4Filter;
    applyBarcodeFilters(overlay);
  }));
  const table = overlay.querySelector("tbody");
  table.addEventListener("input", event => {
    const input = event.target;
    if (!input.matches("[data-qty], [data-m4-select]")) return;
    const value = input.matches("[data-qty]") ? input.value : Number(input.checked);
    setQuantity(input.closest("tr"), value);
    updateBarcodeSelectionSummary(overlay);
  });
  table.addEventListener("focusout", event => {
    if (event.target.matches("[data-qty]") && !event.target.value) event.target.value = "0";
  });
  table.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    const tr = button.closest("tr");
    if (button.dataset.step) {
      setQuantity(tr, Number(tr.querySelector("[data-qty]").value) + Number(button.dataset.step));
      updateBarcodeSelectionSummary(overlay);
    } else if (button.dataset.m4Reprint) {
      printRows([button.dataset.m4Reprint]);
    } else if (button.dataset.m4Generate) {
      generateMissingBarcodes(overlay, [button.dataset.m4Generate]);
    }
  });
  overlay.querySelector("[data-m4-clear]").onclick = () => {
    table.querySelectorAll("[data-m4-select]:checked").forEach(input => setQuantity(input.closest("tr"), 0));
    updateBarcodeSelectionSummary(overlay);
  };
  overlay.querySelector("[data-m4-generate-missing]")?.addEventListener("click", () => {
    const ids = visibleMissingIds(overlay);
    if (ids.length && window.confirm(`Generate barcodes for ${ids.length} matching variants? Inventory will stay unchanged.`)) {
      generateMissingBarcodes(overlay, ids);
    }
  });
  overlay.querySelector("[data-m4-print-selected]").onclick = () => printRows([...state.quantities.keys()]);
}

function visibleMissingIds(overlay) {
  return [...overlay.querySelectorAll("[data-m4-variant]:not([hidden]) [data-m4-generate]")]
    .map(button => button.dataset.m4Generate);
}

function applyBarcodeFilters(overlay) {
  const query = state.search.trim().toLowerCase();
  let count = 0;
  overlay.querySelectorAll("[data-m4-variant]").forEach(tr => {
    const row = state.byId.get(tr.dataset.m4Variant);
    tr.hidden = !matchesBarcodeRow(row, query, state.filter);
    if (!tr.hidden) count++;
  });
  overlay.querySelectorAll("[data-m4-filter]").forEach(button => {
    const active = button.dataset.m4Filter === state.filter;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  overlay.querySelector("[data-m4-visible-count]").textContent = count + " shown";
  const empty = overlay.querySelector("[data-m4-no-results]");
  empty.hidden = count > 0;
  empty.textContent = state.filter === "missing" ? "No missing barcodes for this search." : "No matching product, SKU, or barcode.";
  const generate = overlay.querySelector("[data-m4-generate-missing]");
  if (generate) {
    const n = visibleMissingIds(overlay).length;
    generate.hidden = !n;
    generate.textContent = `Generate Missing (${n})`;
  }
  updateBarcodeSelectionSummary(overlay);
}

function labelCount(n) {
  return n + (n === 1 ? " label" : " labels");
}

function updateBarcodeSelectionSummary(overlay) {
  const total = [...state.quantities.values()].reduce((sum, qty) => sum + qty, 0);
  const hidden = overlay.querySelectorAll("tr[hidden] [data-m4-select]:checked").length;
  const button = overlay.querySelector("[data-m4-print-selected]");
  button.disabled = !total;
  button.textContent = "Review " + labelCount(total);
  overlay.querySelector("[data-m4-clear]").disabled = !total;
  overlay.querySelector(".m4-selected-summary").textContent =
    `${state.quantities.size} selected${hidden ? " (" + hidden + " hidden)" : ""} · ${labelCount(total)}`;
}

async function generateMissingBarcodes(overlay, ids) {
  if (state.saving || !canManageBarcodesForRole(state.user?.role)) return;
  state.saving = true;
  const feedback = overlay.querySelector("[data-m4-feedback]");
  feedback.hidden = false;
  feedback.textContent = "Generating barcodes…";
  overlay.querySelectorAll("[data-m4-generate], [data-m4-generate-missing]").forEach(button => button.disabled = true);
  let saved = 0;
  try {
    for (const id of ids) {
      if (!overlay.isConnected) break;
      if (state.byId.get(id)?.status !== "MISSING") continue;
      await generateVariantBarcode(id, state.session);
      saved++;
    }
    if (ids.length === 1 && overlay.isConnected) state.quantities.set(ids[0], 1);
    state.feedback = `Saved ${saved}. Inventory unchanged.`;
  } catch (error) {
    state.feedback = `Saved ${saved} of ${ids.length}. ${getBarcodeErrorMessage(error)}`;
  } finally {
    state.saving = false;
    if (overlay.isConnected) {
      try { await openBarcodeManager(overlay); }
      catch { feedback.textContent = state.feedback + " Reopen to refresh."; }
    }
  }
}

// Both single reprints and mixed runs must be reviewed before opening the printer.
function printRows(variantIds) {
  if (!canPrintBarcodesForRole(state.user?.role) || !variantIds.length) return;
  const overlay = document.querySelector(".m4-barcode-overlay");
  if (!overlay || overlay.querySelector("dialog")) return;
  const batch = buildLabelBatch(variantIds, state.byId, state.quantities);
  const total = batch.reduce((sum, item) => sum + item.qty, 0);
  const review = document.createElement("dialog");
  review.className = "m4-review";
  review.setAttribute("aria-label", "Review labels");
  review.innerHTML = `
    <header class="m4-barcode-header">
      <div><span>Barcode & Labels</span><h2>Review labels</h2>
        <p>${batch.length} variant${batch.length > 1 ? "s" : ""} · ${labelCount(total)}</p></div>
      <button type="button" class="m4-icon-button" data-back aria-label="Close review">×</button>
    </header>
    <main>
      <div class="m4-list">${batch.map(({row,qty}) => `
        <button type="button"><span><strong>${escapeHtml(variantName(row))}</strong>
          <small class="m4-sub">${escapeHtml(row.barcode.code)}</small></span><b>× ${qty}</b></button>`).join("")}
      </div>
      <div class="m4-preview"><small>LABEL PREVIEW · 30 × 20 mm</small>
        <div class="m4-sticker"></div><small data-hint></small>
      </div>
    </main>
    <p data-print-error role="alert" hidden>Allow pop-ups to print labels, then try again.</p>
    <footer><button type="button" class="m4-action m4-secondary" data-back>Back to selection</button>
      <button type="button" class="m4-action" data-confirm>Print ${labelCount(total)}</button></footer>`;
  overlay.appendChild(review);
  review.addEventListener("close", () => review.remove(), {once:true});
  review.querySelectorAll("[data-back]").forEach(button => button.onclick = () => review.close());
  const buttons = review.querySelectorAll(".m4-list button");
  buttons.forEach((button, i) => button.onclick = () => {
    const { row, qty } = batch[i];
    buttons.forEach(item => item.classList.toggle("active", item === button));
    review.querySelector(".m4-sticker").innerHTML =
      `${renderLabelHeading(row)}
      ${renderCode128Svg(row.barcode.code, {height:38,showText:false})}
      <span class="code-digits">${escapeHtml(row.barcode.code)}</span>`;
    review.querySelector("[data-hint]").textContent = "Primary barcode · " + labelCount(qty);
  });
  buttons[0].click();
  review.querySelector("[data-confirm]").onclick = () => sendToPrinter(batch, review);
  review.showModal();
}

function sendToPrinter(batch, review) {
  if (!canPrintBarcodesForRole(state.user?.role)) return;
  const total = batch.reduce((sum, item) => sum + item.qty, 0);
  if (total > 500 && !window.confirm("Send " + labelCount(total) + " to the print dialog?")) return;
  const printWindow = window.open("", "trry-m4-labels", "width=820,height=640");
  if (!printWindow) {
    review.querySelector("[data-print-error]").hidden = false;
    return;
  }
  printWindow.document.open();
  printWindow.document.write(`
    <!doctype html><html><head><title>TRRY Barcode Labels</title>
    <style>
      @page { size: 30mm 20mm; margin: 0; }
      * { box-sizing: border-box; }
      body { margin: 0; color: #111; font-family: Arial, sans-serif; }
      .label { width: ${LABEL_SIZE.width}mm; height: ${LABEL_SIZE.height}mm; page-break-after: always; padding: 1mm; display: flex; flex-direction: column; justify-content: center; overflow: hidden; }
      .label:last-child { page-break-after: auto; }
      .label strong { font-size: 8px; line-height: 1; text-transform: uppercase; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .label span { font-size: 5px; line-height: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .label .barcode { margin: 0.7mm 0 0.3mm; width: 100%; }
      .label svg { width: 100%; height: 9mm; display: block; }
    </style></head><body>${batch.map(({ row, qty }) => `
      <section class="label">
        ${renderLabelHeading(row)}
        <div class="barcode">${renderCode128Svg(row.barcode.code, { width: 260, height: 54, showText: true })}</div>
      </section>
    `.repeat(qty)).join("")}</body></html>
  `);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
  review.close();
}

async function handleInventoryScan(code) {
  try {
    const found = await lookupVariantByBarcode(code, state.session || await getCurrentAdminAuthSession());
    if (!found) {
      state.inventoryFeedback = "BARCODE NOT FOUND";
      scheduleEnhance();
      return;
    }
    if (!found.productActive || !found.variantActive) {
      state.inventoryFeedback = "ARCHIVED / INACTIVE";
      scheduleEnhance();
      return;
    }
    const input = document.querySelector("#inventory-search");
    if (input) {
      input.value = found.sku || found.barcode;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
    state.inventoryFeedback = `${found.productName} · ${found.variantLabel} · read only`;
    window.setTimeout(() => highlightInventoryRow(found), 80);
  } catch (error) {
    state.inventoryFeedback = getBarcodeErrorMessage(error);
    scheduleEnhance();
  }
}

function highlightInventoryRow(found) {
  document.querySelectorAll(".m4-inventory-highlight").forEach((row) => row.classList.remove("m4-inventory-highlight"));
  const row = [...document.querySelectorAll(".inventory-table tbody tr")].find((item) => item.textContent.includes(found.sku));
  row?.classList.add("m4-inventory-highlight");
  scheduleEnhance();
}

function closeBarcodeManager() {
  state.route = null;
  state.quantities.clear();
  state.byId.clear();
  document.querySelectorAll(".m4-barcode-overlay").forEach((node) => node.remove());
}

function getBarcodeErrorMessage(error) {
  const message = String(error?.message || error || "");
  if (message.includes("Barcode already assigned")) return "Barcode already assigned to another Product / Variant.";
  return message || "Barcode action failed.";
}

function statusClass(status) {
  return String(status || "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
