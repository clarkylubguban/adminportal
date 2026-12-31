import {adminCapabilities} from "./adminUsers.js";
import {dailyInsights,shift} from "../retailInsights.js";
import {
  executeSupabaseRpcWithAuth,
  getCurrentAdminAuthSession,
  isSupabaseReady,
  readSupabaseTableWithAuth,
} from "../lib/supabaseClient.js";
import { getAdminInventory } from "./adminInventory.js";
import { getPurchaseOrders } from "./adminPurchasing.js";

const MANILA_TIME_ZONE = "Asia/Manila";
const ACTIVE_ORDER_BLOCKLIST = new Set(["completed", "cancelled", "canceled", "voided"]);
const ACTIVE_PRODUCTION_STAGES = new Set(["printing", "embroidery", "screen_printing", "in_production", "qc", "qc_finishing"]);
const READY_PRODUCTION_STAGES = new Set(["ready", "ready_for_fulfillment"]);

async function readPages(table, params, token) {
  const rows = [];
  for (;;) {
    const batch = await readSupabaseTableWithAuth(table, {
      ...params, limit: "500", offset: String(rows.length),
    }, token);
    rows.push(...batch);
    if (batch.length < 500) return rows;
  }
}

async function recentSales(token, first = dayKeys(30)[29], last = manilaDateKey(new Date()), costed = false, products = false) {
  const start = first + "T00:00:00+08:00";
  const end = last + "T23:59:59.999999+08:00";
  // Include refunds processed in this window even when the sale predates it.
  // Fail both reads together so unavailable refunds cannot look like zero.
  return Promise.all([
    readPages("sales", {
      select: "id,total,status,created_at,completed_at" +
        (costed ? ",sale_lines(id,quantity,line_total,product_name_snapshot,product_variants(id,unit_cost))" : products ? ",sale_lines(quantity,product_name_snapshot,line_total)" : ""),
      archived_at: "is.null",
      or: `(and(completed_at.gte.${start},completed_at.lte.${end}),and(completed_at.is.null,created_at.gte.${start},created_at.lte.${end}))`,
      order: "completed_at.desc.nullslast,id.desc",
    }, token),
    readPages("payment_reversals", {
      select: "id,amount,created_at,sales!inner(status,archived_at)" + (costed ? ",sale_id,sale_returns(sale_return_lines(line_refund_total,sale_lines(product_name_snapshot,product_variants(id,unit_cost))))" : ""),
      reversal_type: "eq.RETURN",
      status: "eq.COMPLETED",
      "sales.status": "eq.COMPLETED",
      "sales.archived_at": "is.null",
      and: `(created_at.gte.${start},created_at.lte.${end})`,
      order: "created_at.desc,id.desc",
    }, token),
  ]);
}

async function historyFor(token, first, last) {
  if (!(await adminCapabilities(token)).pos) throw Error("POS access required");
  const rows = await executeSupabaseRpcWithAuth("pos_retail_history_v1", {}, token);
  if (!Array.isArray(rows)) throw Error("Invalid retail history");
  // Each RPC row already contains the extended amount, including all units.
  if (rows.some(r => !r.d || !Number.isFinite(Number(r.amount)))) throw Error("Invalid retail row");
  return rows.filter(r => r.d >= first && r.d <= last).map(r => ({
    dateKey: r.d, total: Number(r.amount), historical: true, item:r.item, qty:Number(r.qty), provisional:Number(r.provisional||0),
  }));
}

async function collectionsFor(token, first, last) {
  if (!(await adminCapabilities(token)).pos) return null;
  const rows = await executeSupabaseRpcWithAuth("sales_reconciliation_v2", {
    p_start: first, p_end: last,
  }, token);
  if (rows === null) return null; // Branch attribution unavailable. Never treat as zero.
  if (!Array.isArray(rows)) throw Error("Invalid collections");
  return rows;
}

function periodSummary(keys, retail, historyOK, collections) {
  const included = new Set(keys);
  const payments = collections?.filter(r => included.has(r.d));
  const complete = payments?.length === keys.length && new Set(payments.map(r=>r.d)).size===keys.length;
  const manufacturing = complete && payments.every(r=>r.amount!=null) ? payments.reduce((sum,r) => sum + Number(r.amount), 0) : null;
  const net = sumDayTotals(keys, retail);
  return {
    net, historyOK, manufacturing,
    controls:complete ? payments : null,
    total: historyOK && manufacturing!=null ? net + manufacturing : null,
    deposits: complete && payments.every(r=>r.deposits!=null) ? payments.reduce((sum,r)=>sum+Number(r.deposits),0) : null,
  };
}

function salesEvents(completed, refunds) {
  return completed.concat(refunds.map(refund => ({
    created_at: refund.created_at, total: -number(refund.amount), isRefund: true,
  })));
}

export async function getOverviewMonth(month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw Error("Invalid month");
  const today = manilaDateKey(new Date());
  const first = month + "-01";
  if (first > today || month < "2026-12") throw Error("Outside recorded history");
  const [year, n] = month.split("-").map(Number);
  const days = month === today.slice(0,7) ? Number(today.slice(-2)) : new Date(Date.UTC(year,n,0)).getUTCDate();
  const keys = Array.from({length:days}, (_,i) => month + "-" + String(i+1).padStart(2,"0"));
  const last = keys.at(-1);
  const token = (await getCurrentAdminAuthSession())?.access_token;
  if (!token) throw Error("Missing session");
  const start=month==="2026-12"?first:shift(first,-7);
  const [[sales, refunds], history, collections] = await Promise.all([
    recentSales(token, start, last, false, true), historyFor(token, start, last),
    collectionsFor(token, first, last).catch(() => null),
  ]);
  const completed = sales.filter(s => key(s.status) === "completed");
  const events=salesEvents(completed,refunds).concat(history);
  const retail=sumSalesByDate(events);
  const range=start===first?keys:[...Array.from({length:7},(_,i)=>shift(start,i)),...keys];
  const insights=dailyInsights(range,events);
  const checks=new Map((collections||[]).map(r=>[r.d,r]));
  for(const d of keys){
    const check=checks.get(d);
    if(check && Math.round(check.retail*100)!==Math.round((retail.get(d)?.total||0)*100))
      throw Error("Retail snapshot changed. Refresh.");
  }
  return {
    rows: keys.map(d => ({insight:insights.get(d),day:d.slice(5).replace("-","/"), value:retail.get(d)?.total ?? 0})),
    summary: periodSummary(keys, retail, true, collections),
  };
}

export async function getAdminOverviewSnapshot() {
  if (!isSupabaseReady()) {
    return unavailableSnapshot("Supabase data is unavailable.");
  }

  const authSession = await getCurrentAdminAuthSession();
  const accessToken = authSession?.access_token;
  if (!accessToken) {
    return unavailableSnapshot("Admin session is unavailable.");
  }

  const dates = dayKeys(30);
  const [salesResult, ordersResult, inquiriesResult, inventoryResult, purchasingResult, historyResult, collectionsResult] = await Promise.allSettled([
    recentSales(accessToken),
    readSupabaseTableWithAuth("orders", {
      select: "id,source_inquiry_id,status,due_date,fulfillment_method,created_at,updated_at",
      order: "created_at.desc",
      limit: "500",
    }, accessToken),
    readSupabaseTableWithAuth("ops_inquiries", {
      select: "id,status,quote_status,quote_published_at,quote_sent_at,quote_approved_at,created_at,source,channel,product,product_desc,quantity,production_stage,production_started_at,blocked_reason,fulfillment_method,due_date",
      order: "created_at.desc",
      limit: "1000",
    }, accessToken),
    getAdminInventory(authSession),
    getPurchaseOrders(authSession),
    historyFor(accessToken, dates.at(-1), dates[0]),
    collectionsFor(accessToken, dates.at(-1), dates[0]),
  ]);

  const salesAvailable = salesResult.status === "fulfilled";
  const ordersAvailable = ordersResult.status === "fulfilled";
  const inquiriesAvailable = inquiriesResult.status === "fulfilled";
  const inventoryAvailable = inventoryResult.status === "fulfilled" && inventoryResult.value?.status !== "error";
  const purchasingAvailable = purchasingResult.status === "fulfilled" && purchasingResult.value?.status !== "error";

  const [sales, refunds] = salesAvailable ? salesResult.value : [[], []];
  const orders = ordersAvailable && Array.isArray(ordersResult.value) ? ordersResult.value : [];
  const inquiries = inquiriesAvailable && Array.isArray(inquiriesResult.value) ? inquiriesResult.value : [];
  const inventoryRows = inventoryAvailable && Array.isArray(inventoryResult.value?.rows) ? inventoryResult.value.rows : [];
  const purchaseOrders = purchasingAvailable && Array.isArray(purchasingResult.value?.purchaseOrders) ? purchasingResult.value.purchaseOrders : [];

  const today = manilaDateKey(new Date());
  const last7 = dayKeys(7);
  const previous7 = dayKeys(14).slice(7);
  const last30 = new Set(dayKeys(30));
  const completedSales = sales.filter((sale) => key(sale.status) === "completed");
  const netEvents = salesEvents(completedSales, refunds);
  const historyOK = historyResult.status === "fulfilled";
  const salesByDate = sumSalesByDate(netEvents.concat(historyResult.value || []));
  const periods = {
    Today: periodSummary([today], salesByDate, historyOK, collectionsResult.value),
    "7D": periodSummary(last7, salesByDate, historyOK, collectionsResult.value),
    "30D": periodSummary(dates, salesByDate, historyOK, collectionsResult.value),
  };
  const salesTodayTotal = salesByDate.get(today)?.total ?? 0;
  const salesTodayCount = salesByDate.get(today)?.count ?? 0;
  const salesTodayAov = salesTodayCount ? salesByDate.get(today).gross / salesTodayCount : 0;
  const weekTotal = sumDayTotals(last7, salesByDate);
  const previousWeekTotal = sumDayTotals(previous7, salesByDate);
  const activity = [
    ...refunds.map(r => ({ at:r.created_at, label:"POS refund · " + formatMoney(r.amount) })),
    ...completedSales.map(s => ({ at:s.completed_at || s.created_at, label:"POS sale · " + formatMoney(s.total) })),
    ...inquiries.map(i => ({ at:i.created_at, label:"New inquiry" })),
    ...inquiries.map(i => ({ at:i.quote_sent_at, label:"Quote sent" }))
  ].filter(e => e.at && Number.isFinite(Date.parse(e.at)))
    .sort((a,b) => Date.parse(b.at)-Date.parse(a.at)).slice(0,4);
  const hourly = Array.from({length:6},(_,i)=>({day:String(i*4).padStart(2,"0")+":00", value:0}));
  for (const sale of netEvents) {
    const stamp = sale.completed_at || sale.created_at;
    if (manilaDateKey(stamp) === today) hourly[Math.floor(((new Date(stamp).getUTCHours()+8)%24)/4)].value += number(sale.total);
  }
  const untimed=(historyResult.value||[]).filter(r=>r.dateKey===today);
  if(untimed.length)hourly.push({day:"Legacy",value:untimed.reduce((n,r)=>n+r.total,0)});
  const monthly = dayKeys(30).reverse().map(dateKey=>({
    day:dateKey.slice(5).replace("-","/"), value:salesByDate.get(dateKey)?.total ?? 0
  }));
  const salesTrend = last7.slice().reverse().map((dateKey) => ({
    dateKey,
    day: weekdayForDateKey(dateKey),
    value: salesByDate.get(dateKey)?.total ?? 0,
  }));

  const todayInquiries = inquiries.filter((item) => manilaDateKey(item.created_at) === today);
  const newInquiryNeedAction = todayInquiries.filter(isOpenInquiry).length;
  const todayWebInquiries = todayInquiries.filter(isWebsiteInquiry).length;

  const activeOrders = orders.filter((order) => !ACTIVE_ORDER_BLOCKLIST.has(key(order.status)));
  const dueTodayOrders = activeOrders.filter((order) => order.due_date === today).length;
  const overdueOrders = activeOrders.filter((order) => order.due_date && order.due_date < today).length;

  const readyRows = inquiries.filter((item) => isConfirmedInquiry(item) && READY_PRODUCTION_STAGES.has(key(item.production_stage)));
  const readyPickup = readyRows.filter((item) => key(item.fulfillment_method).includes("pickup")).length;
  const readyDelivery = readyRows.filter((item) => key(item.fulfillment_method).includes("delivery")).length;

  const quoteWaiting = inquiries.filter((item) => {
    if (!isOpenInquiry(item) || hasQuoteSent(item)) return false;
    const created = dateMs(item.created_at);
    return created !== null && created <= Date.now() - 24 * 60 * 60 * 1000;
  }).length;
  const productionBlocked = inquiries.filter((item) => isConfirmedInquiry(item) && Boolean(String(item.blocked_reason || "").trim())).length;

  const lowStockRows = inventoryRows.filter((row) => ["LOW STOCK", "OUT OF STOCK"].includes(String(row.stockState || "").toUpperCase()));
  const outOfStockRows = inventoryRows.filter((row) => String(row.stockState || "").toUpperCase() === "OUT OF STOCK");

  const openPurchaseOrders = purchaseOrders.filter((order) => ["ORDERED", "PARTIALLY_RECEIVED"].includes(String(order.status || "").toUpperCase()));
  const partialPurchaseOrders = purchaseOrders.filter((order) => String(order.status || "").toUpperCase() === "PARTIALLY_RECEIVED");

  const inProductionRows = inquiries.filter((item) => isConfirmedInquiry(item) && ACTIVE_PRODUCTION_STAGES.has(key(item.production_stage)));
  const recentInquiries = inquiries.filter((item) => last30.has(manilaDateKey(item.created_at)));
  const orderInquiryIds = new Set(orders.map((order) => order.source_inquiry_id).filter(Boolean));
  const qualified = recentInquiries.filter(isQualifiedInquiry);
  const quoteSent = recentInquiries.filter(hasQuoteSent);
  const confirmed = recentInquiries.filter((item) => orderInquiryIds.has(item.id) || isConfirmedInquiry(item));
  const inProduction = confirmed.filter((item) => ACTIVE_PRODUCTION_STAGES.has(key(item.production_stage)));

  const last7Set = new Set(last7);
  const websiteInquiryCount = inquiries.filter((item) => last7Set.has(manilaDateKey(item.created_at)) && isWebsiteInquiry(item)).length;

  const attention = [
    { label: "QUOTES WAITING", value: quoteWaiting, note: ">24h", tone: quoteWaiting ? "danger" : "green", available: inquiriesAvailable },
    { label: "PRODUCTION BLOCKED", value: productionBlocked, note: "jobs", tone: productionBlocked ? "danger" : "green", available: inquiriesAvailable },
    { label: "ORDERS DUE TODAY", value: dueTodayOrders, note: "orders", tone: dueTodayOrders ? "warning" : "green", available: ordersAvailable },
    { label: "LOW STOCK", value: lowStockRows.length, note: outOfStockRows.length ? `${outOfStockRows.length} out` : "SKUs", tone: lowStockRows.length ? "warning" : "green", available: inventoryAvailable },
  ];

  const sourceStates = {
    sales: salesAvailable ? "success" : "error",
    orders: ordersAvailable ? "success" : "error",
    inquiries: inquiriesAvailable ? "success" : "error",
    inventory: inventoryAvailable ? "success" : "error",
    purchasing: purchasingAvailable ? "success" : "error",
    websiteAnalytics: "not_connected",
  };

  return {
    status: Object.values(sourceStates).some((state) => state === "success") ? "success" : "error",
    sourceStates,
    salesToday: salesAvailable ? {
      value: formatMoney(salesTodayTotal),
      note: `${formatCount(salesTodayCount, "transaction")} · Gross AOV ${formatMoney(salesTodayAov)}`,
      tone: "green",
      available: true,
    } : unavailableMetric("green"),
    newInquiries: inquiriesAvailable ? {
      value: String(todayInquiries.length),
      note: `${newInquiryNeedAction} need action · ${todayWebInquiries} from website`,
      tone: "purple",
      available: true,
    } : unavailableMetric("purple"),
    activeOrders: ordersAvailable ? {
      value: String(activeOrders.length),
      note: `${dueTodayOrders} due today · ${overdueOrders} overdue`,
      tone: "blue",
      available: true,
    } : unavailableMetric("blue"),
    readyToRelease: inquiriesAvailable ? {
      value: String(readyRows.length),
      note: `${readyPickup} pickup · ${readyDelivery} delivery`,
      tone: "teal",
      available: true,
    } : unavailableMetric("teal"),
    overdue: ordersAvailable ? overdueOrders : null,
    queued: inquiriesAvailable ? inquiries.filter(i=>isConfirmedInquiry(i) && key(i.production_stage)==="queued").length : null,
    working: inquiriesAvailable ? inProductionRows.length : null,
    attention,
    attentionOpen: attention.filter((item) => item.available && Number(item.value) > 0).reduce((sum, item) => sum + Number(item.value), 0),
    activity,
    sales: {
      hourly, monthly, periods, currentMonth: today.slice(0,7),
      available: salesAvailable,
      rows: salesTrend,
      weekTotal,
      change: salesAvailable && historyOK ? percentChange(weekTotal, previousWeekTotal) : "—",
    },
    funnel: {
      available: inquiriesAvailable,
      conversion: quoteSent.length ? (confirmed.length / quoteSent.length) * 100 : null,
      rows: [
        { label: "New inquiries", value: recentInquiries.length, tone: "blue" },
        { label: "Qualified", value: qualified.length, tone: "teal" },
        { label: "Quote sent", value: quoteSent.length, tone: "purple" },
        { label: "Order confirmed", value: confirmed.length, tone: "green" },
        { label: "In production", value: inProduction.length, tone: "orange" },
      ],
    },
    website: {
      connected: false,
      change: "NOT CONNECTED",
      metrics: [
        { label: "PRODUCT VIEWS", value: "—", note: "Reporting source not connected", tone: "teal", available: false },
        { label: "ADD TO CART", value: "—", note: "Reporting source not connected", tone: "purple", available: false },
        { label: "CHECKOUT STARTED", value: "—", note: "Reporting source not connected", tone: "blue", available: false },
        inquiriesAvailable
          ? { label: "INQUIRY SUBMITTED", value: String(websiteInquiryCount), note: "website / portal · last 7 days", tone: "green", available: true }
          : { label: "INQUIRY SUBMITTED", value: "—", note: "Inquiry source unavailable", tone: "green", available: false },
      ],
      products: [],
      note: "Meta Pixel events exist, but no dashboard reporting source is connected yet.",
    },
    operations: [
      { group: "PRODUCTION", value: inquiriesAvailable ? String(inProductionRows.length) : "—", note: "in production", tone: "blue", available: inquiriesAvailable },
      { group: "PRODUCTION", value: inquiriesAvailable ? String(readyRows.length) : "—", note: "ready to release", tone: "green", available: inquiriesAvailable },
      { group: "PRODUCTION", value: ordersAvailable ? String(overdueOrders) : "—", note: "overdue", tone: overdueOrders ? "danger" : "green", available: ordersAvailable },
      { group: "INVENTORY", value: inventoryAvailable ? String(lowStockRows.length) : "—", note: outOfStockRows.length ? `${outOfStockRows.length} out of stock` : "stock risk SKUs", tone: lowStockRows.length ? "warning" : "green", available: inventoryAvailable },
      { group: "PURCHASING", value: purchasingAvailable ? String(openPurchaseOrders.length) : "—", note: "open POs", tone: "teal", available: purchasingAvailable },
      { group: "PURCHASING", value: purchasingAvailable ? String(partialPurchaseOrders.length) : "—", note: "partial receive", tone: "purple", available: purchasingAvailable },
    ],
    operationsFlags: [
      inquiriesAvailable ? productionBlocked : 0,
      ordersAvailable ? overdueOrders : 0,
      inventoryAvailable ? lowStockRows.length : 0,
      purchasingAvailable ? partialPurchaseOrders.length : 0,
    ].reduce((sum, value) => sum + value, 0),
  };
}

function unavailableSnapshot(message) {
  return {
    status: "error",
    error: message,
    sourceStates: {
      sales: "error",
      orders: "error",
      inquiries: "error",
      inventory: "error",
      purchasing: "error",
      websiteAnalytics: "not_connected",
    },
    salesToday: unavailableMetric("green"),
    newInquiries: unavailableMetric("purple"),
    activeOrders: unavailableMetric("blue"),
    readyToRelease: unavailableMetric("teal"),
    attention: [
      { label: "QUOTES WAITING", value: "—", note: "unavailable", tone: "danger", available: false },
      { label: "PRODUCTION BLOCKED", value: "—", note: "unavailable", tone: "danger", available: false },
      { label: "ORDERS DUE TODAY", value: "—", note: "unavailable", tone: "warning", available: false },
      { label: "LOW STOCK", value: "—", note: "unavailable", tone: "warning", available: false },
    ],
    attentionOpen: 0,
    sales: { available: false, rows: [], weekTotal: 0, change: "—" },
    funnel: {
      available: false,
      conversion: null,
      rows: [
        { label: "New inquiries", value: 0, tone: "blue" },
        { label: "Qualified", value: 0, tone: "teal" },
        { label: "Quote sent", value: 0, tone: "purple" },
        { label: "Order confirmed", value: 0, tone: "green" },
        { label: "In production", value: 0, tone: "orange" },
      ],
    },
    website: {
      connected: false,
      change: "NOT CONNECTED",
      metrics: [
        { label: "PRODUCT VIEWS", value: "—", note: "Reporting source not connected", tone: "teal", available: false },
        { label: "ADD TO CART", value: "—", note: "Reporting source not connected", tone: "purple", available: false },
        { label: "CHECKOUT STARTED", value: "—", note: "Reporting source not connected", tone: "blue", available: false },
        { label: "INQUIRY SUBMITTED", value: "—", note: "Inquiry source unavailable", tone: "green", available: false },
      ],
      products: [],
      note: "Meta Pixel events exist, but no dashboard reporting source is connected yet.",
    },
    operations: [
      { group: "PRODUCTION", value: "—", note: "in production", tone: "blue", available: false },
      { group: "PRODUCTION", value: "—", note: "ready to release", tone: "green", available: false },
      { group: "PRODUCTION", value: "—", note: "overdue", tone: "danger", available: false },
      { group: "INVENTORY", value: "—", note: "stock risk SKUs", tone: "warning", available: false },
      { group: "PURCHASING", value: "—", note: "open POs", tone: "teal", available: false },
      { group: "PURCHASING", value: "—", note: "partial receive", tone: "purple", available: false },
    ],
    operationsFlags: 0,
  };
}

function unavailableMetric(tone) {
  return { value: "—", note: "Data unavailable", tone, available: false };
}

function sumSalesByDate(rows) {
  const map = new Map();
  rows.forEach((sale) => {
    const date = sale.dateKey || manilaDateKey(sale.completed_at || sale.created_at);
    if (!date) return;
    const current = map.get(date) || { total: 0, gross: 0, count: 0 };
    current.total += number(sale.total);
    if (!sale.isRefund && !sale.historical) {
      current.gross += number(sale.total);
      current.count += 1;
    }
    map.set(date, current);
  });
  return map;
}

function sumDayTotals(keys, map) {
  return keys.reduce((sum, day) => sum + (map.get(day)?.total ?? 0), 0);
}

function isOpenInquiry(item) {
  return !["won", "lost", "cancelled", "canceled"].includes(key(item.status));
}

function isConfirmedInquiry(item) {
  return key(item.status) === "won";
}

function isQualifiedInquiry(item) {
  if (!isOpenInquiry(item) && !isConfirmedInquiry(item)) return false;
  const hasProduct = Boolean(String(item.product_desc || item.product || "").trim());
  const hasQuantity = Boolean(String(item.quantity || "").trim());
  return (hasProduct && hasQuantity) || hasQuoteSent(item) || isConfirmedInquiry(item);
}

function hasQuoteSent(item) {
  const status = key(item.status);
  const quoteStatus = key(item.quote_status);
  return Boolean(
    item.quote_published_at
    || item.quote_sent_at
    || ["sent", "approved", "won"].includes(status)
    || ["sent", "ready", "approved"].includes(quoteStatus)
  );
}

function isWebsiteInquiry(item) {
  const source = `${item.source || ""} ${item.channel || ""}`.toLowerCase();
  return source.includes("website") || source.includes("webapp") || source.includes("portal");
}

function manilaDateKey(value) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: MANILA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const byType = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${byType.year}-${byType.month}-${byType.day}`;
}

function dayKeys(count) {
  return Array.from({ length: count }, (_, index) => manilaDateKey(new Date(Date.now() - index * 86400000)));
}

function weekdayForDateKey(dateKey) {
  const [year, month, day] = String(dateKey).split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  return new Intl.DateTimeFormat("en-US", { timeZone: MANILA_TIME_ZONE, weekday: "short" }).format(date).toUpperCase();
}

function dateMs(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.getTime();
}

function key(value) {
  return String(value || "").trim().toLowerCase();
}

function number(value) {
  const next = Number(value);
  return Number.isFinite(next) ? next : 0;
}

function formatMoney(value) {
  const amount = number(value);
  return `₱${Math.round(amount).toLocaleString("en-PH")}`;
}

function formatCount(value, singular) {
  const count = Number(value) || 0;
  return `${count} ${singular}${count === 1 ? "" : "s"}`;
}

function percentChange(current, previous) {
  if (previous > 0) {
    const value = ((current - previous) / previous) * 100;
    return `${value >= 0 ? "+" : ""}${value.toFixed(1)}%`;
  }
  if (current > 0) return "NEW";
  return "0.0%";
}

// Current catalog costs approximate cost at sale. No stock recovery is
// assumed on refunds because older reversals may lack return lines.
export async function getPosProfit() {
  const today = manilaDateKey(new Date());
  const token = (await getCurrentAdminAuthSession())?.access_token;
  if (!token) throw Error("Missing session");
  const first=today.slice(0,7)+"-01";
  const [[sales, refunds], history, overrides] = await Promise.all([
    recentSales(token, first, today, true), historyFor(token,first,today).catch(()=>null),
    executeSupabaseRpcWithAuth("report_unit_costs_v1",{},token).catch(()=>null)
  ]);
  const variants=history?.length ? await readPages("product_variants",{
    select:"id,product_id,unit_cost,products!inner(name,archived_at)",
    archived_at:"is.null","products.archived_at":"is.null",order:"id.asc"
  },token).catch(()=>null) : [];
  return retailProfit(posProfit(sales, refunds, overrides),history,variants,overrides);
}

// Only unambiguous catalog names and the owner's confirmed alias.
// Amounts are extended sales, while unit cost must be multiplied by quantity.
function reportingCost(variant,overrides) {
  if(!variant) return null;
  const cost=variant.unit_cost;
  return cost==null || Number(cost)===0 ? overrides?.[variant.id] ?? cost : cost;
}

// December import only. Unit costs in pesos, keyed by the historical label.
// Never change sale prices, the live catalog, or subsequent months.
const december2026Costs = new Map([
  ["EARRINGS 50", 10],
  ["CROPSHIRT PLAIN 280", 209],
  ["DENIM SHORT 430", 270],
  ["ACIDWASH CARGO PANTS 680", 380],
  ["BUCKETHAT 200", 100],
  ["CARGO DENIM PANTS 480", 330],
  ["LINING CROPSHIRT 349", 230],
  ["CHINO SHORTS 250", 150],
  ["PAPERBAG 35", 12],
  ["BEANNIEHAT 110", 60],
  ["PAPERBAG 15", 6],
  ["PAPERBAG 25", 10],
  ["CROPSHIRT 280", 209],
  ["BAGGY PANTS 649", 380],
]);

function retailProfit(pos,history,variants,overrides) {
  const label=value=>String(value||"").trim().toUpperCase().replace(/[ -]+/g," ");
  const catalog=new Map();
  for(const v of variants||[]){
    const name=label(v.products?.name);
    if(!name) continue;
    const cost=Math.round(Number(reportingCost(v,overrides))*100);
    const prev=catalog.get(name);
    const conflict=prev && (prev.id!==v.product_id || prev.cost!==cost);
    catalog.set(name,{id:v.product_id,cost:conflict || !Number.isSafeInteger(cost) || cost<=0 ? null : cost});
  }
  const unmatched=new Map();
  let teeUnits=0;
  let imported=0, matched=0, costs=0, units=0, provisional=0;
  for(const row of history||[]){
    const amount=Math.round(row.total*100);
    imported+=amount;
    provisional+=row.provisional||0;
    const name=label(row.item);
    const historical = row.dateKey?.startsWith("2026-12-") ? december2026Costs.get(name) : undefined;
    const cost=historical !== undefined ? historical * 100 : catalog.get(name==="BOXTEE 490"?"TRRY 490":name)?.cost;
    if(!cost || !Number.isSafeInteger(row.qty) || row.qty<=0) {
      unmatched.set(name,(unmatched.get(name)||0)+amount);
      continue;
    }
    if(name==="TRRY 280" && cost===13500) teeUnits+=row.qty;
    matched+=amount;
    costs+=cost*row.qty;
    units+=row.qty;
  }
  const net=Math.round(pos.net*100)+matched, cost=Math.round(pos.cost*100)+costs;
  const omitted=Math.round(pos.omitted*100)+imported-matched;
  return {...pos,net:net/100,cost:cost/100,gross:(net-cost)/100,margin:net>0?(net-cost)*100/net:null,
    total:history===null?null:(net+omitted)/100,omitted:omitted/100,
    units,provisional,imported:imported/100,matched:matched/100,historyCost:costs/100,
    teeUnits: teeUnits+pos.teeUnits,
    unmatched: [...unmatched].sort((a,b)=>b[1]-a[1]).map(([name,cents])=>({name,amount:cents/100})),
    catalogMissing:variants===null};
}

export function posProfit(sales,refunds,overrides) {
  const cents=v=>{
    const n=Math.round(Number(v)*100);
    if(v==null||v===""||!Number.isSafeInteger(n)||n<0)throw Error("Invalid amount");
    return n;
  };
  const gaps=new Map();
  let revenue=0,cost=0,covered=0,excluded=0,omitted=0,returns=0,teeUnits=0;
  function omit(line,value){
    const name=line?.product_name_snapshot||"Unallocated adjustment";
    gaps.set(name,(gaps.get(name)||0)+value);
    omitted+=value;
  }
  for(const sale of sales){
    if(String(sale.status).toUpperCase()!=="COMPLETED"||sale.archived_at)continue;
    const lines=sale.sale_lines||[];
    if(!lines.length||lines.reduce((n,l)=>n+cents(l.line_total),0)!==cents(sale.total))
      throw Error("Check sale detail");
    for(const line of lines){
      const qty=Number(line.quantity),unit=reportingCost(line.product_variants,overrides);
      if(!Number.isSafeInteger(qty)||qty<=0)throw Error("Invalid quantity");
      if(!(Number(unit)>0)){excluded++;omit(line,cents(line.line_total));continue}
      covered++;revenue+=cents(line.line_total);cost+=qty*cents(unit);
      if(/^TRRY[ -]+280$/i.test(String(line.product_name_snapshot).trim())&&cents(unit)===13500)teeUnits+=qty;
    }
  }
  for(const refund of refunds){
    const amount=cents(refund.amount);
    const splits=[refund.sale_returns].flat().filter(Boolean).flatMap(r=>r.sale_return_lines||[]);
    if(!splits.length||splits.reduce((n,l)=>n+cents(l.line_refund_total),0)!==amount)
      throw Error("Return allocation needs review");
    for(const split of splits){
      const line=split.sale_lines,value=cents(split.line_refund_total);
      if(!line)throw Error("Missing original return line");
      if(Number(reportingCost(line.product_variants,overrides))>0)returns+=value;
      else omit(line,-value);
    }
  }
  const net=revenue-returns,gross=net-cost;
  return {net:net/100,cost:cost/100,gross:gross/100,returns:returns/100,teeUnits,
    margin:net>0?gross*100/net:null,covered,excluded,omitted:omitted/100,missing:[...gaps.keys()],
    gaps:[...gaps].map(([name,value])=>({name,amount:value/100}))};
}
