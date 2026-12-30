import { placementRecord, openCosting } from "./placementCosting.js";
import { buildProductionSlip, openProductionSlip } from "./productionJobSlip.js";
import { productionDepositMet, depositCents } from "./shared/nativeOrderStatus.js";
const INQUIRY_MOBILE_V2_CSS = '\n/* TRRY Inquiries Mobile V2. Existing desktop styling and action hooks remain authoritative. */\n.mvp-inquiries-page .mvp-quote-card-editor{display:none}\n@media (max-width:640px){\n  .mvp-inquiries-page .mvp-drawer.inquiry.locked{width:100vw;max-width:100vw;height:100vh;height:100dvh;max-height:100dvh}\n  .mvp-inquiries-page .mvp-drawer.inquiry.locked .mvp-inquiry-locked-header{min-height:0;padding:calc(10px + env(safe-area-inset-top,0px)) 56px 10px 14px;gap:5px}\n  .mvp-inquiries-page .mvp-drawer.inquiry.locked .mvp-locked-close{top:calc(5px + env(safe-area-inset-top,0px));right:8px;width:44px;height:44px}\n  .mvp-inquiries-page .mvp-inquiry-number-row h2{font-size:19px;overflow-wrap:anywhere;min-width:0}\n  .mvp-inquiries-page .mvp-drawer.inquiry.locked .mvp-inquiry-number-row .mvp-copy{min-height:36px;padding:0 8px}\n  .mvp-inquiries-page .mvp-inquiry-customer{font-size:15px;overflow-wrap:anywhere}\n  .mvp-inquiries-page .mvp-inquiry-meta{gap:4px;flex-wrap:wrap;overflow-wrap:anywhere;font-size:11px}\n  .mvp-inquiries-page .mvp-inquiry-tabs{height:44px;margin:0 12px}\n  .mvp-inquiries-page .mvp-drawer.inquiry.locked .mvp-inquiry-tabs button{min-height:44px;font-size:11px;padding:0 1px}\n  .mvp-inquiries-page .mvp-inquiry-tab-panels{min-width:0;padding:10px 12px 14px;overflow-x:hidden;overscroll-behavior:contain}\n  .mvp-inquiries-page .mvp-inquiry-tab-panel,.mvp-inquiries-page .mvp-quotation-create-card,.mvp-inquiries-page .mvp-workflow-panel{min-width:0;max-width:100%;box-sizing:border-box}\n  .mvp-inquiries-page .mvp-quotation-create-grid{grid-template-columns:minmax(0,1fr);gap:10px}\n  .mvp-inquiries-page .mvp-drawer.inquiry.locked :is(input,select,textarea):not([type=checkbox]):not([type=radio]){box-sizing:border-box;width:100%;min-width:0;max-width:100%;font-size:16px;min-height:44px}\n  .mvp-inquiries-page .mvp-drawer.inquiry.locked input[type=date]{display:block;appearance:none;-webkit-appearance:none;text-align:left}\n  .mvp-inquiries-page .mvp-drawer.inquiry.locked input[type=date]::-webkit-date-and-time-value{text-align:left;min-width:0;margin:0}\n  .mvp-inquiries-page .mvp-drawer.inquiry.locked input[type=date]::-webkit-datetime-edit{padding:0;min-width:0}\n  .mvp-inquiries-page .mvp-drawer.inquiry.locked .mvp-inquiry-action-bar{display:grid;grid-template-columns:minmax(0,1fr);min-height:0;padding:8px 12px calc(8px + env(safe-area-inset-bottom,0px));gap:5px}\n  .mvp-inquiries-page .mvp-drawer.inquiry.locked .mvp-inquiry-action-bar .mvp-action-primary{min-height:44px;min-width:0;width:100%;white-space:normal;line-height:1.25;padding:8px 10px}\n  .mvp-inquiries-page .mvp-drawer.inquiry.locked .mvp-quotation-create-actions{gap:8px;padding-top:10px}\n  .mvp-inquiries-page .mvp-quotation-create-actions button{min-height:44px;white-space:normal}\n  .mvp-inquiries-page .mvp-quote-card-editor,.mvp-inquiries-page [data-quote-lines]{display:grid;gap:8px}\n  .mvp-inquiries-page .mvp-quote-card-editor[hidden],.mvp-inquiries-page [data-quote-card-mode="on"] [data-quote-raw]{display:none!important}\n  .mvp-inquiries-page .mvp-quote-card{display:grid;gap:8px;border:1px solid var(--trry-border,#dbe0e8);border-radius:8px;padding:10px;background:#fff;min-width:0}\n  .mvp-inquiries-page .mvp-quote-card label{display:grid;gap:4px;min-width:0;font-size:12px}\n  .mvp-inquiries-page .mvp-quote-card input,.mvp-inquiries-page .mvp-quote-card select{border:1px solid #dbe0e8;border-radius:6px;padding:8px;background:white;color:inherit;font-family:inherit}\n  .mvp-inquiries-page .mvp-quote-card-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}\n  .mvp-inquiries-page .mvp-quote-card-row>label:last-child{grid-column:1/-1}\n  .mvp-inquiries-page .mvp-quote-card-top,.mvp-inquiries-page .mvp-quote-card-subtotal{display:flex;justify-content:space-between;align-items:center;gap:8px;min-width:0}\n  .mvp-inquiries-page .mvp-quote-card-subtotal{padding-top:8px;border-top:1px solid #e7e9ec}\n  .mvp-inquiries-page .mvp-quote-card-editor button{min-height:44px;white-space:normal}\n  .mvp-inquiries-page .mvp-quote-card-remove{min-width:44px;color:var(--trry-text-secondary);border:0;background:transparent}\n  .mvp-inquiries-page .mvp-quote-card-tools{display:flex;gap:6px;flex-wrap:wrap}\n  .mvp-inquiries-page .mvp-quote-card-tools button{flex:1 1 auto}\n  .mvp-inquiries-page .mvp-quote-card-error{font-size:12px;color:var(--trry-destructive,#d92d20);margin:0;overflow-wrap:anywhere}\n  .mvp-inquiries-page .mvp-quotation-head{display:none}\n  .mvp-inquiries-page .mvp-quotation-row{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;overflow-wrap:anywhere;border:1px solid var(--trry-border,#dbe0e8);border-radius:8px;padding:10px;margin:0 0 8px}\n  .mvp-inquiries-page .mvp-quotation-row>div{grid-column:1/-1}\n  .mvp-inquiries-page .mvp-quotation-row>span{min-width:0;text-align:left}\n  .mvp-inquiries-page .mvp-quotation-row>[data-quote-col]::before{content:attr(data-quote-col);display:block;color:var(--trry-text-secondary);font-size:10px;font-weight:500;margin-bottom:4px}\n  .mvp-inquiries-page .mvp-internal-controls{min-width:0;grid-template-columns:minmax(0,1fr)}\n  .mvp-inquiries-page .mvp-internal-controls button,.mvp-inquiries-page .mvp-record-follow button{min-height:44px}\n  .mvp-inquiries-page .mvp-inquiry-followup-disclosure summary{cursor:pointer;min-height:44px;padding:10px 0;font-weight:600}\n  #manualConsent input[type=date]{width:100%;min-width:0;max-width:100%;box-sizing:border-box;appearance:none;-webkit-appearance:none;font-size:16px}\n}\n';

const INQUIRY_GUIDED_CSS = '\n.mvp-inquiries-page .mvp-guided-next{margin:0 14px 10px;padding:10px 12px;border:1px solid var(--trry-border,#deded6);border-radius:7px;background:#fff;min-width:0;overflow-wrap:anywhere}\n.mvp-inquiries-page .mvp-guided-next>p{margin:0 0 7px;font-size:12px;color:var(--trry-text-secondary,#68706b)}\n.mvp-inquiries-page .mvp-guided-next>div{display:grid;gap:2px;padding:8px 10px;background:#f4f7e9;border-radius:5px}\n.mvp-inquiries-page .mvp-guided-next small{font-size:10px;color:var(--trry-text-secondary,#68706b);font-weight:600}\n.mvp-inquiries-page .mvp-guided-next strong{font-size:14px}.mvp-inquiries-page .mvp-guided-next span{font-size:11px;color:var(--trry-text-secondary,#68706b)}\n.mvp-inquiries-page .mvp-guided-sections{display:none}.mvp-inquiries-page .mvp-guided-card-action{display:flex;justify-content:space-between;align-items:center;font-size:12px;gap:6px;padding:9px 0 0;border-top:1px solid var(--trry-border,#deded6);margin-top:8px}\n.mvp-inquiries-page .mvp-guided-quote-link{width:100%;margin-top:10px;min-height:44px}\n@media(max-width:640px){.mvp-inquiries-page .mvp-drawer.inquiry.locked .mvp-inquiry-tabs{display:none!important}.mvp-inquiries-page .mvp-guided-sections{display:grid;gap:4px;margin:0 12px 7px;font-size:11px;font-weight:600;min-width:0}.mvp-inquiries-page .mvp-guided-sections select{border:1px solid var(--trry-border,#deded6);background:#fff;border-radius:6px;padding:7px 10px;color:inherit}.mvp-inquiries-page .mvp-guided-next{margin:0 12px 8px;padding:8px}.mvp-inquiries-page .mvp-guided-next>div{padding:7px 8px}.mvp-inquiries-page .mvp-guided-next>p{margin-bottom:5px}.mvp-inquiries-page .mvp-guided-next strong{font-size:13px}.mvp-inquiries-page .mvp-guided-next span{font-size:11px}.mvp-inquiries-page .mvp-drawer.inquiry.locked .mvp-inquiry-action-bar small{display:none}.mvp-inquiries-page .mvp-drawer.inquiry.locked .mvp-inquiry-action-bar .mvp-action-primary{min-height:44px}}\n';

const INQUIRY_OVERVIEW_CSS = "\n.inquiry-overview-v3{--iv3-ink:#0f1115;--iv3-muted:#697386;--iv3-border:#e2ddd2;--iv3-soft:#f4f5f7;--iv3-lime:#9cff00;--iv3-green:#17945a;--iv3-orange:#c86a08;--iv3-danger:#e83a59;background:#f6f4ef;color:var(--iv3-ink);font-family:Inter,ui-sans-serif,system-ui,sans-serif}\n.inquiry-overview-v3 .mvp-inquiry-dashboard-header{min-height:84px;padding-bottom:2px;align-items:flex-end}\n.inquiry-overview-v3 .mvp-inquiry-dashboard-header h1{font-size:31px;letter-spacing:-.03em;line-height:1.05;color:var(--iv3-ink)}\n.inquiry-overview-v3 .mvp-inquiry-dashboard-header p{font-size:13px;color:var(--iv3-muted)}\n.inquiry-overview-v3 .mvp-inquiry-kpi{border:1px solid var(--iv3-border);border-radius:10px;background:#fff;min-height:112px;padding:16px 17px 14px}\n.inquiry-overview-v3 .mvp-inquiry-kpi.active{border-color:#8dbb42;box-shadow:inset 0 0 0 1px #8dbb42}\n.inquiry-overview-v3 .mvp-inquiry-kpi-copy small{font-size:10px;color:#60708a;font-weight:800}\n.inquiry-overview-v3 .mvp-inquiry-kpi-copy strong{font-size:27px;letter-spacing:-.025em}\n.inquiry-overview-v3 .mvp-inquiry-kpi-copy em{font-size:10px;color:#6f7b8d}\n.inquiry-overview-v3 .mvp-table-wrap{border:1px solid var(--iv3-border);border-radius:10px;background:#fff}\n.inquiry-overview-v3 .mvp-table.inquiry{min-width:850px!important}\n.inquiry-overview-v3 .mvp-table.inquiry .mvp-table-head,.inquiry-overview-v3 .mvp-table.inquiry .mvp-table-row{grid-template-columns:minmax(145px,1.2fr) minmax(145px,1.2fr) minmax(85px,.65fr) minmax(98px,.8fr) minmax(135px,.9fr) minmax(135px,1fr)!important;gap:10px}\n.inquiry-overview-v3 .iv3-table-stack{display:grid;gap:4px;min-width:0;overflow-wrap:anywhere}.inquiry-overview-v3 .iv3-table-stack small{font-size:11px;color:var(--iv3-muted)}.inquiry-overview-v3 .iv3-amount{font-size:13px}.inquiry-overview-v3 .iv3-table-stack .mvp-copy{justify-self:start;max-width:100%}.inquiry-overview-v3 .mvp-inquiry-action-cell button{white-space:normal!important;text-align:left;min-height:36px}\n.inquiry-overview-v3 .mvp-drawer.inquiry.locked{width:min(520px,100vw)!important;max-width:100vw!important;height:100vh!important;height:100dvh!important;display:flex!important;flex-direction:column!important;background:#f6f4ef!important;border-left:1px solid var(--iv3-border);overflow:hidden!important}\n.inquiry-overview-v3 .mvp-drawer.inquiry.locked .mvp-drawer-body{flex:1 1 auto!important;min-height:0!important;overflow:auto!important;overscroll-behavior:contain;overflow-x:hidden!important;padding:0!important}\n.inquiry-overview-v3 .mvp-drawer.inquiry.locked .mvp-drawer-footer{flex:0 0 auto!important;background:#fff!important;border-top:1px solid var(--iv3-border);padding:0!important}\n.inquiry-overview-v3 .iv3-shell{display:block!important;min-width:0;min-height:0!important;height:auto!important;overflow:visible!important}\n.inquiry-overview-v3 .iv3-header{background:#fff!important;padding:14px 58px 12px 16px!important;border-bottom:1px solid var(--iv3-border);margin:0!important;min-width:0}\n.inquiry-overview-v3 .iv3-header h2{font-size:22px!important;letter-spacing:-.025em;line-height:1.18!important;overflow-wrap:anywhere;margin:0!important;color:var(--iv3-ink)}\n.inquiry-overview-v3 .iv3-header .mvp-inquiry-meta{display:flex!important;gap:4px;flex-wrap:wrap;font-size:11px!important;margin-top:5px!important;overflow-wrap:anywhere}\n.inquiry-overview-v3 .iv3-identifiers{display:flex;align-items:center;flex-wrap:wrap;gap:7px;margin-top:8px;min-width:0}.inquiry-overview-v3 .iv3-code{font-size:11px;font-weight:650;color:var(--iv3-muted);overflow-wrap:anywhere}.inquiry-overview-v3 .iv3-identifiers .mvp-copy{min-height:30px!important;font-size:10px!important;padding:5px 8px!important}.inquiry-overview-v3 .iv3-identity{display:block;font-size:10px;margin-top:5px;color:var(--iv3-muted)}.inquiry-overview-v3 .iv3-identity.linked{color:var(--iv3-green)}\n.inquiry-overview-v3 .mvp-drawer.inquiry.locked .mvp-locked-close{right:10px!important;top:10px!important;width:42px!important;height:42px!important;border-radius:7px;background:var(--iv3-soft);color:var(--iv3-ink);font-size:18px}\n.inquiry-overview-v3 .iv3-content{display:grid;gap:10px;padding:12px 16px 20px;min-width:0;background:#f6f4ef}\n.inquiry-overview-v3 .iv3-card,.inquiry-overview-v3 .iv3-disclosure{border:1px solid var(--iv3-border);border-radius:10px;background:#fff;min-width:0}\n.inquiry-overview-v3 .iv3-card{padding:14px 15px;overflow-wrap:anywhere}\n.inquiry-overview-v3 .iv3-kicker{display:flex;align-items:center;gap:6px;font-size:10px;color:#60708a;font-weight:800}.inquiry-overview-v3 .iv3-kicker i{width:7px;height:7px;border-radius:50%;background:var(--iv3-green)}\n.inquiry-overview-v3 .iv3-next h3{font-size:19px!important;font-weight:700;letter-spacing:-.025em;margin:7px 0 0!important;line-height:1.25!important}.inquiry-overview-v3 .iv3-next p,.inquiry-overview-v3 .iv3-request p{font-size:12px;color:var(--iv3-muted);margin:6px 0 0;line-height:1.45}\n.inquiry-overview-v3 .iv3-journey{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-top:14px}.inquiry-overview-v3 .iv3-step{display:grid;gap:5px;min-width:0}.inquiry-overview-v3 .iv3-step>span{height:5px;border-radius:4px;background:#e9e9e5}.inquiry-overview-v3 .iv3-step small{font-size:10px;color:var(--iv3-muted);font-weight:600}.inquiry-overview-v3 .iv3-step.done>span{background:var(--iv3-green)}.inquiry-overview-v3 .iv3-step.done small{color:var(--iv3-green)}.inquiry-overview-v3 .iv3-step.current>span{background:var(--iv3-lime)}.inquiry-overview-v3 .iv3-step.current small{color:var(--iv3-ink);font-weight:750}\n.inquiry-overview-v3 .iv3-request h3{font-size:15px!important;margin:0 0 5px!important}.inquiry-overview-v3 .iv3-request-title{font-size:14px;display:block;line-height:1.4}.inquiry-overview-v3 .iv3-request-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}.inquiry-overview-v3 .iv3-request-grid>div{background:var(--iv3-soft);padding:9px 10px;border-radius:7px;min-width:0}.inquiry-overview-v3 .iv3-request-grid small{display:block;font-size:10px;color:var(--iv3-muted);font-weight:600}.inquiry-overview-v3 .iv3-request-grid b{display:block;font-size:13px;margin-top:3px;overflow-wrap:anywhere}\n.inquiry-overview-v3 .iv3-accordion{display:grid!important;gap:9px;padding:0!important;margin:0!important;height:auto!important;overflow:visible!important;min-width:0}\n.inquiry-overview-v3 .iv3-disclosure{padding:0 12px;overflow:hidden}.inquiry-overview-v3 .iv3-disclosure>summary{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px;cursor:pointer;list-style:none;font-size:12px;font-weight:650;color:var(--iv3-ink)}.inquiry-overview-v3 .iv3-disclosure>summary::-webkit-details-marker{display:none}.inquiry-overview-v3 .iv3-chevron{border-right:1.5px solid var(--iv3-muted);border-bottom:1.5px solid var(--iv3-muted);width:7px;height:7px;transform:rotate(45deg);margin-right:3px}.inquiry-overview-v3 .iv3-disclosure[open] .iv3-chevron{transform:rotate(225deg)}.inquiry-overview-v3 .iv3-panel{min-width:0!important;max-width:100%!important;border-top:1px solid var(--iv3-border);padding:10px 0 12px!important;overflow:visible!important}.inquiry-overview-v3 .iv3-panel[hidden]{display:none!important}\n.inquiry-overview-v3 .iv3-panel .mvp-inquiry-core-content,.inquiry-overview-v3 .iv3-panel .mvp-quotation-panel{padding:0!important;min-width:0;max-width:100%;background:#fff!important;border:0!important}.inquiry-overview-v3 .iv3-panel .mvp-inquiry-core-content>h3{font-size:12px!important}\n.inquiry-overview-v3 .iv3-panel input,.inquiry-overview-v3 .iv3-panel select,.inquiry-overview-v3 .iv3-panel textarea{min-width:0;max-width:100%;box-sizing:border-box}\n.inquiry-overview-v3 .mvp-drawer.inquiry.locked .mvp-inquiry-action-bar{padding:11px 16px max(11px,env(safe-area-inset-bottom))!important;display:grid!important;grid-template-columns:minmax(0,1fr)!important;min-height:0!important;gap:0!important;background:#fff}\n.inquiry-overview-v3 .mvp-drawer.inquiry.locked .mvp-inquiry-action-bar button{min-height:46px!important;width:100%!important;border-radius:7px!important;white-space:normal!important}\n.inquiry-overview-v3 .mvp-drawer.inquiry.locked .mvp-inquiry-action-bar .mvp-action-primary{background:#9cff00!important;border-color:#9cff00!important;color:#0f1115!important}\n.inquiry-overview-v3 .mvp-drawer.inquiry.locked .mvp-inquiry-action-bar small{display:none!important}\n.inquiry-overview-v3 .mvp-guided-card-action{background:#f4f5f7;padding:9px;border-radius:7px;display:flex;justify-content:space-between;gap:8px;margin-top:8px;font-size:12px}\n@media(max-width:1180px){.inquiry-overview-v3 .mvp-inquiry-kpi{min-height:90px;padding:12px}}\n@media(max-width:760px){.inquiry-overview-v3 .mvp-inquiry-dashboard-header{min-height:0;align-items:flex-start}.inquiry-overview-v3 .mvp-inquiry-dashboard-header h1{font-size:26px}.inquiry-overview-v3 .mvp-inquiry-kpi{min-height:80px;padding:10px}.inquiry-overview-v3 .mvp-inquiry-kpi-copy strong{font-size:24px}}\n@media(max-width:640px){.inquiry-overview-v3 .mvp-drawer.inquiry.locked{width:100vw!important;border-left:0}.inquiry-overview-v3 .iv3-header{padding:calc(9px + env(safe-area-inset-top)) 59px 9px max(12px,env(safe-area-inset-left))!important}.inquiry-overview-v3 .iv3-header h2{font-size:19px!important}.inquiry-overview-v3 .iv3-identifiers .mvp-copy{min-height:38px!important}.inquiry-overview-v3 .mvp-drawer.inquiry.locked .mvp-locked-close{top:calc(8px + env(safe-area-inset-top))!important;width:44px!important;height:44px!important}.inquiry-overview-v3 .iv3-content{padding:10px max(12px,env(safe-area-inset-right)) 12px max(12px,env(safe-area-inset-left));gap:8px}.inquiry-overview-v3 .iv3-card{padding:12px}.inquiry-overview-v3 .iv3-next h3{font-size:17px!important}.inquiry-overview-v3 .iv3-journey{margin-top:11px;gap:5px}.inquiry-overview-v3 .iv3-step small{font-size:9px}.inquiry-overview-v3 .iv3-request-grid>div{padding:8px 9px}.inquiry-overview-v3 .iv3-request-grid b{font-size:12px}.inquiry-overview-v3 .mvp-drawer.inquiry.locked .mvp-inquiry-action-bar{padding:8px 12px calc(8px + env(safe-area-inset-bottom))!important}.inquiry-overview-v3 .mvp-drawer.inquiry.locked .mvp-inquiry-action-bar button{min-height:48px!important}.inquiry-overview-v3 .iv3-panel input:not([type=checkbox]):not([type=radio]),.inquiry-overview-v3 .iv3-panel select,.inquiry-overview-v3 .iv3-panel textarea{font-size:16px!important;min-height:44px;max-width:100%;min-width:0}.inquiry-overview-v3 .mvp-table.inquiry{min-width:0!important}}\n/* Inquiry V3 table layout: isolate six-column list from legacy fixed-height table rules. */\n.inquiry-overview-v3 .mvp-table-wrap{height:auto!important;min-height:0!important;max-width:100%;width:100%;align-self:stretch;box-shadow:none}\n.inquiry-overview-v3 .mvp-table.inquiry .mvp-table-head,.inquiry-overview-v3 .mvp-table.inquiry .mvp-table-row{display:grid!important;align-items:center;grid-template-columns:minmax(160px,1.32fr) minmax(145px,1.1fr) minmax(78px,.64fr) minmax(105px,.75fr) minmax(155px,1fr) minmax(120px,.85fr)!important;padding:0 16px!important;column-gap:12px!important;box-sizing:border-box}\n.inquiry-overview-v3 .mvp-table.inquiry .mvp-table-head{height:auto!important;min-height:42px}\n.inquiry-overview-v3 .mvp-table.inquiry .mvp-table-row{height:auto!important;min-height:82px!important;max-height:none!important;padding-block:12px!important;grid-auto-rows:auto}\n.inquiry-overview-v3 .mvp-table.inquiry .mvp-table-head>*,.inquiry-overview-v3 .mvp-table.inquiry .mvp-table-row>*{display:flex!important;align-items:center;min-width:0;max-width:100%;padding:0!important;overflow:visible!important;white-space:normal!important;text-align:left;justify-content:flex-start;box-sizing:border-box}\n.inquiry-overview-v3 .mvp-table.inquiry .mvp-table-head>*{font-size:11px;line-height:1.35;letter-spacing:0;font-weight:650}\n.inquiry-overview-v3 .mvp-table.inquiry .mvp-table-row>.iv3-table-stack{display:flex!important;flex-direction:column;align-items:stretch;justify-content:center;gap:4px;line-height:1.35;overflow-wrap:anywhere}\n.inquiry-overview-v3 .iv3-table-stack .mvp-customer-cell,.inquiry-overview-v3 .iv3-table-stack .mvp-item-cell,.inquiry-overview-v3 .iv3-table-stack .mvp-request-cell{display:flex!important;flex-direction:column;align-items:flex-start;gap:3px;min-width:0;max-width:100%}\n.inquiry-overview-v3 .iv3-table-stack .mvp-customer-cell strong,.inquiry-overview-v3 .iv3-table-stack .mvp-item-cell strong{font-size:13px;line-height:1.35;white-space:normal;overflow-wrap:anywhere;font-weight:650}\n.inquiry-overview-v3 .iv3-table-stack small,.inquiry-overview-v3 .iv3-table-stack .mvp-customer-cell small,.inquiry-overview-v3 .iv3-table-stack .mvp-request-cell small{font-size:11px;line-height:1.35;white-space:normal;overflow-wrap:anywhere;color:var(--iv3-muted)}\n.inquiry-overview-v3 .iv3-table-stack .mvp-request-cell strong{font-size:10px;line-height:1.3;white-space:normal;color:var(--iv3-muted);font-weight:600}\n.inquiry-overview-v3 .iv3-table-stack .mvp-copy.iv3-code-copy{display:inline-flex!important;align-items:center;align-self:flex-start;gap:6px;min-height:24px;max-width:100%;padding:2px 0!important;text-align:left}\n.inquiry-overview-v3 .iv3-code-copy span{font-size:11px!important;font-weight:550!important;color:var(--iv3-muted)!important;line-height:1.3;white-space:normal;overflow-wrap:anywhere}\n.inquiry-overview-v3 .iv3-code-copy small{font-size:10px!important;line-height:1.2;color:#697386!important;text-transform:none!important;white-space:nowrap}\n.inquiry-overview-v3 .mvp-table.inquiry .mvp-table-row>.iv3-amount{font-size:13px;font-weight:650;color:var(--iv3-ink);font-variant-numeric:tabular-nums}\n.inquiry-overview-v3 .iv3-table-stack .mvp-owner-select-cell{display:flex!important;flex-direction:column;align-items:stretch;max-width:100%;min-width:0}\n.inquiry-overview-v3 .iv3-table-stack .mvp-owner-select-cell select{max-width:100%;min-width:0;width:100%;min-height:34px;font-size:12px}\n.inquiry-overview-v3 .mvp-table.inquiry .mvp-table-row>.mvp-inquiry-action-cell{justify-content:flex-end}\n.inquiry-overview-v3 .mvp-inquiry-action-cell button{max-width:100%;width:auto;min-width:0;font-size:12px;line-height:1.3;min-height:36px;padding:7px 10px}\n.inquiry-overview-v3 .mvp-inquiry-pagination{height:auto!important;min-height:56px;flex-wrap:wrap;gap:10px}\n.inquiry-overview-v3 .mvp-inquiry-pagination nav{flex-wrap:wrap;gap:5px;justify-content:flex-end}\n@media(min-width:769px){.inquiry-overview-v3 .mvp-table.inquiry{min-width:900px!important}.inquiry-overview-v3 .mvp-inquiry-dashboard-header{min-height:72px}.inquiry-overview-v3 .mvp-inquiry-kpi{min-height:96px;padding:14px}.inquiry-overview-v3 .mvp-table.inquiry .mvp-table-head>:last-child{justify-content:flex-end}}\n@media(max-width:768px){.inquiry-overview-v3 .mvp-table-wrap{display:none!important}.inquiry-overview-v3 .mvp-inquiry-card-list{display:grid!important;min-width:0}.inquiry-overview-v3 .mvp-inquiry-mobile-card{min-height:0;max-width:100%;overflow-wrap:anywhere}.inquiry-overview-v3 .mvp-inquiry-mobile-header>div,.inquiry-overview-v3 .mvp-inquiry-mobile-request,.inquiry-overview-v3 .mvp-inquiry-mobile-meta>*{min-width:0}.inquiry-overview-v3 .mvp-inquiry-pagination nav{justify-content:flex-start}}\n\n@media(max-width:1100px){\n.inquiry-overview-v3 .mvp-table-wrap{display:none!important}\n.inquiry-overview-v3 .mvp-inquiry-card-list{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;min-width:0}\n.inquiry-overview-v3 .mvp-inquiry-card-list>.mvp-inquiry-pagination{grid-column:1/-1}\n.inquiry-overview-v3 .mvp-inquiry-mobile-card{background:#fff;border:1px solid var(--iv3-border);border-radius:10px;display:grid;gap:8px;padding:12px;min-width:0}\n.inquiry-overview-v3 .mvp-inquiry-mobile-header,.inquiry-overview-v3 .mvp-inquiry-mobile-meta{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;min-width:0}\n.inquiry-overview-v3 .mvp-inquiry-mobile-header>div,.inquiry-overview-v3 .mvp-inquiry-mobile-meta>*{min-width:0}\n.inquiry-overview-v3 .mvp-inquiry-mobile-header>div{display:grid;gap:4px}\n.inquiry-overview-v3 .mvp-inquiry-mobile-request{display:grid;gap:4px;min-width:0}\n.inquiry-overview-v3 .mvp-inquiry-mobile-request>span,.inquiry-overview-v3 .mvp-inquiry-mobile-meta{font-size:12px;color:var(--iv3-muted)}\n}\n@media(max-width:768px){\n.inquiry-overview-v3 .mvp-inquiry-card-list{grid-template-columns:minmax(0,1fr)}\n.inquiry-overview-v3 .mvp-stage-cards.mvp-inquiry-kpi-strip{display:flex!important;gap:8px!important;overflow-x:auto!important;overscroll-behavior-inline:contain;scroll-snap-type:x proximity;padding:0 0 6px!important;margin:0!important}\n.inquiry-overview-v3 .mvp-inquiry-kpi{flex:0 0 142px!important;min-width:142px;min-height:72px!important;padding:10px!important;scroll-snap-align:start;gap:7px}\n.inquiry-overview-v3 .mvp-inquiry-kpi-icon{display:none!important}\n.inquiry-overview-v3 .mvp-inquiry-kpi-copy strong{font-size:22px}\n.inquiry-overview-v3 .mvp-filter-bar{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important;padding:10px!important}\n.inquiry-overview-v3 .mvp-filter-bar>*{min-width:0!important;max-width:100%}\n.inquiry-overview-v3 .mvp-filter-bar> :first-child{grid-column:1/-1}\n.inquiry-overview-v3 .mvp-filter-bar select,.inquiry-overview-v3 .mvp-filter-bar button{width:100%;min-height:40px}\n.inquiry-overview-v3 .mvp-inquiry-pagination{padding:10px!important}\n}\n\n.inquiry-overview-v3 .iv3-identifiers .mvp-copy.iv3-header-copy{display:inline-flex!important;align-items:center;justify-content:center;border:1px solid var(--iv3-border);background:#fff;min-height:32px!important;padding:6px 9px!important}\n.inquiry-overview-v3 .iv3-header-copy small{font-size:11px!important;color:var(--iv3-ink)!important;text-transform:none!important}\n.inquiry-overview-v3 .mvp-drawer.inquiry.locked .mvp-inquiry-action-bar button,.inquiry-overview-v3 .mvp-drawer.inquiry.locked .mvp-inquiry-action-bar button span{font-size:14px!important;font-weight:650!important;line-height:1.3!important}\n.inquiry-overview-v3 .iv3-panel .mvp-quotation-create-card,.inquiry-overview-v3 .iv3-panel .mvp-quotation-create-form{padding:0!important;margin:0!important;border:0!important;min-width:0;max-width:100%}\n.inquiry-overview-v3 .iv3-panel .mvp-quotation-create-form h3{margin:0!important}\n/* TRRY Overview visual reference (owner-supplied screenshot). */\n#root .inquiry-reference-ui{\n --iv3-ink:#181c21;--iv3-muted:#6a6e75;--iv3-border:#e4e6e7;--iv3-soft:#f4f6f8;--iv3-lime:#b8ff35;--iv3-green:#347342;--iv3-orange:#8d5a09;--iv3-danger:#ac3940;--ir-dark:#181c21;\n background:#f4f6f8!important;color:var(--iv3-ink)!important;font:400 14px/1.45 \"Inter Labels\",Arial,sans-serif;\n min-width:0;width:100%;min-height:0!important;padding:22px 26px 28px!important;gap:16px!important;\n}\n#root .inquiry-reference-ui :is(button,input,select,textarea){font-family:inherit}\n#root .inquiry-reference-ui .mvp-inquiry-dashboard-header{display:flex!important;align-items:center!important;justify-content:space-between;flex-wrap:wrap;gap:12px!important;min-height:0;padding:0!important}\n#root .inquiry-reference-ui .mvp-inquiry-dashboard-header h1{margin:0!important;font:700 18px/1.3 \"Inter Labels\",Arial,sans-serif!important;letter-spacing:-.025em!important;color:#181c21}\n#root .inquiry-reference-ui .ir-header-title{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}\n#root .inquiry-reference-ui .owner-inquiry-total{font-size:12px;color:#6a6e75;font-weight:400}\n#root .inquiry-reference-ui .mvp-inquiry-header-actions{display:flex!important;align-items:center!important;justify-content:flex-end;gap:8px;padding:0!important;margin-left:auto;width:auto}\n#root .inquiry-reference-ui .mvp-inquiry-new-action{display:inline-flex;align-items:center;justify-content:center;background:#181c21!important;color:white!important;border:1px solid #181c21!important;border-radius:8px!important;height:36px;min-height:36px!important;padding:0 15px!important;font:650 13px/34px \"Inter Labels\",Arial,sans-serif!important;white-space:nowrap;gap:7px}\n#root .inquiry-reference-ui .mvp-inquiry-new-action span{font-size:16px;line-height:1}\n#root .inquiry-reference-ui .ir-hero-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;min-width:0}\n#root .inquiry-reference-ui .ir-card{background:white;border:1px solid #e4e6e7;border-radius:14px;min-width:0;padding:20px 22px;box-shadow:none}\n#root .inquiry-reference-ui .ir-hero-grid>.ir-card{min-height:135px;display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;text-align:left}\n#root .inquiry-reference-ui .ir-card h2,#root .inquiry-reference-ui .ir-card .ir-card-title{margin:0;font:700 18px/1.3 \"Inter Labels\",Arial,sans-serif;letter-spacing:-.025em;color:inherit}\n#root .inquiry-reference-ui .ir-highlight{background:#b8ff35;border-color:#b8ff35;color:#181c21;cursor:pointer;transition:none}\n#root .inquiry-reference-ui .ir-highlight>strong{font:700 27px/1.25 \"Inter Labels\",Arial,sans-serif;letter-spacing:-.035em;margin-top:10px;color:#181c21}\n#root .inquiry-reference-ui .ir-highlight>small{margin-top:10px;font-size:13px;color:#181c21;font-weight:400}\n#root .inquiry-reference-ui .ir-highlight-title{display:flex;align-items:center;justify-content:space-between;gap:8px}\n#root .inquiry-reference-ui .ir-highlight-title svg{width:19px;height:19px;flex:0 0 19px}\n#root .inquiry-reference-ui .ir-attention{gap:9px}\n#root .inquiry-reference-ui .ir-attention-row{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;border:0;border-top:1px solid #e4e6e7;padding:8px 0 0;background:white;color:#181c21;text-align:left;font:400 13px/1.4 \"Inter Labels\",Arial,sans-serif}\n#root .inquiry-reference-ui .ir-attention-row b{display:inline-flex;align-items:center;justify-content:center;min-width:28px;min-height:28px;padding:2px 7px;background:#fff1d4;color:#8d5a09;border-radius:6px;font-size:16px;font-weight:700}\n#root .inquiry-reference-ui .ir-attention-row.overdue b{background:#fce8ea;color:#ac3940}\n#root .inquiry-reference-ui .ir-attention>small{color:#6a6e75;font-size:12px;line-height:1.3}\n#root .inquiry-reference-ui .ir-highlight:focus-visible,#root .inquiry-reference-ui .ir-attention-row:focus-visible,#root .inquiry-reference-ui .ir-status-chip:focus-visible{outline:2px solid #181c21;outline-offset:-2px}\n#root .inquiry-reference-ui .ir-highlight[aria-pressed=true]{box-shadow:inset 0 0 0 2px #181c21}\n#root .inquiry-reference-ui .ir-attention-row[aria-pressed=true]{font-weight:700}\n#root .inquiry-reference-ui .owner-inquiry-panel{display:grid;gap:0;min-width:0;overflow:hidden;border:1px solid #e4e6e7;border-radius:14px;background:#fff}\n#root .inquiry-reference-ui .owner-inquiry-panel-header{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:20px 22px 0}\n#root .inquiry-reference-ui .owner-inquiry-panel-header h2{margin:0;color:#181c21;font:700 18px/1.3 \"Inter Labels\",Arial,sans-serif;letter-spacing:-.025em}\n#root .inquiry-reference-ui .owner-inquiry-panel-header small{font-size:12px;color:#6a6e75}\n#root .inquiry-reference-ui .ir-status-filter{display:flex;align-items:center;gap:6px;padding:13px 22px 2px;min-width:0;overflow-x:auto;scrollbar-width:thin}\n#root .inquiry-reference-ui .ir-status-chip{display:inline-flex;align-items:center;gap:7px;min-height:34px;padding:4px 12px;background:#fff;border:1px solid #e4e6e7;border-radius:7px;color:#181c21;font-size:12px;white-space:nowrap}\n#root .inquiry-reference-ui .ir-status-chip b{color:#6a6e75;font-weight:600}\n#root .inquiry-reference-ui .ir-status-chip[aria-pressed=true]{background:#181c21;border-color:#181c21;color:#fff}\n#root .inquiry-reference-ui .ir-status-chip[aria-pressed=true] b{color:#fff}\n#root .inquiry-reference-ui .owner-inquiry-panel .mvp-filter-bar{margin:0!important;padding:12px 22px!important;border:0!important;border-bottom:1px solid #e4e6e7!important;border-radius:0!important;background:#fff!important;box-shadow:none!important;min-width:0}\n#root .inquiry-reference-ui .mvp-filter-bar :is(input,select,button){border-radius:7px!important;color:#181c21}\n#root .inquiry-reference-ui .owner-inquiry-panel .mvp-table-wrap{margin:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;scrollbar-gutter:auto}\n#root .inquiry-reference-ui .mvp-table.inquiry .mvp-table-head{background:#f4f6f8!important;border-color:#e4e6e7}\n#root .inquiry-reference-ui .mvp-table.inquiry .mvp-table-head>*{font:500 12px/1.3 \"Inter Labels\",Arial,sans-serif!important;color:#696e75;text-transform:none;letter-spacing:0}\n#root .inquiry-reference-ui .mvp-table.inquiry .mvp-table-row{padding-block:10px!important;min-height:76px!important;border-color:#e4e6e7}\n#root .inquiry-reference-ui .mvp-table.inquiry .mvp-table-row:hover{background:#f8f9fa}\n#root .inquiry-reference-ui .iv3-table-stack .mvp-customer-cell strong,#root .inquiry-reference-ui .iv3-table-stack .mvp-item-cell strong{font-size:14px;font-weight:600;line-height:1.4}\n#root .inquiry-reference-ui .iv3-table-stack small,#root .inquiry-reference-ui .iv3-table-stack .mvp-customer-cell small,#root .inquiry-reference-ui .iv3-table-stack .mvp-request-cell small{font-size:12px;color:#6a6e75}\n#root .inquiry-reference-ui .iv3-table-stack .mvp-request-cell strong,#root .inquiry-reference-ui .iv3-table-stack .mvp-copy span{color:#6a6e75!important;font-size:11px!important;font-weight:500!important}\n#root .inquiry-reference-ui .mvp-table.inquiry .mvp-table-row>.iv3-amount{font-size:14px;font-weight:650}\n#root .inquiry-reference-ui .mvp-inquiry-action-cell button{background:white;color:#181c21;border:1px solid #e4e6e7;border-radius:8px!important;font-size:12px;font-weight:650}\n#root .inquiry-reference-ui .mvp-inquiry-pagination{border-top:1px solid #e4e6e7}\n#root .inquiry-reference-ui :is(.mvp-status,.mvp-inquiry-status-pill).new{background:#f4f6f8;color:#5f656c;border-color:#e4e6e7}\n#root .inquiry-reference-ui :is(.mvp-status,.mvp-inquiry-status-pill).sent{background:#fff1d4;color:#8d5a09;border-color:#f8e7c4}\n#root .inquiry-reference-ui :is(.mvp-status,.mvp-inquiry-status-pill).approved{background:#e9f5e8;color:#347342;border-color:#e0eddf}\n#root .inquiry-reference-ui :is(.mvp-status,.mvp-inquiry-status-pill).lost{background:#fce8ea;color:#ac3940;border-color:#f4d9dc}\n#root .inquiry-reference-ui .mvp-inquiry-mobile-card{border:1px solid #e4e6e7;border-radius:12px;background:white}\n#root .inquiry-reference-ui .mvp-guided-card-action{background:#f4f6f8;border:1px solid #e4e6e7;color:#181c21;border-radius:7px}\n/* Side drawer uses the exact same canvas and visual primitives. */\n#root .inquiry-reference-ui .mvp-drawer.inquiry.locked{background:#f4f6f8!important;border-color:#e4e6e7!important}\n#root .inquiry-reference-ui .mvp-drawer.inquiry.locked .mvp-drawer-body{background:#f4f6f8!important}\n#root .inquiry-reference-ui .iv3-header{background:white!important;border-color:#e4e6e7;padding:16px 60px 13px 18px!important;min-height:0!important;height:auto!important;gap:5px!important}\n#root .inquiry-reference-ui .iv3-header h2{font:700 19px/1.3 \"Inter Labels\",Arial,sans-serif!important;letter-spacing:-.025em!important}\n#root .inquiry-reference-ui .iv3-header .mvp-inquiry-meta,#root .inquiry-reference-ui .iv3-code,#root .inquiry-reference-ui .iv3-identity{font-family:inherit;color:#6a6e75;font-size:12px!important}\n#root .inquiry-reference-ui .iv3-identity.linked{color:#347342}\n#root .inquiry-reference-ui .iv3-identifiers{margin-top:4px}\n#root .inquiry-reference-ui .iv3-identity{margin-top:2px}\n#root .inquiry-reference-ui .iv3-identifiers .mvp-copy{background:white;border-color:#e4e6e7;border-radius:7px;font-size:12px!important}\n#root .inquiry-reference-ui .mvp-drawer.inquiry.locked .mvp-locked-close{background:white!important;border:1px solid #e4e6e7!important;border-radius:8px}\n#root .inquiry-reference-ui .iv3-content{background:#f4f6f8;gap:12px;padding:16px 16px 20px}\n#root .inquiry-reference-ui .iv3-card{background:white;border:1px solid #e4e6e7;border-radius:14px;padding:17px 18px;box-shadow:none}\n#root .inquiry-reference-ui .iv3-kicker{color:#6a6e75;font-size:12px;text-transform:none;font-weight:500}\n#root .inquiry-reference-ui .iv3-kicker i{background:#b8ff35}\n#root .inquiry-reference-ui .iv3-next h3{font:700 18px/1.3 \"Inter Labels\",Arial,sans-serif!important;letter-spacing:-.025em}\n#root .inquiry-reference-ui .iv3-step>span{height:7px;background:#e4e6e7;border-radius:4px}\n#root .inquiry-reference-ui .iv3-step.current>span{background:#b8ff35}\n#root .inquiry-reference-ui .iv3-step.done>span{background:#347342}\n#root .inquiry-reference-ui .iv3-step small{font-size:11px;color:#6a6e75}\n#root .inquiry-reference-ui .iv3-request h3{font:700 18px/1.3 \"Inter Labels\",Arial,sans-serif!important;letter-spacing:-.025em}\n#root .inquiry-reference-ui .iv3-request-title{font-size:13px;font-weight:500;color:#6a6e75}\n#root .inquiry-reference-ui .iv3-request-grid{gap:0;background:#f4f6f8;border-radius:8px;overflow:hidden;margin-top:10px}\n#root .inquiry-reference-ui .iv3-request-grid>div{background:transparent;padding:10px;border-radius:0;border-bottom:1px solid #e4e6e7}\n#root .inquiry-reference-ui .iv3-request-grid>div:nth-child(2n){border-left:1px solid #e4e6e7}\n#root .inquiry-reference-ui .iv3-request-grid>div:nth-last-child(-n+2){border-bottom:0}\n#root .inquiry-reference-ui .iv3-request-grid small{font-size:12px;color:#6a6e75;font-weight:400}\n#root .inquiry-reference-ui .iv3-request-grid b{font-size:14px;line-height:1.35;font-weight:650;margin-top:4px}\n#root .inquiry-reference-ui .iv3-accordion{gap:0!important;border:1px solid #e4e6e7!important;border-radius:14px;background:#fff;overflow:hidden!important}\n#root .inquiry-reference-ui .iv3-disclosure{border:0;border-radius:0;padding:0 16px;border-bottom:1px solid #e4e6e7}\n#root .inquiry-reference-ui .iv3-disclosure:last-child{border-bottom:0}\n#root .inquiry-reference-ui .iv3-disclosure>summary{min-height:47px;font-size:14px;font-weight:500;color:#181c21}\n#root .inquiry-reference-ui .iv3-panel{border-color:#e4e6e7}\n#root .inquiry-reference-ui .mvp-drawer.inquiry.locked .mvp-inquiry-action-bar .mvp-action-primary{background:#181c21!important;border-color:#181c21!important;color:white!important;border-radius:8px!important}\n#root .inquiry-reference-ui .mvp-drawer.inquiry.locked .mvp-inquiry-action-bar .mvp-action-primary:disabled{background:#e4e6e7!important;border-color:#e4e6e7!important;color:#6a6e75!important}\n@media(max-width:1100px){#root .inquiry-reference-ui .owner-inquiry-panel .mvp-inquiry-card-list{grid-template-columns:repeat(2,minmax(0,1fr));padding:12px 18px!important;gap:12px}}\n@media(max-width:768px){\n #root .inquiry-reference-ui{padding:14px 12px calc(var(--mobile-bottom-nav-height,68px) + 16px)!important;gap:12px!important}\n #root .inquiry-reference-ui .mvp-inquiry-dashboard-header{gap:8px!important}\n #root .inquiry-reference-ui .mvp-inquiry-dashboard-header h1{font-size:18px!important}\n #root .inquiry-reference-ui .ir-header-title{gap:4px;flex-direction:column}\n #root .inquiry-reference-ui .mvp-inquiry-new-action{min-height:40px!important;padding:0 12px!important;font-size:12px!important}\n #root .inquiry-reference-ui .ir-hero-grid{gap:10px}\n #root .inquiry-reference-ui .ir-hero-grid>.ir-card{min-height:112px;padding:12px 11px;border-radius:12px}\n #root .inquiry-reference-ui .ir-card h2,#root .inquiry-reference-ui .ir-card .ir-card-title{font-size:14px}\n #root .inquiry-reference-ui .ir-highlight>strong{font-size:23px;margin-top:7px}\n #root .inquiry-reference-ui .ir-highlight>small,#root .inquiry-reference-ui .ir-attention>small{font-size:11px;margin-top:5px}\n #root .inquiry-reference-ui .ir-attention-row{font-size:11px;min-height:34px;padding-top:4px}\n #root .inquiry-reference-ui .ir-attention-row b{font-size:14px;min-height:24px;min-width:24px}\n #root .inquiry-reference-ui .owner-inquiry-panel{border-radius:12px}\n #root .inquiry-reference-ui .owner-inquiry-panel-header{padding:14px 12px 0}\n #root .inquiry-reference-ui .owner-inquiry-panel-header h2{font-size:17px}\n #root .inquiry-reference-ui .ir-status-filter{padding:10px 12px 2px;flex-wrap:wrap;overflow:visible}\n #root .inquiry-reference-ui .ir-status-chip{min-height:38px;padding:5px 9px}\n #root .inquiry-reference-ui .owner-inquiry-panel .mvp-filter-bar{padding:10px 12px!important}\n #root .inquiry-reference-ui .owner-inquiry-panel .mvp-inquiry-card-list{grid-template-columns:minmax(0,1fr);padding:10px 12px!important}\n #root .inquiry-reference-ui .iv3-header{padding:12px 58px 12px 14px!important}\n #root .inquiry-reference-ui .iv3-content{padding:12px 12px 16px;gap:10px}\n #root .inquiry-reference-ui .iv3-card{padding:14px;border-radius:12px}\n #root .inquiry-reference-ui .iv3-next h3,#root .inquiry-reference-ui .iv3-request h3{font-size:17px!important}\n #root .inquiry-reference-ui .iv3-step small{font-size:10px}\n #root .inquiry-reference-ui .iv3-accordion{border-radius:12px}\n}\n\n/* Inquiry list is an index; full operational details stay in the drawer. */\n#root .inquiry-reference-ui .mvp-table.inquiry .mvp-table-row{min-height:60px!important;padding-block:9px!important;align-items:center!important}\n#root .inquiry-reference-ui :is(.ir-list-customer,.ir-list-request,.ir-list-owner){min-width:0;display:grid!important;gap:3px;align-content:center}\n#root .inquiry-reference-ui :is(.ir-list-customer,.ir-list-request)>strong,#root .inquiry-reference-ui .ir-mobile-top>strong{display:block;min-width:0;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:\"Inter Labels\",Inter,Arial,sans-serif!important;font-size:14px;font-weight:500!important;line-height:1.4}\n#root .inquiry-reference-ui .ir-list-request>small{display:block;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:\"Inter Labels\",Inter,Arial,sans-serif!important;font-size:12px;line-height:1.35;color:#6a6e75;font-weight:400}\n#root .inquiry-reference-ui .ir-list-owner{justify-items:start;gap:3px}\n#root .inquiry-reference-ui .ir-list-owner .mvp-owner-select-cell{min-width:0;width:100%;max-width:220px}\n#root .inquiry-reference-ui .ir-list-owner select{width:100%;min-width:0;max-width:100%;text-overflow:ellipsis}\n#root .inquiry-reference-ui .ir-list-owner>.mvp-due{font-size:10px}\n#root .inquiry-reference-ui .ir-list-mobile{display:grid;gap:9px;padding:12px!important}\n#root .inquiry-reference-ui .ir-mobile-top,#root .inquiry-reference-ui .ir-mobile-request,#root .inquiry-reference-ui .ir-mobile-owner{display:flex;align-items:center;justify-content:space-between;min-width:0;gap:8px}\n#root .inquiry-reference-ui .ir-mobile-top>strong,#root .inquiry-reference-ui .ir-mobile-request>.ir-list-request,#root .inquiry-reference-ui .ir-mobile-owner>span:first-child{flex:1;min-width:0}\n#root .inquiry-reference-ui .ir-mobile-top>.mvp-status,#root .inquiry-reference-ui .ir-mobile-request>b{flex:0 0 auto;white-space:nowrap}\n#root .inquiry-reference-ui .ir-mobile-owner{font-size:12px;color:#6a6e75}\n#root .inquiry-reference-ui .ir-mobile-owner>span:first-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n#root .inquiry-reference-ui .ir-list-mobile .mvp-guided-card-action{margin:0!important;min-height:38px}\n";

const QUOTE_STAGES = {
  new: "NEW INQUIRY",
  sent: "QUOTE SENT",
  approved: "APPROVED",
  lost: "LOST",
};

const REQUEST_FIRST_CSS = `#root .inquiry-reference-ui .ir-brief{font:400 14px/1.4 "Inter Labels",Inter,Arial,sans-serif}
#root .inquiry-reference-ui .ir-brief .ir-kicker{font-size:12px;color:#505860;font-weight:500}
#root .inquiry-reference-ui .ir-brief h3{margin:5px 0 12px!important;overflow-wrap:anywhere}
#root .inquiry-reference-ui .ir-brief dl{margin:0}
#root .inquiry-reference-ui .ir-brief dl>div{display:grid;grid-template-columns:38% minmax(0,1fr);gap:10px;padding:7px 0;border-top:1px solid #e4e6e7}
#root .inquiry-reference-ui .ir-brief dt{color:#626970}
#root .inquiry-reference-ui .ir-brief dd{margin:0;font-weight:500;text-align:right}
#root .inquiry-reference-ui .ir-message{background:#f4f6f8;border-radius:8px;padding:10px 12px;margin-bottom:10px;white-space:pre-wrap;overflow-wrap:anywhere}
#root .inquiry-reference-ui .ir-message small{display:block;color:#626970;margin-bottom:4px}
#root .inquiry-reference-ui .ir-message>div{max-height:7em;overflow:auto}
#root .inquiry-reference-ui .ir-warning{padding:10px 12px;background:#fff4d9;color:#774807;border-radius:8px;margin-top:10px;font-size:13px}
#root .inquiry-reference-ui .ir-preview .mvp-artwork-access{padding:0!important;border:0!important;margin:0!important;display:block!important}
#root .inquiry-reference-ui .ir-preview .mvp-artwork-access :is(h3,strong){display:none!important}
#root .inquiry-reference-ui .ir-preview button,#root .inquiry-reference-ui .ir-complete button{width:100%;min-height:42px;background:#181c21;color:white;border:0;border-radius:8px;font:600 14px "Inter Labels",Arial,sans-serif;cursor:pointer}
#root .inquiry-reference-ui .ir-complete{display:grid;gap:12px;min-width:0}
#root .inquiry-reference-ui .ir-complete h3{margin:0;font-size:17px}
#root .inquiry-reference-ui .ir-complete label{display:grid;gap:5px;font-size:13px;min-width:0}
#root .inquiry-reference-ui .ir-complete input{box-sizing:border-box;width:100%;min-width:0;min-height:44px;font-size:16px;padding:8px;border-radius:8px;border:1px solid #ccd0d4}
#root .inquiry-reference-ui .ir-complete [role=alert]{color:#ac3940;margin:0}
/* One scroll area with the current task in view and its actions within reach. */
#root .mvp-drawer.inquiry.locked .ir-task-shell {
  display:flex!important; flex-direction:column; flex:1 1 auto; min-height:0; min-width:0; width:100%;
  padding:0!important; margin:0!important; border:0!important; background:transparent!important; overflow:hidden;
}
#root .ir-task-shell .mvp-drawer-body{flex:1 1 auto;min-height:0}
#root .ir-task-shell .iv3-header{padding:14px 60px 14px 16px!important}
#root .ir-task-shell .ir-contact{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;overflow-wrap:anywhere;font-size:12px;color:#5d646c}
#root .ir-task-shell .ir-contact span{max-width:100%}
#root .ir-task-shell .iv3-content{padding:12px 14px 18px;gap:10px;grid-template-columns:minmax(0,1fr)}
#root .ir-task-shell .iv3-card{padding:14px 16px;min-width:0}
#root .ir-task-shell .ir-brief h3{margin:3px 0 10px!important}
#root .ir-task-shell .ir-brief dl>div{padding:5px 0;font-size:13px}
#root .ir-task-shell .ir-brief .ir-preview button{background:white;color:#181c21;border:1px solid #dce0e4;border-radius:8px;min-height:40px;margin-top:5px;font-weight:600}
#root .ir-task-shell .ir-brief .ir-preview button svg{color:inherit}
#root .ir-task-shell .ir-brief .ir-preview .mvp-artwork-access>h3{display:none!important}
#root .ir-task-shell .ir-more{padding:0!important}
#root .ir-task-shell .ir-more>summary{
  list-style:none;display:flex!important;align-items:center;justify-content:space-between;
  font:500 14px/1.4 "Inter Labels",Arial,sans-serif!important;color:#181c21!important;letter-spacing:normal;text-transform:none;
  padding:14px 16px!important;cursor:pointer;min-height:46px;gap:8px;
}
#root .ir-task-shell .ir-more>summary::-webkit-details-marker{display:none}
#root .ir-task-shell .ir-more>summary::after{content:"";display:block;width:7px;height:7px;border:solid #59636f;border-width:0 1.5px 1.5px 0;transform:rotate(45deg);margin-right:4px}
#root .ir-task-shell .ir-more[open]>summary::after{transform:rotate(225deg)}
#root .ir-task-shell .ir-extra{padding:0 14px 14px;display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
#root .ir-task-shell .ir-extra>*{min-width:0;padding-top:12px;border-top:1px solid #e4e6e7}
#root .ir-task-shell .ir-extra :is(.mvp-inquiry-detail-value,.mvp-quotation-note){overflow-wrap:anywhere;white-space:pre-wrap}
#root .ir-task-shell .ir-extra .mvp-internal-controls{grid-template-columns:repeat(2,minmax(0,1fr))}
#root .ir-task-shell .ir-extra :is(.mvp-follow-presets,.mvp-follow-actions){flex-wrap:wrap;grid-column:1/-1}
#root .ir-task-shell .iv3-card :is(input,textarea,select){box-sizing:border-box;min-width:0;max-width:100%;width:100%;padding:8px 10px;border:1px solid #d5d9de;border-radius:8px;background:white;color:#181c21;min-height:40px;font:400 14px/1.35 "Inter Labels",Arial,sans-serif}
#root .ir-task-shell .iv3-card :is(input,textarea,select):focus{outline:2px solid #181c21;outline-offset:1px}
#root .ir-task-shell .iv3-card :is(input,textarea,select):disabled{background:#f4f6f8;color:#6a6e75}
#root .ir-task-shell :is(.ir-date,.ir-result,.ir-complete) label{display:grid;gap:5px;color:#505860;font-size:13px;min-width:0}
#root .ir-task-shell .ir-result label[hidden],#root .ir-task-shell .ir-result p:empty{display:none!important}
#root .ir-task-shell .ir-result p{margin:6px 0;color:#984600;font-size:13px}
#root .ir-task-shell .ir-result-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
#root .ir-task-shell .ir-result>.mvp-action-secondary{margin-top:10px}
#root .ir-task-shell :is(.ir-result,.mvp-quotation-create-form,.ir-complete) h3{font:650 17px/1.3 "Inter Labels",Arial,sans-serif;letter-spacing:-.02em;text-transform:none;color:#181c21;margin:0}
#root .ir-task-shell .ir-result h3{margin-bottom:10px}
#root .ir-task-shell .mvp-quotation-create-form{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;padding:0!important;min-width:0}
#root .ir-task-shell .mvp-quotation-create-grid{gap:10px}
#root .ir-task-shell .mvp-quotation-create-form textarea{min-height:60px;height:60px;resize:vertical}
#root .ir-task-shell .mvp-quote-card{padding:0;border:0;gap:6px}
#root .ir-task-shell .mvp-quote-card+.mvp-quote-card{padding-top:10px;border-top:1px solid #e4e6e7}
#root .ir-task-shell .mvp-quote-card-remove:disabled{display:none}
#root .ir-task-shell .mvp-quote-card-subtotal{font-size:13px;color:#505860}
#root .ir-task-shell .mvp-quote-card-tools button{font-size:12px;min-height:36px!important}
#root .ir-task-shell :is(.mvp-quote-card-tools,.ir-result,.mvp-inquiry-action-bar) .mvp-action-secondary{background:white!important;border:1px solid #d5d9de!important;border-radius:8px!important;color:#181c21!important}
#root .ir-task-shell>.ops-customer-action-message{flex:none;max-height:20vh;overflow:auto;font-size:13px;white-space:pre-wrap;padding:8px 16px;background:white;margin:0}
#root .ir-task-shell>.ops-customer-action-message.error{color:#a32727;background:#fff3f3}
#root .inquiry-reference-ui .mvp-drawer.inquiry.locked .ir-task-shell .mvp-inquiry-action-bar{display:grid!important;grid-template-columns:minmax(0,1fr);gap:8px;min-height:0!important;padding:10px 14px calc(10px + env(safe-area-inset-bottom,0px))!important}
#root .inquiry-reference-ui .mvp-drawer.inquiry.locked .ir-task-shell[data-task=quote] .mvp-inquiry-action-bar{grid-template-columns:minmax(0,2fr) minmax(0,3fr)!important}
#root .inquiry-reference-ui .mvp-drawer.inquiry.locked .ir-task-shell .mvp-inquiry-action-bar button{font:600 14px/1.25 "Inter Labels",Arial,sans-serif!important;display:flex!important;align-items:center;justify-content:center;width:100%!important;white-space:normal;min-width:0!important;min-height:46px!important;max-width:100%;padding:8px!important;text-transform:none}
@media(max-width:640px){
  #root .ir-task-shell .iv3-content{padding:10px;gap:10px}
  #root .ir-task-shell .iv3-card{padding:12px}
  #root .ir-task-shell .ir-extra .mvp-internal-controls{grid-template-columns:minmax(0,1fr)}
  #root .ir-task-shell .iv3-card :is(input,textarea,select){min-height:44px;font-size:16px}
  #root .ir-task-shell .ir-result-fields{grid-template-columns:minmax(0,1fr)}
  #root .ir-task-shell .mvp-quote-card-row{grid-template-columns:minmax(0,1fr) minmax(0,1.15fr) minmax(0,1.4fr);gap:6px}
  #root .ir-task-shell .mvp-quote-card-row>label:last-child{grid-column:auto}
  #root .ir-task-shell .mvp-quote-card-row :is(input,select){padding-inline:6px}
  #root .ir-task-shell .mvp-quote-card-row label{font-size:11px}
  #root .ir-task-shell .ir-extra .mvp-quotation-row{min-width:0;grid-template-columns:repeat(3,minmax(0,1fr))}
}
#root .inquiry-reference-ui .mvp-drawer.inquiry.locked .ir-task-shell .mvp-inquiry-action-bar{column-gap:10px!important}
#root .ir-task-shell .ir-more:not([open])>.ir-extra{display:none!important}
#root .ir-task-shell .ir-extra button,#root .ir-task-shell .ir-result>button{min-height:42px}
#root .ir-task-shell .ir-result>button{width:100%}
#root .ir-task-shell .ir-extra .mvp-inquiry-detail-value{max-width:100%;overflow-wrap:anywhere}
#root .ir-task-shell .mvp-quote-card-row label{align-content:end}

`;

const INQUIRY_QUEUES = [
  ["new", "NEW INQUIRY"],
  ["sent", "QUOTE SENT"],
  ["follow_due", "FOLLOW-UP DUE"],
  ["approved", "APPROVED"],
  ["lost", "LOST"],
];

const PRODUCTION_STAGES = [
  ["queued", "Queued"],
  ["printing", "Printing"],
  ["embroidery", "Embroidery"],
  ["screen_printing", "Screen Printing"],
  ["qc", "Quality Check"],
  ["ready", "Ready"],
  ["completed", "Completed"],
];

const ACTIVE_STAGES = ["printing", "embroidery", "screen_printing", "qc"];
const FIRST_PRODUCTION_STATIONS = ["printing", "embroidery", "screen_printing"];

export function createMvpDashboard({ costing, getAssignmentContext = () => ({ users: [], loadState: "idle", error: "" }) } = {}) {
  const state = {
    inquiryId: null,
    orderId: null,
    productionId: null,
    returnFocus: null,
    inquiry: { search: "", stage: "all", owner: "all", service: "all", due: "all", page: 1 },
    order: { search: "", status: "all", payment: "all", artwork: "all", due: "all", production: "all", owner: "all", page: 1, pageSize: 5 },
    production: { search: "", status: "all", staff: "all", method: "all", stage: "all", due: "all", blocker: "all", page: 1, pageSize: 5 },
    orderTab: "overview",
    orderReleaseId: null,
    orderReleaseError: "",
    orderReadinessAction: null,
    orderReadinessError: "",
    orderFulfillmentId: null,
    orderFulfillmentError: "",
    productionTab: "overview",
    inquiryMoreOpen: false,
    inquiryIntakeOpen: false,
    inquiryOwnerSaving: {},
    inquiryOwnerErrors: {},
  };

  const quoteStage = (item) => {
    const status = key(item.status);
    const quote = key(item.quoteStatus);
    if (["lost", "cancelled", "canceled"].includes(status)) return "lost";
    if (inquiryQuoteApproved(item) || quote === "approved") return "approved";
    if (item.quotePublishedAt || status === "sent" || status === "followup" || quote === "ready") return "sent";
    return "new";
  };

  const artworkLabel = (item) => {
    const value = key(item.artworkStatus);
    if (value === "approved") return "Artwork Approved";
    if (value === "approval_required") return "Customer Review";
    if (["submitted", "under_review", "revision_requested"].includes(value)) return "Internal Review";
    return "No Artwork";
  };

  const paymentLabel = (item) => {
    const value = key(item.paymentStatus);
    if (["confirmed", "paid", "full_payment_confirmed"].includes(value)) return "Paid";
    if (["down_payment_confirmed", "partially_paid"].includes(value)) return "Partially Paid";
    if (["proof_submitted", "under_review"].includes(value)) return "For Verification";
    if (value === "correction_required") return "Correction Required";
    if (["pay_at_shop", "payment_pending_at_shop"].includes(value)) return "Pay at Shop";
    if (["required", "awaiting_payment"].includes(value)) return "Payment Required";
    return "Not Yet Requested";
  };
  const productionStage = (item) => {
    const value = key(item.productionStage);
    if (PRODUCTION_STAGES.some(([stage]) => stage === value)) return value;
    if (value === "qc_finishing") return "qc";
    if (value === "ready_for_fulfillment") return "ready";
    if (value === "in_production") return stationFor(item);
    return "queued";
  };
  const nativeOrderStatus = (item) => key(item.orderStatus || item.nativeOrderStatus);
  const releasedNativeOrder = (item) => hasNativeOrderAuthority(item) && ["released", "completed"].includes(nativeOrderStatus(item));
  const displayProductionStage = (item) => (
    !productionStarted(item)
    && !["qc", "ready", "completed"].includes(productionStage(item))
  ) ? "queued" : productionStage(item);

  const hasNativeOrderAuthority = (item) => item?.sourceType === "native" && Boolean(item.nativeOrderId || item.orderReference || item.sourceInquiryId);
  const isInactiveInquiryStatus = (item) => ["lost", "cancelled", "canceled"].includes(key(item.status));
  const hasLegacyOrderCompatibility = (item) => item?.sourceType === "legacy" && key(item.status) === "won" && key(item.quoteStatus) === "approved" && hasExistingOrder(item);
  const confirmed = (item) => {
    if (isInactiveInquiryStatus(item)) return false;
    if (hasNativeOrderAuthority(item)) return true;
    return hasLegacyOrderCompatibility(item);
  };

  const inquiryQuoteApproved = (item) => {
    const status = key(item.status);
    if (["lost", "cancelled", "canceled"].includes(status)) return false;
    return status === "won" && key(item.quoteStatus) === "approved";
  };

  const blockedReason = (item) => {
    if (productionStage(item) !== "queued") return "";
    if (item.blockedReason) return item.blockedReason;
    const artwork = artworkLabel(item);
    if (artwork === "No Artwork") return "No artwork";
    if (artwork !== "Artwork Approved") return "Awaiting customer artwork approval";
    if (Number(item.quotedAmount || item.amountDue) > 0 && !paymentSatisfiesProductionGate(item)) return "Payment requirement not completed";
    return "";
  };

  const due = (item) => {
    if (productionStage(item) === "completed") return { key: "completed", label: "Completed" };
    if (!item.dueDate) return { key: "none", label: "No date" };
    const date = new Date(`${item.dueDate}T00:00:00`);
    const today = new Date(`${todayIso()}T00:00:00`);
    const days = Math.round((date - today) / 86400000);
    const label = date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    if (days < 0) return { key: "overdue", label: `${label} / Overdue` };
    if (days === 0) return { key: "today", label: `${label} / Due today` };
    if (days <= 7) return { key: "week", label: `${label} / ${days} day${days === 1 ? "" : "s"} left` };
    return { key: "future", label };
  };

  const product = (item) => item.productDesc || messageValue(item.message, ["Product", "Garment", "Item", "Inquiry / Product"]) || item.service || "Not set";
  const hasProductAndQuantity = (item) => Boolean(product(item) && product(item) !== "Not set" && serviceDisplay(item) !== "-" && !requestBasics(item).missing.some(([k])=>k==="qty"));
  const hasQuoteApproval = (item) => key(item.quoteStatus) === "approved" && amount(item.quotedAmount || item.amountDue) > 0 && Boolean(item.quoteApprovedAt || key(item.status) === "approved");
  const hasArtworkApproval = (item) => key(item.artworkStatus) === "approved";
  const hasAgreedDueDate = (item) => Boolean(item.dueDate);
  const hasActiveInquiryBlocker = (item) => key(item.artworkStatus) === "revision_requested" || Boolean(item.blockedReason);
  const inquiryReadinessRows = (item) => [
    { key: "product", label: "Product and quantity", ok: hasProductAndQuantity(item), detail: "Product/service and quantity captured" },
    { key: "quote", label: "Quotation approved", ok: hasQuoteApproval(item), detail: "Customer approval recorded" },
    { key: "artwork", label: "Artwork approved", ok: hasArtworkApproval(item), detail: "Canonical artwork_status is approved" },
    { key: "due_date", label: "Agreed due date", ok: hasAgreedDueDate(item), detail: "Operator-set agreed due date" },
    { key: "blocker", label: "No revision or explicit blocker", ok: !hasActiveInquiryBlocker(item), detail: "No active revision/blocker" },
  ];
  const inquiryOrderReadiness = (item) => {
    const rows = inquiryReadinessRows(item);
    return { rows, ready: rows.every((rowItem) => rowItem.ok), missing: rows.filter((rowItem) => !rowItem.ok).map((rowItem) => rowItem.label) };
  };
  const assignmentContext = () => {
    const context = getAssignmentContext() || {};
    const users = Array.isArray(context.users) ? context.users : [];
    const loadState = context.loadState === "ready" ? "success" : context.loadState || "idle";
    return { users, loadState, error: context.error || "" };
  };
  const assignmentUsers = () => assignmentContext().users;
  const findAssignmentUser = (userId) => assignmentUsers().find((user) => user.userId === userId);
  const assignmentName = (user) => user ? `${user.displayName || user.email} - ${roleLabel(user.role)}` : "";
  const activeLegacyMatch = (value) => assignmentUsers().find((user) => sameAssignmentLabel(value, user.displayName) || sameAssignmentLabel(value, user.email));
  const owner = (item) => assignmentDisplay({ userId: item.ownerUserId, legacy: item.owner || item.ownerId, empty: "Unassigned" });
  const assigned = (item) => assignmentDisplay({ userId: item.assignedUserId, legacy: assignmentLegacyValue(item), empty: "Not Yet Assigned" });
  const hasAssignedStaff = (item) => Boolean(
    (item.assignedUserId && findAssignmentUser(item.assignedUserId)) ||
    activeLegacyMatch(assignmentLegacyValue(item))
  );
  const stageLabel = (value) => PRODUCTION_STAGES.find(([stage]) => stage === value)?.[1] || "Queued";
  const stageActionLabel = (value) => stageLabel(value).toUpperCase();
  const query = (name) => new URLSearchParams(window.location.search).get(name) || "";

  function assignmentDisplay({ userId, legacy, empty }) {
    if (userId) return assignmentName(findAssignmentUser(userId)) || "Inactive user (historical)";
    const legacyText = String(legacy || "").trim();
    if (!legacyText) return empty;
    return assignmentName(activeLegacyMatch(legacyText)) || "Inactive user (historical)";
  }

  function assignmentSelectOptions(currentUserId, legacyValue, emptyLabel) {
    const context = assignmentContext();
    if (context.loadState === "loading") return `<option value="">Loading team members...</option>`;
    const rows = [[emptyLabel, ""]];
    const currentUser = currentUserId ? findAssignmentUser(currentUserId) : activeLegacyMatch(legacyValue);
    const legacyText = String(legacyValue || "").trim();
    if ((currentUserId || legacyText) && !currentUser) rows.push(["Inactive user (historical)", "__legacy__"]);
    assignmentUsers().forEach((user) => rows.push([assignmentName(user), user.userId]));
    return rows.map(([label, value]) => `<option value="${html(value)}" ${currentUser?.userId === value || (!currentUser && !currentUserId && !legacyText && value === "") || (!currentUser && (currentUserId || legacyText) && value === "__legacy__") ? "selected" : ""}>${html(label)}</option>`).join("");
  }

  function assignmentLegacyValue(item) {
    const explicit = String(item?.assignedStaff || "").trim();
    if (explicit) return explicit;
    const fallback = String(item?.assigned || "").trim();
    return ["unassigned", "not yet assigned", "not assigned"].includes(fallback.toLowerCase()) ? "" : fallback;
  }

  function assignmentNotice() {
    const context = assignmentContext();
    if (context.loadState === "error") return `<p class="mvp-inline-error">${html(context.error || "Unable to load team members.")}</p>`;
    if (context.loadState === "loading") return `<p class="mvp-inline-note">Loading team members...</p>`;
    if (!assignmentUsers().length) return `<p class="mvp-inline-error">No active admin users are available for assignment.</p>`;
    return "";
  }

  function assignmentControlsDisabled() {
    const context = assignmentContext();
    return context.loadState === "loading" || context.loadState === "error" || !assignmentUsers().length;
  }

  function inquiryOwnerSelectCell(item) {
    const id = item.id;
    const context = assignmentContext();
    const isSaving = Boolean(state.inquiryOwnerSaving[id]);
    const disabled = assignmentControlsDisabled() || isSaving;
    const error = state.inquiryOwnerErrors[id] || "";
    const currentValue = assignmentSelectedValue(item.ownerUserId, item.owner || item.ownerId);
    const help = isSaving
      ? `<small class="mvp-owner-save-state">Saving...</small>`
      : context.loadState === "loading"
        ? `<small class="mvp-owner-save-state">Loading team members...</small>`
        : context.loadState === "error"
          ? `<small class="mvp-owner-fallback-note" title="${html(context.error || "Unable to load team members.")}">Team unavailable</small>`
          : error
            ? `<small class="mvp-inline-error">${html(error)}</small>`
            : "";
    return `<span class="mvp-owner-select-cell" data-mvp-owner-cell="${html(id)}"><select aria-label="Inquiry owner for ${html(id)}" data-mvp-inline-inquiry-owner="${html(id)}" data-mvp-owner-current="${html(currentValue)}" ${disabled ? "disabled" : ""}>${assignmentSelectOptions(item.ownerUserId, item.owner || item.ownerId, "Unassigned")}</select>${help}</span>`;
  }

  function assignmentSelectedValue(currentUserId, legacyValue) {
    if (currentUserId) return findAssignmentUser(currentUserId) ? currentUserId : "__legacy__";
    const legacyText = String(legacyValue || "").trim();
    if (!legacyText) return "";
    const legacyUser = activeLegacyMatch(legacyText);
    return legacyUser?.userId || "__legacy__";
  }

  function assignmentFilterOptions() {
    return assignmentUsers().map((user) => [user.userId, assignmentName(user)]);
  }

  function sameAssignmentLabel(a, b) {
    return String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
  }

  function roleLabel(role) {
    const text = String(role || "").trim().toLowerCase();
    return text ? text.charAt(0).toUpperCase() + text.slice(1) : "Staff";
  }

  function renderOverview({ items, notices = "" }) {
    const rows = Array.isArray(items) ? items : [];
    const inquiries = rows.filter((item) => !confirmed(item));
    const orders = rows.filter(confirmed);
    const pipeline = countBy(Object.keys(QUOTE_STAGES), inquiries, quoteStage);
    const productionJobs = orders.filter(isReleasedToProduction);
    const production = countBy(PRODUCTION_STAGES.map(([value]) => value), productionJobs, productionStage);
    const inProgress = ACTIVE_STAGES.reduce((sum, value) => sum + production[value], 0);
    const followUpsDue = inquiries.filter(isFollowUpDue).length;
    const awaitingPayment = orders.filter((item) => ["Payment Required", "Pay at Shop", "Correction Required"].includes(paymentLabel(item))).length;
    const overdueProduction = productionJobs.filter((item) => due(item).key === "overdue").length;
    const priorities = buildPriorities(orders, inquiries);
    const bottlenecks = buildBottlenecks({ inquiries, orders, productionJobs, pipeline });

    return `<main class="mvp-page ops-board-page mvp-overview-page">
      ${pageTitle("Overview", "What needs attention today", new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }))}
      ${notices}
      ${metricSection("Needs attention", [
        metric("Needs Quote", pipeline.new, "/inquiries?stage=new", "Inquiries", pipeline.new ? "warning" : ""),
        metric("Follow-up Due", followUpsDue, "/inquiries?stage=follow_due", "Inquiries", followUpsDue ? "warning" : ""),
        metric("Awaiting Payment", awaitingPayment, "/orders?payment=awaiting", "Orders", awaitingPayment ? "warning" : ""),
        metric("Overdue Jobs", overdueProduction, "/production?due=overdue", "Production", overdueProduction ? "danger" : ""),
      ], "attention")}
      <section class="mvp-overview-grid phase3">
        <div class="mvp-section mvp-priority-section"><div class="mvp-section-title"><h2>Today's Priorities</h2><span>${priorities.length}</span></div><div class="mvp-priority-list">${priorities.length ? priorities.map(priorityRow).join("") : empty("NO PRIORITIES REQUIRE ATTENTION")}</div></div>
        <div class="mvp-side-stack">
          ${bottleneckSection(bottlenecks)}
          ${moduleEntrySection({ inquiries: inquiries.length, orders: orders.length, productionJobs: productionJobs.length, inProgress })}
        </div>
      </section>
    </main>`;
  }

  function buildPriorities(orders, inquiries) {
    const rows = [];
    orders.forEach((item) => {
      const dueState = due(item);
      const blocked = blockedReason(item);
      if (dueState.key === "overdue" || blocked) {
        const route = isReleasedToProduction(item) ? `/production?order=${encodeURIComponent(item.id)}` : `/orders?order=${encodeURIComponent(item.id)}`;
        rows.push(priority(item, blocked ? `Blocked: ${blocked}` : "Order is overdue", dueState.label, route, dueState.key === "overdue" ? "danger" : "warning"));
      }
      else if (paymentLabel(item) === "For Verification") rows.push(priority(item, "Payment proof submitted / verify payment", "Needs review", `/orders?order=${encodeURIComponent(item.id)}`, "warning"));
      else if (dueState.key === "today" || productionStage(item) === "ready") rows.push(priority(item, productionStage(item) === "ready" ? "Ready for release" : "Due today", dueState.label, `/orders?order=${encodeURIComponent(item.id)}`, ""));
    });
    inquiries.forEach((item) => {
      if (!isFollowUpDue(item)) return;
      const follow = new Date(`${item.followUpDate}T00:00:00`);
      const today = new Date(`${todayIso()}T00:00:00`);
      rows.push(priority(item, "Customer follow-up due", follow < today ? `Since ${shortDate(item.followUpDate)}` : "Today", `/inquiries?inquiry=${encodeURIComponent(item.id)}`, follow < today ? "danger" : "warning"));
    });
    return rows.slice(0, 6);
  }


  function buildBottlenecks({ inquiries, orders, productionJobs, pipeline }) {
    const today = new Date(`${todayIso()}T00:00:00`);
    const overdueFollowUps = inquiries.filter((item) => {
      if (!isFollowUpDue(item)) return false;
      const follow = new Date(`${item.followUpDate}T00:00:00`);
      return Number.isFinite(follow.getTime()) && follow < today;
    }).length;
    const quoteBacklog = pipeline.new || 0;
    const awaitingPayment = orders.filter((item) => ["Payment Required", "Pay at Shop", "Correction Required"].includes(paymentLabel(item))).length;
    const paymentProofs = orders.filter((item) => paymentLabel(item) === "For Verification").length;
    const artworkAttention = orders.filter((item) => !isOrderClosed(item) && ["revision", "pending", "not_set"].includes(orderArtworkKey(item))).length;
    const blockedRelease = orders.filter((item) => blockedReason(item)).length;
    const overdueProduction = productionJobs.filter((item) => due(item).key === "overdue").length;

    return [
      bottleneck("Overdue follow-ups", overdueFollowUps, "Customer follow-ups are past their scheduled date.", "/inquiries?stage=follow_due", "danger"),
      bottleneck("Quotation queue", quoteBacklog, "New inquiries still need quotation action.", "/inquiries?stage=new", quoteBacklog ? "warning" : ""),
      bottleneck("Payment waiting", awaitingPayment, "Confirmed orders still need payment completion.", "/orders?payment=awaiting", awaitingPayment ? "warning" : ""),
      bottleneck("Payment proof review", paymentProofs, "Receipts or payment proof need owner review.", "/orders", paymentProofs ? "warning" : ""),
      bottleneck("Artwork attention", artworkAttention, "Artwork is missing, pending, or needs revision on open orders.", "/orders", artworkAttention ? "warning" : ""),
      bottleneck("Blocked release", blockedRelease, "Production release requirements are not fully satisfied.", "/orders", blockedRelease ? "danger" : ""),
      bottleneck("Overdue production", overdueProduction, "Released production jobs are past due.", "/production?due=overdue", overdueProduction ? "danger" : ""),
    ].filter((item) => item.count > 0).slice(0, 5);
  }

  function bottleneck(title, count, detail, route, tone = "") {
    return { title, count, detail, route, tone };
  }

  function bottleneckSection(items) {
    return `<section class="mvp-section mvp-bottleneck-section"><div class="mvp-section-title"><h2>Bottlenecks</h2><span>${items.length}</span></div><div class="mvp-bottleneck-list">${items.length ? items.map(bottleneckRow).join("") : empty("NO CURRENT BOTTLENECKS")}</div></section>`;
  }

  function bottleneckRow(item) {
    return `<button type="button" class="mvp-bottleneck-row ${html(item.tone)}" data-mvp-route="${html(item.route)}"><span><strong>${html(item.title)}</strong><small>${html(item.detail)}</small></span><b>${item.count}</b></button>`;
  }

  function moduleEntrySection(counts) {
    return `<section class="mvp-section mvp-module-entry-section"><div class="mvp-section-title"><h2>Open Next</h2></div><div class="mvp-module-links">
      ${moduleEntry("Inquiries", counts.inquiries, "Quotation and follow-up pipeline", "/inquiries")}
      ${moduleEntry("Orders", counts.orders, "Payment, artwork, and release readiness", "/orders")}
      ${moduleEntry("Production", counts.productionJobs, `${counts.inProgress} actively in production`, "/production")}
    </div></section>`;
  }

  function moduleEntry(label, count, detail, route) {
    return `<button type="button" class="mvp-module-link" data-mvp-route="${html(route)}"><span><strong>${html(label)}</strong><small>${html(detail)}</small></span><b>${count}</b></button>`;
  }
  let placements = [];
  let currentJobSlip=null;
  return { state, renderOverview, renderInquiries, renderOrders, renderProduction, bind, helpers: { confirmed, productionStage, stageLabel, findOrderByIdentity, matchesOrderIdentity } };

  function renderInquiries({ items, notices = "", renderQuote, renderOdoo, renderArtwork, renderIntake }) {
    const inquiries = items.filter((item) => !confirmed(item));
    const stageFilter = query("stage") || state.inquiry.stage;
    const search = state.inquiry.search.toLowerCase();
    const rows = inquiries.filter((item) => {
      const stage = quoteStage(item);
      if (stageFilter === "active_quote" && stage !== "sent") return false;
      if (stageFilter === "follow_due" && !isFollowUpDue(item)) return false;
      if (!["all", "active_quote", "follow_due"].includes(stageFilter) && stage !== stageFilter) return false;
      if (state.inquiry.owner !== "all" && (item.ownerUserId || "") !== state.inquiry.owner) return false;
      if (state.inquiry.service !== "all" && item.service !== state.inquiry.service) return false;
      if (state.inquiry.due !== "all" && inquiryDue(item) !== state.inquiry.due) return false;
      return !search || [item.id, item.customer, item.contact, item.service, product(item)].join(" ").toLowerCase().includes(search);
    });
    const selected = inquiries.find((item) => item.id === (state.inquiryId || query("inquiry")));
    placements = costing?.actor() ? rows.filter(item => quoteStage(item)==="new" && !hasExistingOrder(item) && !item.quoteSentAt)
      .map(item => placementRecord(item, mobileQuoteRows(item))).filter(Boolean) : [];
    const pageSize = 5;
    const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
    const currentPage = Math.min(Math.max(Number(state.inquiry.page) || 1, 1), pageCount);
    state.inquiry.page = currentPage;
    const visibleRows = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
    return `<main class="mvp-page ops-board-page mvp-inquiries-page inquiry-overview-v3 inquiry-reference-ui" aria-label="Inquiry Pipeline"><style>${INQUIRY_MOBILE_V2_CSS}${INQUIRY_OVERVIEW_CSS}${REQUEST_FIRST_CSS}</style>
      ${inquiryDashboardHeader(inquiries.length)}
      ${renderInquiryIntakePanel(renderIntake)}
      <p class="mvp-rule mvp-rule-hidden">NO QUOTATION / NO WORK</p>
      ${inquiryKpiStrip(inquiries, stageFilter)}
      <section class="owner-inquiry-panel" aria-label="Inquiry list">
        <header class="owner-inquiry-panel-header"><h2>Inquiry list</h2><small>${rows.length} results</small></header>
        ${inquiryStatusFilters(inquiries, stageFilter)}
        ${filterBar("inquiry", items, ["owner", "service", "due"])}
        ${notices}
        ${inquiryTable(visibleRows, rows.length, currentPage, pageCount, pageSize)}
      </section>
      ${inquiryDrawer(selected, renderArtwork)}
    </main>`;
  }

  function inquiryDashboardHeader(total) {
    return `<header class="mvp-inquiry-dashboard-header">
        <div class="ir-header-title"><h1>Inquiries</h1><span class="owner-inquiry-total">${total} total ${total === 1 ? "inquiry" : "inquiries"}</span></div>
        <div class="mvp-inquiry-header-actions">
          <button class="mvp-inquiry-new-action" type="button" data-mvp-new-inquiry aria-expanded="${state.inquiryIntakeOpen ? "true" : "false"}"><span aria-hidden="true">+</span> New inquiry</button>
        </div>
    </header>`;
  }

  function renderInquiryIntakePanel(renderIntake) {
    if (!state.inquiryIntakeOpen || typeof renderIntake !== "function") return "";
    const intake = renderIntake();
    if (!intake) return "";
    return `<div class="mvp-inquiry-intake-backdrop" data-mvp-close-intake></div><section class="mvp-inquiry-intake-panel" role="dialog" aria-modal="true" aria-labelledby="ops-intake-title">
      <button class="mvp-inquiry-intake-close" type="button" data-mvp-close-intake aria-label="Close inquiry intake">×</button>${intake}
    </section>`;
  }

  function inquiryKpiStrip(items, stageFilter) {
    const counts = Object.fromEntries(INQUIRY_QUEUES.map(([value]) => [value, value === "follow_due" ? items.filter(isFollowUpDue).length : items.filter((item) => quoteStage(item) === value).length]));
    const today = todayIso();
    const newToday = items.filter((item) => quoteStage(item) === "new" && String(item.createdAt || item.created_at || "").slice(0, 10) === today).length;
    const overdueFollowUps = items.filter((item) => isFollowUpDue(item) && inquiryDue(item) === "overdue").length;
    const notes = {
      new: newToday ? `+${newToday} today` : "Needs quotation",
      sent: `${counts.sent} awaiting response`,
      follow_due: overdueFollowUps ? `${overdueFollowUps} overdue` : "Due today",
      approved: "Artwork / order readiness",
      lost: "Needs review",
    };
    return `<section class="ir-hero-grid" aria-label="Inquiry summary">
      <button type="button" class="ir-card ir-highlight" data-mvp-stage="new" aria-pressed="${stageFilter==="new"?"true":"false"}"><span class="ir-highlight-title"><span class="ir-card-title">New inquiries</span><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 9h16M8 13h4m4 0h0M8 16h8"/></svg></span><strong>${counts.new}</strong><small>${html(notes.new)}</small></button>
      <section class="ir-card ir-attention"><h2>Needs attention</h2><button type="button" class="ir-attention-row ${overdueFollowUps ? "overdue" : ""}" data-mvp-stage="follow_due" aria-pressed="${stageFilter==="follow_due"?"true":"false"}"><span>Follow-ups due</span><b>${counts.follow_due}</b></button><small>${overdueFollowUps ? `${overdueFollowUps} overdue` : "No overdue follow-ups"}</small></section>
    </section>`;
  }

  function inquiryStatusFilters(items, stageFilter) {
    const statuses=[["all","All"],["new","New"],["sent","Quote sent"],["approved","Approved"],["lost","Lost"]];
    return `<nav class="ir-status-filter" aria-label="Inquiry status filters">${statuses.map(([value,label])=>`<button type="button" class="ir-status-chip" data-mvp-stage="${value}" aria-pressed="${stageFilter===value?"true":"false"}">${html(label)} <b>${value==="all"?items.length:items.filter(item=>quoteStage(item)===value).length}</b></button>`).join("")}</nav>`;
  }

  function inquiryKpiIcon(value) {
    const icons = { new: "□", sent: "↗", follow_due: "◴", approved: "✓", lost: "×" };
    return icons[value] || "□";
  }

  function inquiryTable(items, total, currentPage, pageCount, pageSize) {
    const headers = ["Customer", "Request", "Quotation", "Status", "Owner / Follow-up", "Next Action"];
    const desktopRows = items.map((item) => {
      const stage = quoteStage(item);
      return row("inquiry", item.id, [
        `<div class="ir-list-customer">${strong(item.customer || "Unnamed customer")}${placements.some(r=>r.item.id===item.id)?'<small>Costing &amp; Quotation ↗</small>':""}</div>`,
        `<div class="ir-list-request">${strong(itemDisplay(item))}${inquiryListService(item) ? `<small title="${html(inquiryListService(item))}">${html(inquiryListService(item))}</small>` : ""}</div>`,
        `<strong class="iv3-amount">${html(quoteAmount(item))}</strong>`,
        status(QUOTE_STAGES[stage], stage),
        `<div class="ir-list-owner">${inquiryOwnerSelectCell(item)}${item.followUpDate ? followUpCell(item) : ""}</div>`,
        inquiryActionCell(item),
      ]);
    });
    const mobileCards = items.map((item) => inquiryMobileCard(item, quoteStage(item))).join("");
    const pagination = inquiryPagination(total, currentPage, pageCount, pageSize);
    return `${table("inquiry", headers, desktopRows, "NO INQUIRIES MATCH THIS FILTER", pagination)}<section class="mvp-inquiry-card-list" aria-label="Inquiries">${mobileCards || empty("NO INQUIRIES MATCH THIS FILTER")}${pagination}</section>`;
  }

  function inquiryDrawer(item, renderArtwork) {
    if (!item) return "";
    const action = inquiryPrimaryAction(item, quoteStage(item));
    const reviewing = action.kind === "response";
    const activeQuote = action.kind === "quote";
    const missing = action.kind === "requirements";
    const consent = reviewing ? manualApprovalButton(item) : "";
    let task = "";
    if (missing) task = requestEditor(item);
    if (activeQuote) task = inquiryQuotationForm(item);
    if (reviewing) task = recordFollowUpBox(item, !!consent);
    if (action.kind === "due_date") {
      task = `<section class="iv3-card ir-date" data-mvp-agreed-due-date="${html(item.id)}">
        <label>Agreed due date<input data-ops-customer-field="dueDate" type="date" required></label>
      </section>`;
    }
    const body = `<section class="mvp-inquiry-locked-shell iv3-shell">
      ${inquiryLockedHeader(item, quoteStage(item))}
      <div class="iv3-content">
        ${inquiryRequestSummary(item, action, renderArtwork)}
        ${task}
        ${inquiryAdditionalDetails(item, action)}
      </div>
    </section>`;

    // The sticky buttons and inputs share the same action context. The existing
    // quote and customer-action handlers validate the whole editor before saving.
    return `<button class="mvp-drawer-backdrop" data-mvp-close type="button" aria-label="Close details"></button>
      <aside class="mvp-drawer inquiry locked" aria-label="Inquiry details">
        <button class="mvp-locked-close" type="button" data-mvp-close aria-label="Close details">×</button>
        <div class="ir-task-shell ops-stage-section${activeQuote ? " ops-quote-editor" : ""}" data-task="${action.kind}">
          <div class="mvp-drawer-body">${body}</div>
          <footer class="mvp-drawer-footer">${inquiryActionBar(item,action,consent)}</footer>
        </div>
      </aside>`;
  }

  function inquiryLockedHeader(item, stage) {
    return `<div class="mvp-inquiry-locked-header iv3-header">
      <h2>${html(item.customer || "Unnamed customer")}</h2>
      <div class="ir-contact"><span class="mvp-inquiry-status-pill ${stage}">${html(QUOTE_STAGES[stage])}</span>
        <span>${html(sourceLabel(item))}</span>${item.contact?`<span>${html(item.contact)}</span>`:""}
      </div>
    </div>`;
  }

  function requestValue(value) {
    const text = String(value ?? "").trim();
    return /^(?:[-–—]+|not set|unknown|n\/?a|none|not specified|tbd|select service type)$/i.test(text) ? "" : text;
  }

  function requestBasics(item) {
    const productDesc = requestValue(item.productDesc) || requestValue(messageValue(item.message, ["Product","Garment","Item","Inquiry / Product"]));
    const service = requestValue(serviceDisplay(item));
    const qty = requestValue(item.qty);
    const missing = [];
    if (!productDesc && !/per met(?:er|re)/i.test(item.service || "")) missing.push(["productDesc","Item"]);
    if (!service) missing.push(["service","Service"]);
    if (!/^(?:\d+(?:,\d{3})*(?:\.\d+)?|\.\d+)(?:$|\s|[a-z(])/i.test(qty) || !(parseFloat(qty.replace(/,/g,"")) > 0)) missing.push(["qty","Quantity"]);
    return { productDesc, service, qty, missing };
  }

  function requestEditor(item) {
    const fields = requestBasics(item).missing;
    return `<form id="ir-request-form" class="iv3-card ir-complete" data-request-editor="${html(item.id)}"><h3>Complete requirements</h3>
      ${fields.map(([key,label])=>`<label>${label}<input name="${key}" required maxlength="160" placeholder="${key==="qty"?"e.g. 12 pcs or 2.5 m":key==="service"?"e.g. Embroidery":"e.g. Polo shirt"}"></label>`).join("")}
      <p role="alert" hidden></p></form>`;
  }

  function inquiryRequestSummary(item, action, renderArtwork) {
    const {productDesc,service,missing} = requestBasics(item);
    const message = String(item.message || "").trim();
    const field = labels => requestValue(messageValue(message,labels));
    const walkIn = sourceLabel(item) === "Walk-in";
    const raw = message.match(/^Customer message:[ \t]*([\s\S]*)/im)?.[1]?.trim();
    const summary = field(["Summary"]);
    const note = customerNotes(item);
    const body = raw || summary || (!walkIn ? message || note : note || message.replace(/^POS [–-].*$/im,"").split("\n").filter(line=>!/^(?:Design|Thread Colou?rs?|Artwork Size|Print Size|Placement|Print Placement|Product|Item|Garment|Notes|Service|Quantity|Needed by|Requested date):/i.test(line)).join("\n").trim());
    const art = key(item.artworkStatus);
    const canView = Boolean(item.artworkUrl) || ["submitted","under_review","approval_required","approved","revision_requested"].includes(art);
    const intakeArt = walkIn && /^TRY-POS-/.test(item.id) ? [...message.matchAll(/^Artwork — (Artwork link|Send later|Needs layout)(?: · |$)/gm)].map(m=>m[1]) : [];
    const artLabel = canView ? artworkApprovalLabel(item) : intakeArt.length ? [...new Set(intakeArt)].join(" · ") : artworkState(item)==="ART LATER" ? "To follow" : "No file recorded";
    const method = /per met(er|re)/i.test(item.service || "") ? item.service : service;
    const title = [missing.some(([k])=>k==="qty")?"":quantityDisplay(item),productDesc?itemDisplay(item):"",method].filter((v,i,a)=>v && a.indexOf(v)===i).join(" · ");
    const details = [
      ["Item",itemSourceLabel(item)==="Customer-owned item"?"Customer supplied":field(["Item source"])],
      ["Design",field(["Design","Design description"])],
      ["Placement",field(["Placement","Print Placement"]) || item.placement],
      ["Artwork size",field(["Artwork Size","Print Size"]) || item.artworkSize],
      ["Thread color",field(["Thread Color","Thread Colour","Thread Colors"]) || item.threadColor],
      ["Deadline",item.dueDate ? shortDate(item.dueDate) : field(["Needed by","Requested date"]) || (action.kind==="due_date" ? "" : "To confirm")],
      ["Fulfillment",requestValue(fulfillment(item))],
      ["Quotation",amount(item.quotedAmount || item.amountDue) ? quoteAmount(item) : ""],
      ["Artwork",artLabel],
      ["Designer notes", action.kind==="artwork" && item.designerNotes]
    ].filter(([,value])=>value);
    const privateDesign = /^TRY-POS-/.test(item.id) && message.split("\n")[0].endsWith(" · Private design");
    const warning = action.kind==="blocked" || action.kind==="artwork" ? action.hint : "";
    return `<section class="iv3-card iv3-request ir-brief"><div class="ir-kicker">Customer request</div>
      <h3>${html(title || "Request details needed")}</h3>
      ${body?`<div class="ir-message"><small>${walkIn?"Walk-in notes":raw?"Customer message":summary?"Request summary":body===note?"Customer notes":"Customer message"}</small><div>${html(body)}</div></div>`:""}
      <dl>${details.map(([label,value])=>`<div><dt>${html(label)}</dt><dd>${html(value)}</dd></div>`).join("")}</dl>
      ${canView && typeof renderArtwork==="function" ? `<div class="ir-preview">${renderArtwork(item)}</div>`:""}
      ${privateDesign ? `<button type="button" class="ops-light-button" data-pos-design="${html(item.id)}">Download design</button>` : ""}
      ${warning?`<div class="ir-warning">${html(warning)}</div>`:""}
      ${item.orderCreationError?`<p role="alert" class="mvp-inline-error">${html(item.orderCreationError)}</p>`:""}
    </section>`;
  }

  function inquiryAdditionalDetails(item, action) {
    const follow = ["quote", "requirements", "response"].includes(action.kind);
    const quote = action.kind !== "quote" && !isNoQuoteYet(item);
    const stamp = inquiryTimestamp(item);
    return `<details class="iv3-card ir-more">
      <summary>More details &amp; history</summary>
      <div class="ir-extra">
        <div class="iv3-identifiers"><span class="iv3-code">${html(item.id)}</span><button type="button" class="mvp-copy iv3-header-copy" data-mvp-copy="${html(item.id)}" aria-label="Copy inquiry number ${html(item.id)}"><small>Copy</small></button><small>${html(stamp.date)}</small></div>
        ${follow ? `<section><h3>Owner &amp; follow-up</h3>${internalInquirySection(item, true)}</section>` : ""}
        ${quote ? `<section data-mvp-inquiry-panel="quotation">${inquiryQuotationTab(item)}</section>` : ""}
        ${customerIdentityCapture(item)}
        <section class="mvp-inquiry-detail-list">
          ${follow ? "" : inquiryDetailLine("Assignee",owner(item))}
          ${inquiryDetailLine("Priority",priorityLabel(item))}
          ${item.internalNote ? inquiryDetailLine("Internal note",item.internalNote,true) : ""}
          ${item.designerNotes && action.kind!=="artwork" ? inquiryDetailLine("Designer notes",item.designerNotes,true) : ""}
          ${item.sizeBreakdown ? inquiryDetailLine("Size breakdown",item.sizeBreakdown,true) : ""}
          ${item.dueDate ? inquiryDetailLine("Agreed due date",shortDate(item.dueDate)) : ""}
          ${requestDateLabel(item)!=="Not recorded" ? inquiryDetailLine("Requested date",requestDateLabel(item)) : ""}
          ${customerNotes(item) ? inquiryDetailLine("Customer notes",customerNotes(item),true) : ""}
          ${item.message ? inquiryDetailLine("Original request",item.message,true) : ""}
        </section>
        ${inquiryPreOrderChecklist(item)}
        ${inquiryHistoryTab(item)}
      </div>
    </details>`;
  }

  function manualApprovalButton(item) {
    if (!["ready","pending"].includes(key(item.quoteStatus)) || hasExistingOrder(item) || !(amount(item.quotedAmount)>0) || ["lost","approved"].includes(quoteStage(item))) return "";
    return `<button type="button" class="mvp-action-primary" data-record-consent="${html(item.id)}">Record customer approval</button>`;
  }
  function inquiryQuotationTab(item) {
    const quote = quotationSummary(item, quoteStage(item));

    const rows = quotationRows(item);
    const subtotal = quotationSubtotal(rows);
    const quoted = amount(item.quotedAmount);
    const total = amount(item.quotedAmount);
    const hasCapturedAmount = quoted > 0 || total > 0;
    const meta = [
      item.quotePublishedAt ? `Sent ${shortDate(item.quotePublishedAt)}` : "",
      item.quoteValidUntil ? `Valid until ${shortDate(item.quoteValidUntil)}` : "",
    ].filter(Boolean).join(" · ");
    const body = hasCapturedAmount
      ? `<div class="mvp-quotation-table" role="table" aria-label="Quotation details"><div class="mvp-quotation-head" role="row"><span>Item</span><span>Qty</span><span>Unit</span><span>Amount</span></div>${rows.map((row) => `<div class="mvp-quotation-row" role="row"><div><b>${html(row.item)}</b>${row.note ? `<small>${html(row.note)}</small>` : ""}</div><span data-quote-col="Qty">${html(row.qty)}</span><span data-quote-col="Unit price">${html(row.unit)}</span><span data-quote-col="Amount">${html(row.amount)}</span></div>`).join("")}<div class="mvp-quotation-total"><span>Subtotal</span><b>${money(subtotal || quoted || total)}</b><strong>Quoted Amount</strong><strong>${money(total || quoted || subtotal)}</strong></div></div>`
      : `<p class="mvp-quotation-legacy">This record is marked ${html(quote.title)} but its quotation amount was not captured in the stored fields. No price has been invented.</p>`;
    const orderState = item.orderCreationError ? `<p class="mvp-inline-error">${html(item.orderCreationError)}</p>` : "";
    return `<article class="mvp-quotation-panel"><header><div><span>Quotation</span><h3>${html(item.quoteCode || item.quoteReference || `QT-${item.id}`)}</h3>${meta ? `<p>${html(meta)}</p>` : ""}</div><mark>${html(quote.sub || quote.title)}</mark></header>${body}<div class="mvp-quotation-foot"><div><span>Customer approval</span><p>${html(quoteApprovalLabel(item))}</p></div><div><span>Order conversion</span><p>${html(inquiryOrderConversionLabel(item))}</p></div></div>${item.quoteNotes ? `<p class="mvp-quotation-note">${html(item.quoteNotes)}</p>` : ""}${orderState}</article>`;
  }

  function inquiryPreOrderChecklist(item) {
    const readiness = inquiryOrderReadiness(item);
    return `<section class="mvp-inquiry-preorder-checklist" aria-label="Pre-order requirements"><h4>Pre-order requirements</h4>${readiness.rows.map((rowItem) => `<div class="${rowItem.ok ? "pass" : "fail"}"><span>${rowItem.ok ? "READY" : "BLOCKED"}</span><strong>${html(rowItem.label)}</strong><small>${html(rowItem.detail)}</small></div>`).join("")}</section>`;
  }

  function inquiryQuotationForm(item) {
    const quoted = amount(item.quotedAmount);
    const total = amount(item.amountDue || item.quotedAmount);
    const totalLabel = money(total || quoted);
    const rows = mobileQuoteRows(item);
    return `<article class="mvp-quotation-create-card iv3-card" data-mvp-quote-create="${html(item.id)}">
      <div class="mvp-quotation-create-form" data-quote-card-mode="${rows ? "on" : "off"}">
        <h3>${isQuoteDraft(item) ? "Edit quotation" : "Quotation"}</h3>
        ${rows ? mobileQuoteEditor(rows) : ""}
        <div class="mvp-quotation-create-grid">
          <label data-quote-raw><span>Quoted Amount</span><input data-ops-customer-field="quotedAmount" inputmode="decimal" type="text" value="${html(quoted || "")}" placeholder="0.00" /></label>
          <label><span>Valid Until</span><input data-ops-customer-field="quoteValidUntil" type="date" value="${html(item.quoteValidUntil || "")}" /></label>
          <label class="wide" data-quote-raw><span>Quote Breakdown</span><textarea data-ops-customer-field="quoteBreakdown" rows="2" placeholder="Items and prices (optional)">${html(item.quoteBreakdown || "")}</textarea></label>
          <label class="wide"><span>Quote Note</span><textarea data-ops-customer-field="quoteNotes" rows="2" placeholder="Optional note to customer">${html(item.quoteNotes || "")}</textarea></label>
        </div>
        <div class="mvp-quotation-total-display"><span>Quoted Total</span><strong>${html(totalLabel)}</strong></div>
        ${manualApprovalButton(item)}
      </div>
    </article>`;
  }


  function mobileQuoteLine(row) {
    return `<div class="mvp-quote-card" data-quote-line><div class="mvp-quote-card-top"><strong>Item / service</strong><button type="button" class="mvp-quote-card-remove" data-quote-remove aria-label="Remove item">×</button></div><label><input data-quote-item aria-label="Item or service" value="${html(row.item)}" placeholder="Item / service" maxlength="120"></label><div class="mvp-quote-card-row"><label><span>Quantity</span><input data-quote-qty type="number" inputmode="decimal" step="0.001" min="0.001" value="${html(row.qty)}"></label><label><span>Unit</span><select data-quote-unit>${["pcs","sets","m","service"].map(unit => `<option value="${unit}" ${row.unit===unit?"selected":""}>${unit}</option>`).join("")}</select></label><label><span>Unit price (₱)</span><input data-quote-price type="number" inputmode="decimal" step="0.01" min="0" value="${html(row.price)}"></label></div><div class="mvp-quote-card-subtotal"><span>Amount</span><strong data-quote-sum>${money(mobileQuoteMath(row).cents/100)}</strong></div></div>`;
  }

  function mobileQuoteMath(row) {
    const name=String(row.item || "").trim(), qtyText=String(row.qty ?? "").trim(), priceText=String(row.price ?? "").trim();
    const qty=Number(qtyText), price=Number(priceText);
    const cents=Math.round(Math.round(price*100)*qty);
    return {valid: Boolean(name && !/[|\r\n]/.test(name) && name.length<=120 && /^\d+(?:\.\d{1,3})?$/.test(qtyText) && /^\d+(?:\.\d{1,2})?$/.test(priceText) && qty>0 && price>=0 && Number.isSafeInteger(cents) && cents>=0 && ["pcs","sets","m","service"].includes(row.unit)), cents:Number.isSafeInteger(cents)&&cents>=0?cents:0};
  }

  function mobileQuoteRows(item) {
    const raw=String(item.quoteBreakdown || "");
    const total=Number(item.quotedAmount || 0);
    if (Number(item.amountDue || 0)>0 && Math.round(Number(item.amountDue)*100)!==Math.round(total*100)) return null;
    if (!raw.trim()) {
      if (total !== 0) return null;
      // Only suggest an editable line for a recognized quantity/unit. Never guess a price.
      const match=quantityDisplay(item).match(/^(\d+(?:\.\d{1,3})?)\s*(pcs?|pieces?|sets?|m|met(?:er|re)s?|service)$/i);
      const label=[itemDisplay(item),serviceDisplay(item)].filter((v,i,a)=>requestValue(v) && a.indexOf(v)===i).join(" · ");
      const unit = match?.[2].toLowerCase() || "";
      return [{item:label.length<=120 && !/[|\r\n]/.test(label)?label:"",qty:match?.[1] || "",
        unit:unit.startsWith("m")?"m":unit.startsWith("set")?"sets":unit==="service"?"service":"pcs",price:""}];
    }
    // Do not re-interpret arbitrary historical descriptions, discounts, totals or notes.
    const rows=raw.trim().split(/\r?\n/).map(line=>{
      const m=line.match(/^([^|]+) \| (\d+(?:\.\d{1,3})?) (pcs|sets|m|service) \| PHP (\d+\.\d{2}) \| PHP (\d+\.\d{2})$/);
      if (!m) return null;
      const row={item:m[1],qty:m[2],unit:m[3],price:m[4]}, result=mobileQuoteMath(row);
      return result.valid && result.cents===Math.round(Number(m[5])*100) ? row : null;
    });
    if (rows.some(row=>!row) || rows.reduce((sum,row)=>sum+mobileQuoteMath(row).cents,0)!==Math.round(total*100)) return null;
    return rows;
  }

  function mobileQuoteEditor(rows) {
    return `<div class="mvp-quote-card-editor" data-quote-cards><div data-quote-lines>${rows.map(mobileQuoteLine).join("")}</div><div class="mvp-quote-card-tools"><button type="button" class="mvp-action-secondary" data-quote-add>+ Add item</button><button type="button" class="mvp-action-secondary" data-quote-manual>Use manual breakdown</button></div><p class="mvp-quote-card-error" data-quote-error role="alert"></p></div>`;
  }

  function bindMobileQuoteCards(root) {
    root.querySelectorAll("[data-quote-cards]").forEach(cards=>{
      const editor=cards.closest(".mvp-quotation-create-form");
      const list=cards.querySelector("[data-quote-lines]");
      const raw=editor.querySelector('[data-ops-customer-field="quoteBreakdown"]');
      const total=editor.querySelector('[data-ops-customer-field="quotedAmount"]');
      const totalLabel=editor.querySelector(".mvp-quotation-total-display strong");
      const error=cards.querySelector("[data-quote-error]");
      const read=()=>[...list.querySelectorAll("[data-quote-line]")].map(el=>({
        el,item:el.querySelector("[data-quote-item]").value,qty:el.querySelector("[data-quote-qty]").value,unit:el.querySelector("[data-quote-unit]").value,price:el.querySelector("[data-quote-price]").value
      }));
      const originalRows = read().map(({item,qty,unit,price})=>({item,qty,unit,price}));
      const active=()=>editor.dataset.quoteCardMode==="on" && window.matchMedia("(max-width:640px)").matches;
      const sync=()=>{
        const rows=read();
        const valid=rows.length>0 && rows.every(row=>mobileQuoteMath(row).valid);
        const sum=rows.reduce((n,row)=>n+mobileQuoteMath(row).cents,0);
        rows.forEach(row=>{row.el.querySelector("[data-quote-sum]").textContent=money(mobileQuoteMath(row).cents/100);row.el.querySelector("[data-quote-remove]").disabled=rows.length===1});
        // Invalid or incomplete rows must not overwrite previously saved data.
        if (!valid || !Number.isSafeInteger(sum) || sum<=0) {totalLabel.textContent=money(sum/100);return false}
        const breakdown=rows.map(row=>`${row.item.trim()} | ${row.qty} ${row.unit} | PHP ${Number(row.price).toFixed(2)} | PHP ${(mobileQuoteMath(row).cents/100).toFixed(2)}`).join("\n");
        if(breakdown.length>5000) {error.textContent="Quotation breakdown exceeds the existing 5,000 character limit.";return false}
        raw.value=breakdown;total.value=(sum/100).toFixed(2);totalLabel.textContent=money(sum/100);error.textContent="";return true;
      };
      cards.addEventListener("input",()=>{if(active())sync()});
      cards.addEventListener("change",()=>{if(active())sync()});
      cards.addEventListener("click",event=>{
        if(event.target.closest("[data-quote-add]")){list.insertAdjacentHTML("beforeend",mobileQuoteLine({item:"",qty:"",unit:"pcs",price:""}));sync();list.lastElementChild?.querySelector("input")?.focus()}
        if(event.target.closest("[data-quote-remove]") && list.children.length>1){event.target.closest("[data-quote-line]")?.remove();sync()}
        if(event.target.closest("[data-quote-manual]")){
          // Existing fields still contain their original stored value until all card rows are valid.
          const changed=JSON.stringify(originalRows)!==JSON.stringify(read().map(({item,qty,unit,price})=>({item,qty,unit,price})));
          if(changed && !sync() && !window.confirm("Some item cards are incomplete. Discard unsaved card edits and use the manual breakdown?"))return;
          editor.dataset.quoteCardMode="off";cards.hidden=true;total.focus();
        }
      });
      [raw,total].forEach(field=>field.addEventListener("input",()=>{if(!active()){editor.dataset.quoteCardMode="off";cards.hidden=true}}));
      const scope = editor.closest(".ir-task-shell") || editor;
      scope.addEventListener("click",event=>{
        const action=event.target.closest('[data-ops-customer-action="save_quote_draft"], [data-ops-customer-action="publish_quote"], [data-record-consent]');
        if(!action || !active())return;
        if(!sync()){
          event.preventDefault();event.stopImmediatePropagation();
          error.textContent ||= "Complete each item, quantity and price. Total must be greater than zero.";
          error.scrollIntoView({block:"nearest"});
        }
      },true);
      total.addEventListener("input",()=>{if(!active())totalLabel.textContent=money(total.value.replace(/,/g,""))});
      if(active()) {read().forEach(row=>row.el.querySelector("[data-quote-remove]").disabled=read().length===1);}
    });
  }

  function inquiryHistoryTab(item) {
    const rows = inquiryHistory(item);
    return `<div class="mvp-inquiry-core-content"><h3>HISTORY</h3><ol class="mvp-inquiry-history">${rows.length ? rows.map((row) => `<li><strong>${html(row.title)}</strong><span>${html(row.meta)}</span></li>`).join("") : `<li><strong>No inquiry history available</strong><span>No stored events were found.</span></li>`}</ol></div>`;
  }

  function alternateChannel(item) {
    if (item.customerId || !/^TRY-POS-/.test(item.id)) return "";
    return String(item.message || "").match(/^(Messenger|Email|Facebook) — /m)?.[1] || "";
  }

  function customerIdentityCapture(item) {
    const channel = alternateChannel(item);
    const stateInfo = customerIdentityState(item);
    const request = item.customerIdentityRequest || {};
    const statusMessage = request.message || stateInfo.message;
    const actionLabel = request.status === "loading"
      ? "Resolving..."
      : stateInfo.actionLabel;
    const disabled = request.status === "loading" || stateInfo.actionDisabled;
    const linked = Boolean(item.customerId);
    const match = !channel && item.customerIdentityMatch;
    const matchCard = !linked && match
      ? `<article class="mvp-c2-match-card"><span>USE EXISTING IDENTITY</span><strong>${html(match.full_name || "Existing customer")}</strong><small>${html(match.customer_reference || match.id || "Customer record")} / ${html(match.mobile_normalized || match.mobile_raw || "")}</small><p>Exact normalized mobile match. Use Existing links this inquiry to the current customer record.</p></article>`
      : "";
    const linkedCard = linked
      ? `<article class="mvp-c2-linked-card"><span>LINKED CUSTOMER IDENTITY</span><strong>${html(item.customer || "Linked customer")}</strong><small>${html(item.customerReference || item.customerId)} / ${html(item.contact || "No mobile snapshot")}</small><p>Inquiry keeps this customer_id for Order conversion. Name and mobile remain transaction snapshots.</p></article>`
      : "";

    return `<section class="mvp-c2-identity-panel ${html(stateInfo.tone)}" aria-label="Customer identity capture">
      <div class="mvp-c2-identity-heading"><span>CUSTOMER IDENTITY</span><strong>${html(stateInfo.title)}</strong></div>
      <div class="mvp-c2-identity-fields">
        <label><span>Customer Name</span><input data-c2-customer-name="${html(item.id)}" value="${html(item.customer || "")}" ${linked ? "disabled" : ""} /></label>
         ${channel ? `<label><span>${html(channel)}</span><input data-c2-alternate="${html(item.id)}" type="${channel === "Email" ? "email" : "text"}" maxlength="120" value="${html(item.contact || "")}" required /></label>` : ""}
        <label><span>PH Mobile${channel ? " (optional)" : ""}</span><input data-c2-customer-mobile="${html(item.id)}" inputmode="tel" value="${html(channel ? "" : item.contact || "")}" placeholder="09XX XXX XXXX" ${linked ? "disabled" : ""} /></label>
      </div>
      ${matchCard}${linkedCard}
      <p class="mvp-c2-identity-message">${html(statusMessage)}</p>
      ${linked ? "" : `<button class="mvp-action-primary mvp-c2-identity-action" type="button" data-c2-link-customer="${html(item.id)}" ${disabled ? "disabled" : ""}><span>${html(actionLabel)}</span></button>`}
    </section>`;
  }

  function orderCustomerIdentitySummary(item) {
    const linked = Boolean(item.customerId);
    return `<section class="mvp-c2-identity-panel linked order-linked" aria-label="Order linked customer identity">
      <div class="mvp-c2-identity-heading"><span>ORDER CUSTOMER IDENTITY</span><strong>${html(linked ? "Preserved from Inquiry" : "Anonymous Order")}</strong></div>
      <article class="mvp-c2-linked-card"><span>${html(linked ? "LINKED CUSTOMER IDENTITY" : "NO CUSTOMER_ID")}</span><strong>${html(item.customer || "Unnamed customer")}</strong><small>${html(linked ? item.customerId : "Anonymous/unlinked")} / ${html(item.contact || "No mobile snapshot")}</small><p>Order customer_id and customer name/mobile snapshots are immutable after creation.</p></article>
    </section>`;
  }

  function customerIdentityState(item) {
    const linked = Boolean(item.customerId);
    const channel = alternateChannel(item);
    if (channel) return { tone: "anonymous", title: channel + " contact", message: "Save without a mobile, or enter a verified PH mobile to link a customer.", actionLabel: "Save Contact", actionDisabled: false };
    const mobile = String(item.contact || "").trim();
    const normalized = normalizePhilippineMobile(mobile);
    const requestStatus = item.customerIdentityRequest?.status || "";
    if (linked) return { tone: "linked", title: "Linked customer identity", message: "Customer identity is already linked.", actionLabel: "", actionDisabled: true };
    if (requestStatus === "error") return { tone: "invalid", title: "Unable to link", message: item.customerIdentityRequest.message, actionLabel: "Resolve Identity", actionDisabled: false };
    if (!mobile) return { tone: "anonymous", title: "Anonymous inquiry", message: "Missing mobile keeps this inquiry anonymous/unlinked. No customer record will be created.", actionLabel: "Keep Anonymous", actionDisabled: false };
    if (!normalized) return { tone: "invalid", title: "Invalid PH mobile", message: "Enter a valid Philippine mobile number before linking customer identity.", actionLabel: "Resolve Identity", actionDisabled: false };
    if (item.customerIdentityMatch) return { tone: "existing", title: "Existing customer match", message: "Exact normalized mobile match found.", actionLabel: "Use Existing", actionDisabled: false };
    return { tone: "ready", title: "New customer ready", message: "Valid mobile. Save will create and link a new customer identity.", actionLabel: "Create & Link", actionDisabled: false };
  }

  function customerCommunication(item) {
    const link = customerLink(item);
    const message = "We'll continue assisting you here on Messenger.\n\nIf no one has replied yet,\nyou may also check your inquiry progress using the customer link.";
    return `<section class="mvp-customer-comm"><h3>Conversation</h3><div class="mvp-comm-row"><span>Customer Link</span><div class="mvp-comm-value"><strong>${html(link)}</strong>${copyButton("Copy", link, "customer link")}</div></div><p>${html(message)}</p><div class="mvp-comm-actions"><button type="button" data-mvp-copy="${html(message)}"><span>Copy Customer Message</span></button><button type="button" data-mvp-open-messenger>Open Messenger</button></div><label class="mvp-comm-check"><input type="checkbox" /> <span>Mark message as sent</span></label></section>`;
  }

  function inquirySecondaryActions(item) {
    const link = customerLink(item);
    return [
      `<button type="button" data-mvp-copy="${html(item.id)}">Copy Inquiry Number</button>`,
      link ? `<button type="button" data-mvp-copy="${html(link)}">Copy Customer Link</button>` : "",
      `<button type="button" data-mvp-open-messenger>Open Messenger</button>`,
    ].filter(Boolean);
  }

  function inquiryActionBar(item, action, consent) {
    const id = html(item.id);
    let controls = "";
    switch (action.kind) {
      case "requirements":
        controls = '<button type="submit" form="ir-request-form" class="mvp-action-primary">Save request</button>';
        break;
      case "quote":
        controls = `<button type="button" class="mvp-action-secondary" data-ops-customer-action="save_quote_draft" data-ops-customer-id="${id}">Save draft</button>
          <button type="button" class="mvp-action-primary" data-ops-customer-action="publish_quote" data-ops-customer-id="${id}">Publish quote</button>`;
        break;
      case "response":
        controls = consent || `<button type="button" class="mvp-action-primary" data-mvp-record-follow="${id}">Save follow-up</button>`;
        break;
      case "due_date":
        controls = `<button type="button" class="mvp-action-primary" data-ops-customer-action="set_due_date" data-ops-customer-id="${id}">Save due date</button>`;
        break;
      case "artwork":
        controls = `<button type="button" class="mvp-action-primary" data-ops-customer-action="approve_artwork" data-ops-customer-id="${id}">Record artwork approval</button>`;
        break;
      default: {
        const hook = action.route ? `data-mvp-route="${html(action.route)}"` : action.kind === "create_order" ? `data-mvp-create-order="${id}"` : "";
        controls = `<button type="button" class="mvp-action-primary" ${hook} ${action.disabled?"disabled":""}>${html(action.label)}</button>`;
      }
    }
    return `<div class="mvp-inquiry-action-bar">${controls}</div>`;
  }

  function inquiryPrimaryAction(item, stage) {
    const nativeRef = nativeOrderReference(item) || item.nativeOrderId;
    const readiness = inquiryOrderReadiness(item);
    if (nativeRef) return { kind: "order", label: "View Order", hint: "Native TRRY Order", route: `/orders?order=${encodeURIComponent(nativeRef)}` };
    if ((confirmed(item) || hasExistingOrder(item)) && productionStage(item) === "completed") return { kind: "production", label: "View Production", hint: "Read only", route: `/production?order=${encodeURIComponent(item.id)}` };
    if (confirmed(item) || hasExistingOrder(item)) return { kind: "order", label: "View Order", hint: "Historical order", route: `/orders?order=${encodeURIComponent(orderReference(item) || item.id)}` };
    if (stage === "lost") return { kind: "closed", label: "Inquiry closed", hint: "No further actions", disabled: true };
    if (stage === "sent") return { kind: "response", label: isFollowUpDue(item) ? "Follow Up Customer" : "Review Customer Response", hint: "Record follow-up or customer approval" };
    if (stage === "approved" && !hasArtworkApproval(item)) return { kind: "artwork", label: "Complete Artwork", hint: "Verify the customer’s artwork approval before recording it." };
    if (stage === "approved" && !hasAgreedDueDate(item)) return { kind: "due_date", label: "Set Due Date", hint: "Confirm the deadline with the customer." };
    if (stage === "approved" && !readiness.ready) return { kind: "blocked", label: "Create Order Blocked", hint: readiness.missing.join(", "), disabled: true };
    if (stage === "approved") return { kind: "create_order", label: item.orderCreationState === "loading" ? "Creating Order" : "Create Order", hint: "Native TRRY Order", disabled: item.orderCreationState === "loading" };
    if (stage === "new" && requestBasics(item).missing.length) return { kind:"requirements", label:"Complete Requirements", hint:"" };
    if (isQuoteDraft(item)) return { kind: "quote", label: "Edit Quotation", hint: "Send quote when ready" };
    if (stage === "new") return { kind: "quote", label: "Create Quotation", hint: "Next step" };
    return { kind: "quote", label: "Create Quotation", hint: "Next step" };
  }

  function inquiryActionReason(item, action) {
    if (action.disabled) return action.hint || "No action is currently available.";
    if (action.kind === "quote") return customerNotes(item) || item.next || "Prepare quote from the request details.";
    if (action.kind === "create_order") return "Customer has approved the quote; create the native TRRY Order when ready.";
    if (action.kind === "order") return "Order already exists; payment, readiness, and production release stay in the Orders workflow.";
    if (action.kind === "production") return "Converted inquiry is available in Production.";
    return item.next || action.hint || "Review the inquiry.";
  }

  function inquiryMoreDetails(item) {
    return `<details class="mvp-inquiry-more-details"><summary>More Details</summary><div class="mvp-inquiry-more-content">${customerCommunication(item)}${detailLine("Internal Status", internalStatus(item))}${detailLine("Quotation Notes", item.quoteNotes || "No quotation notes.", true)}${detailLine("Production Notes", item.productionNote || item.internalNote || "No production notes.", true)}${detailLine("Internal Communication", item.next || "Review inquiry", true)}${detailLine("Customer Message", customerNotes(item) || "No customer message provided.", true)}${internalInquirySection(item)}</div></details>`;
  }

  function inquiryOrderConversionLabel(item) {
    if (nativeOrderReference(item)) return `Native Order ${nativeOrderReference(item)}`;
    if (hasExistingOrder(item)) return `Historical Order ${orderReference(item)}`;
    if (quoteStage(item) === "approved") {
      const readiness = inquiryOrderReadiness(item);
      return readiness.ready ? "Ready to create native TRRY Order" : `Blocked: ${readiness.missing.join(", ")}`;
    }
    return "Not yet available until approval";
  }

  function inquiryDetailLine(label, value, multiline = false) {
    return `<div class="mvp-inquiry-detail-line${multiline ? " wide" : ""}"><span class="mvp-inquiry-detail-label">${html(label)}</span>
<strong class="mvp-inquiry-detail-value">${html(value || "Not set")}</strong></div>`;
  }

  function artworkPreviewLine(item, renderArtwork) {
    return `<div class="mvp-inquiry-detail-line wide"><span>Artwork Preview</span><strong>${html(artworkState(item))}</strong>${typeof renderArtwork === "function" ? renderArtwork(item) : ""}</div>`;
  }

  function artworkPreviewCard(item, renderArtwork) {
    const hasArtwork = Boolean(item.artworkUrl) || ["submitted", "under_review", "approval_required", "approved", "revision_requested"].includes(key(item.artworkStatus));
    return `<section class="mvp-inquiry-artwork-preview ${hasArtwork ? "has-artwork" : "empty"}"><strong>Artwork Preview</strong><span>${html(hasArtwork ? "Final mockup / uploaded design" : "No customer artwork file or supported URL is saved for this inquiry.")}</span>${typeof renderArtwork === "function" ? renderArtwork(item) : ""}</section>`;
  }

  function artworkApprovalLabel(item) {
    if (item.artworkApprovedAt) return `Approved ${dateTime(item.artworkApprovedAt)}`;
    const value = key(item.artworkStatus);
    if (value === "approval_required") return "Pending customer approval";
    if (value === "revision_requested") return "Revision requested";
    if (["submitted", "under_review"].includes(value)) return "Pending internal review";
    if (value === "approved") return "Approved";
    return "Pending";
  }

  function requestDateLabel(item) {
    return messageValue(item.message, ["Needed by","Requested date"]) || "Not recorded";
  }

  function referenceFilesLabel(item) {
    if (item.artworkUrl) return "Artwork file saved";
    if (["submitted", "under_review", "approval_required", "approved", "revision_requested"].includes(key(item.artworkStatus))) return artworkState(item);
    return "No reference files proven";
  }

  function priorityLabel(item) {
    const value = String(item.priority || "").trim();
    return value ? value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, " ") : "Normal";
  }

  function lastUpdateLabel(item) {
    return item.updatedAt ? shortDate(item.updatedAt) : inquiryTimestamp(item).date;
  }

  function inquiryTimestamp(item) {
    const raw = item.createdAt || item.created_at || item.quoteSentAt || item.updatedAt || new Date().toISOString();
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return { date: shortDate(todayIso()), time: "Time not set" };
    return { date: date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }), time: date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) };
  }

  function sourceLabel(item) {
    const source = String(item.channel || item.source || "Source unknown").trim();
    if (/^POS [–-] Walk[ -]?in/i.test(String(item.message || "")) || /^pos$/i.test(source)) return "Walk-in";
    if (/fb|facebook/i.test(source)) return "Facebook";
    if (/walk/i.test(source)) return "Walk-in";
    if (/phone/i.test(source)) return "Phone";
    if (/portal|website|web/i.test(source)) return "Website";
    return source || "Source unknown";
  }

  function customerInitials(item) {
    return String(item.customer || "Customer").split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() || "").join("") || "C";
  }

  function ownerInitials(item) {
    const value = owner(item);
    return ["Unassigned", "Inactive user (historical)"].includes(value) ? "" : value.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() || "").join("");
  }

  function assignmentSubtitle(item) {
    const value = owner(item);
    if (value.includes(" - ")) return value.split(" - ").slice(1).join(" - ");
    return value === "Unassigned" ? "No owner" : "Assigned owner";
  }

  function serviceChips(item) {
    const values = serviceDisplay(item).split(/,|\+|\//).map((value) => value.trim()).filter(Boolean);
    return values.length ? values.map((value) => `<em>${html(value)}</em>`).join("") : "Not set";
  }

  function followUpSummary(item) {
    if (!item.followUpDate) return { title: "Not set", sub: "No follow-up" };
    return { title: followUpLabel(item), sub: shortDate(item.followUpDate) };
  }

  function quotationSummary(item, stage) {
    const amount = Number(item.quotedAmount) > 0 ? money(item.quotedAmount) : "Not Created";
    if (amount === "Not Created" && stage === "sent") return { title: "Legacy Quote Sent", sub: "Amount not captured" };
    if (amount === "Not Created" && stage === "approved") return { title: "Legacy Approved Quote", sub: hasExistingOrder(item) ? `Order ${orderReference(item)}` : "Amount not captured" };
    if (stage === "approved") return { title: amount, sub: "Approved" };
    if (stage === "sent") return { title: amount, sub: "Quote Sent" };
    if (item.quoteStatus === "draft" || amount !== "Not Created") return { title: amount, sub: item.quotePublishedAt ? "Quote Sent" : "Draft" };
    return { title: "Not Created", sub: "Unquoted" };
  }

  function isQuoteDraft(item) {
    const quote = key(item.quoteStatus);
    return !item.quotePublishedAt && !hasExistingOrder(item) && (quote === "draft" || amount(item.quotedAmount) > 0 || amount(item.amountDue) > 0 || Boolean(String(item.quoteBreakdown || "").trim()));
  }

  function isNoQuoteYet(item) {
    return !item.quotePublishedAt
      && !hasExistingOrder(item)
      && !["draft", "pending", "ready", "approved"].includes(key(item.quoteStatus))
      && amount(item.quotedAmount) === 0
      && amount(item.amountDue) === 0
      && !String(item.quoteBreakdown || "").trim()
      && !String(item.quoteNotes || "").trim();
  }

  function quotationRows(item) {
    const parsed = parseQuotationBreakdown(item.quoteBreakdown, item);
    if (parsed.length) return parsed;
    const total = amount(item.quotedAmount);
    if (!total) return [];
    return [{
      item: itemDisplay(item),
      note: serviceDisplay(item) !== "-" ? serviceDisplay(item) : "",
      qty: item.qty || item.sizeBreakdown || "-",
      unit: unitPriceDisplay(total, item.qty),
      amount: money(total),
      rawAmount: total,
    }];
  }

  function parseQuotationBreakdown(value, item) {
    const lines = String(value || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    return lines.map((line) => {
      const structured = line.match(/^([^|]+) \| (\d+(?:\.\d{1,3})?) (pcs|sets|m|service) \| PHP (\d+\.\d{2}) \| PHP (\d+\.\d{2})$/);
      if (structured) return {item:structured[1],note:"",qty:`${structured[2]} ${structured[3]}`,unit:money(Number(structured[4])),amount:money(Number(structured[5])),rawAmount:Number(structured[5])};
      const parts = line.split(/\s*(?:\||,)\s*/).filter(Boolean);
      const amountText = [...parts].reverse().find((part) => /(?:₱|PHP|amount)/i.test(part) && parseMoney(part) > 0);
      const rawAmount = amountText ? parseMoney(amountText) : 0;
      const qty = parts.find((part) => /\b\d+\s*(?:pcs?|pieces?|shirts?|sets?)\b/i.test(part)) || item.qty || "-";
      const unitText = parts.find((part) => part !== amountText && /(?:₱|PHP|unit)/i.test(part) && parseMoney(part) > 0);
      const itemText = parts.find((part) => ![amountText, unitText, qty].includes(part)) || line.replace(amountText || "", "").trim() || itemDisplay(item);
      return {
        item: itemText,
        note: parts.length > 3 ? parts.filter((part) => ![itemText, amountText, unitText, qty].includes(part)).join(" · ") : "",
        qty,
        unit: unitText ? money(parseMoney(unitText)) : unitPriceDisplay(rawAmount, qty),
        amount: rawAmount ? money(rawAmount) : "-",
        rawAmount,
      };
    });
  }

  function parseMoney(value) {
    const text = String(value || "").replace(/[^\d.-]/g, "");
    const number = Number(text);
    return Number.isFinite(number) ? number : 0;
  }

  function quotationSubtotal(rows) {
    return rows.reduce((total, row) => total + amount(row.rawAmount), 0);
  }

  function unitPriceDisplay(total, qtyValue) {
    const qty = Number(String(qtyValue || "").replace(/[^\d.]/g, ""));
    return qty > 0 && total > 0 ? money(Math.round((total / qty) * 100) / 100) : "-";
  }

  function quoteApprovalLabel(item) {
    const stage = quoteStage(item);
    if (stage === "approved") return "Approved";
    if (stage === "sent") return "Awaiting customer response";
    if (isQuoteDraft(item)) return "Draft not sent";
    return "Not requested";
  }

  function statusSubtitle(item, stage) {
    if (stage === "new") return "Unquoted";
    if (stage === "sent") return "Waiting approval";
    if (stage === "approved") return item.odooSO ? "SO created" : "Needs SO";
    return item.status || "Review";
  }

  function internalStatus(item) {
    if (item.odooSO) return "Sales Order Created";
    if (quoteStage(item) === "sent") return "Pending Approval";
    if (quoteStage(item) === "new") return "Pending Quotation";
    return QUOTE_STAGES[quoteStage(item)];
  }

  function customerLink(item) {
    return `trryapparel.com/inquiry/${encodeURIComponent(item.id)}`;
  }

  function inquiryHistory(item) {
    const rows = [];
    if (item.updatedAt) rows.push({ title: "Last Updated", meta: dateTime(item.updatedAt) });
    if (item.quotePublishedAt) rows.push({ title: "Quote Sent", meta: dateTime(item.quotePublishedAt) });
    if (item.quoteApprovedAt) rows.push({ title: "Customer Approved", meta: dateTime(item.quoteApprovedAt) });
    if (item.odooSO) rows.push({ title: "SO Created", meta: item.odooSO });
    rows.push({ title: "Inquiry Created", meta: inquiryTimestamp(item).date });
    return rows;
  }

  function renderOrders({ items, notices = "", schemaNotice = "", renderPayment, renderTracking }) {
    const orders = items.filter(confirmed);
    const stageQuery = query("stage");
    const paymentQuery = query("payment");
    const statusQuery = query("status");
    const orderQuery = query("order");
    const search = state.order.search.toLowerCase();
    const rows = orders.filter((item) => {
      const stage = productionStage(item);
      const readiness = readinessState(item);
      const payment = paymentState(item);
      const dueState = due(item);
      if (stageQuery && stage !== stageQuery) return false;
      if (paymentQuery === "awaiting" && payment.key !== "awaiting") return false;
      const activeStatus = statusQuery || state.order.status;
      if (activeStatus !== "all" && !orderStatusMatches(item, activeStatus)) return false;
      if (state.order.payment !== "all" && payment.key !== state.order.payment && payment.label !== state.order.payment) return false;
      if (state.order.artwork !== "all" && readiness.artworkKey !== state.order.artwork) return false;
      if (state.order.due !== "all" && dueState.key !== state.order.due) return false;
      if (state.order.production !== "all" && stage !== state.order.production) return false;
      if (state.order.owner !== "all" && (item.assignedUserId || "") !== state.order.owner) return false;
      return !search || [orderReference(item), sourceInquiryReference(item), item.id, item.nativeOrderId, item.customer, item.contact, item.service, product(item), item.odooSO, orderOwner(item)].join(" ").toLowerCase().includes(search);
    });
    const selected = findOrderByIdentity(orders, state.orderId || orderQuery);
    const pageSize = Number(state.order.pageSize) || 5;
    const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
    const currentPage = Math.min(Math.max(1, Number(state.order.page) || 1), pageCount);
    if (state.order.page !== currentPage) state.order.page = currentPage;
    const visibleRows = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
    return `<main class="mvp-page ops-board-page mvp-orders-page mvp-orders-dashboard-page" data-dashboard="orders">
      ${ordersDashboardHeader(orders)}
      <p class="mvp-rule mvp-orders-safety-copy">NO CONFIRMED ORDER / DO NOT PRINT</p>
      ${notices}${schemaNotice}
      ${ordersDashboardMetrics(orders)}
      ${ordersStatusTabs(orders, statusQuery || state.order.status)}
      ${ordersDashboardFilterBar(orders)}
      ${ordersDashboardTable(visibleRows, rows.length, currentPage, pageCount, pageSize)}
      ${orderCards(visibleRows)}
      ${orderDrawer(selected, renderPayment, renderTracking)}
    </main>`;
  }

  function orderMetrics(orders) {
    return `<div class="mvp-metrics orders">${metric("Active Orders", orders.filter((item) => !isOrderClosed(item)).length, "/orders", "Confirmed")}${metric("Action Required", orders.filter(orderActionRequired).length, "/orders?due=today", "Work queue", "warning")}${metric("Ready for Production", orders.filter(readyForProduction).length, "/orders?stage=queued", "Gate clear", "lime")}${metric("Overdue", orders.filter((item) => due(item).key === "overdue").length, "/orders?due=overdue", "Orders", "danger")}${metric("Completed", orders.filter((item) => productionStage(item) === "completed").length, "/orders?stage=completed", "Closed")}</div>`;
  }

  function ordersDashboardHeader(orders) {
    return `<header class="mvp-orders-dashboard-header"><div><nav aria-label="Breadcrumb"><span>Home</span><i aria-hidden="true">&rsaquo;</i><strong>Orders</strong></nav><h1>Orders</h1><p>Track payment, release readiness, production progress, and fulfillment.</p></div><aside><strong>${orders.length}</strong><span>Total Orders</span><small>Created from approved inquiries</small></aside></header>`;
  }

  function ordersDashboardMetrics(orders) {
    const rows = [
      ["Awaiting Payment", orders.filter((item) => paymentState(item).key === "awaiting").length, `${orders.filter((item) => paymentState(item).key === "awaiting" && due(item).key === "overdue").length} overdue`, "warning"],
      ["Payment Review", orders.filter((item) => paymentState(item).key === "verification").length, "Proofs submitted", "payment"],
      ["Ready to Release", orders.filter(readyForProduction).length, "Paid and verified", "ready"],
      ["In Production", orders.filter((item) => ACTIVE_STAGES.includes(productionStage(item)) || productionStage(item) === "qc").length, "Active jobs", "active"],
      ["Blocked", orders.filter((item) => productionBlocker(item)).length, "Needs attention", "danger"],
    ];
    return `<section class="mvp-orders-kpis" aria-label="Orders summary">${rows.map(([label, value, hint, tone]) => `<article class="${html(tone)}"><span>${html(label)}</span><strong>${value}</strong><small>${html(hint)}</small></article>`).join("")}</section>`;
  }

  function ordersStatusTabs(orders, activeStatus) {
    const tabs = [
      ["all", "All Orders", orders.length],
      ["needs_action", "Needs Action", orders.filter(orderActionRequired).length],
      ["awaiting_payment", "Awaiting Payment", orders.filter((item) => orderStatusMatches(item, "awaiting_payment")).length],
      ["payment_review", "Payment Review", orders.filter((item) => orderStatusMatches(item, "payment_review")).length],
      ["ready_release", "Ready to Release", orders.filter((item) => orderStatusMatches(item, "ready_release")).length],
      ["in_production", "In Production", orders.filter((item) => orderStatusMatches(item, "in_production")).length],
      ["fulfillment", "Fulfillment", orders.filter((item) => orderStatusMatches(item, "fulfillment")).length],
    ];
    return `<nav class="mvp-orders-status-tabs" aria-label="Order status views">${tabs.map(([value, label, count]) => `<button type="button" data-mvp-order-status="${html(value)}" class="${activeStatus === value ? "active" : ""}" aria-current="${activeStatus === value ? "page" : "false"}">${html(label)} <span>${count}</span></button>`).join("")}</nav>`;
  }

  function ordersDashboardFilterBar(orders) {
    const values = state.order;
    return `<section class="mvp-orders-filter-bar" aria-label="Order filters">
      <label class="mvp-search"><span aria-hidden="true">&#8981;</span><input type="search" data-mvp-filter="order:search" value="${html(values.search)}" placeholder="Search order, customer, item..." /><kbd>Ctrl K</kbd></label>
      ${select("order", "payment", "All Payment States", [["awaiting", "Awaiting Payment"], ["verification", "Payment Review"], ["shop", "Pay at Shop"], ["partial", "Partially Paid"], ["paid", "Paid"], ["correction", "Correction Required"], ["not_set", "Not Set"]], values.payment)}
      ${select("order", "owner", "All Owners", assignmentFilterOptions(), values.owner, true)}
      ${select("order", "due", "All Due Dates", [["overdue", "Overdue"], ["today", "Due today"], ["week", "This week"], ["future", "Future"], ["none", "No date"]], values.due)}
      <button class="mvp-reset-filters" type="button" data-mvp-reset-filters="order"><span aria-hidden="true">&#8634;</span> Reset Filters</button>
    </section>`;
  }

  function ordersDashboardTable(items, total, currentPage, pageCount, pageSize) {
    const headers = ["ORDER", "CUSTOMER", "ITEM", "AMOUNT", "PROGRESS", "DUE", "ACTION"];
    return `<section class="mvp-orders-table-wrap"><div class="mvp-orders-table" role="table" aria-label="Orders dashboard"><div class="mvp-orders-table-head" role="row">${headers.map((header) => `<span role="columnheader">${header}</span>`).join("")}</div><div role="rowgroup">${items.length ? items.map(orderDashboardRow).join("") : empty("NO ORDERS MATCH THIS FILTER")}</div></div>${ordersPagination(total, currentPage, pageCount, pageSize)}</section>`;
  }

  function orderDashboardRow(item) {
    const dueState = due(item);
    const payment = paymentState(item);
    const production = productionDisplay(item);
    const dueParts = dueCellParts(dueState, item);
    const action = orderDashboardAction(item);
    return `<div class="mvp-orders-table-row" data-mvp-open="order" data-mvp-id="${html(item.id)}" role="row" tabindex="0">
      ${orderIdentityCell(item)}
      <span class="mvp-two-line customer"><strong>${html(item.customer || "Unnamed customer")}</strong><small>${html(item.contact || "No contact")} · ${html(orderOwner(item))}</small></span>
      ${twoLineCell(orderSummaryPrimary(item), orderSummarySecondary(item), "summary")}
      <span class="amount">${html(money(amount(item.quotedAmount || item.amountDue)))}</span>
      <span class="mvp-order-progress">${status(orderPaymentDashboardLabel(item), payment.tone)}<small>${html(orderProductionDashboardLabel(item))} · ${html(orderNextAction(item))}</small></span>
      ${twoLineCell(dueParts.primary, dueParts.secondary, `due ${dueState.key}`)}
      <span class="mvp-orders-row-action"><button type="button" data-mvp-open="order" data-mvp-id="${html(item.id)}">${html(action)} <i aria-hidden="true">&rsaquo;</i></button></span>
    </div>`;
  }

  function orderIdentityCell(item) {
    const source = item.sourceType === "native" || sourceInquiryReference(item) !== "Not linked" ? "FROM INQUIRY" : "LEGACY ORDER";
    return `<span class="order-identity">${copyButton(orderReference(item), orderReference(item), "order reference")}<small>${html(source)}</small></span>`;
  }

  function twoLineCell(primary, secondary, className = "") {
    return `<span class="mvp-two-line ${html(className)}"><strong>${html(primary || "-")}</strong><small>${html(secondary || "-")}</small></span>`;
  }

  function orderSummaryPrimary(item) {
    const itemText = itemDisplay(item);
    const qtyText = String(item.qty || "").trim();
    if (!qtyText || itemText.toLowerCase().includes(qtyText.toLowerCase())) return itemText;
    return `${itemText} x ${qtyText}`;
  }

  function orderSummarySecondary(item) {
    return [serviceDisplay(item), fulfillment(item)].filter((value) => value && value !== "-" && value !== "Not set").join(" / ") || product(item);
  }

  function orderPaymentDashboardLabel(item) {
    const payment = paymentState(item);
    if (payment.key === "awaiting") return "Balance due";
    if (payment.key === "verification") return "For verification";
    if (payment.key === "paid") return "Verified";
    if (payment.key === "partial") return `${money(Math.max(amount(item.quotedAmount || item.amountDue) - amount(item.paymentVerifiedAmount || item.paymentConfirmedAmount), 0))} balance`;
    if (payment.key === "shop") return "Pay at shop";
    return toTitleCase(payment.label.replace(/_/g, " "));
  }

  function orderProductionDashboardLabel(item) {
    const production = productionDisplay(item);
    if (productionBlocker(item)) return "BLOCKED";
    if (production.key === "queued" && production.label === "QUEUED FOR PRODUCTION") return production.label;
    if (productionStage(item) === "queued") return readyForProduction(item) ? "READY" : "NOT READY";
    if (["printing", "embroidery", "screen_printing"].includes(production.key)) return "IN PRODUCTION";
    return production.label;
  }

  function orderProductionDashboardTone(item, production) {
    if (productionBlocker(item)) return "overdue";
    if (production?.key === "queued" && production.label === "QUEUED FOR PRODUCTION") return production.tone;
    if (productionStage(item) === "queued") return readyForProduction(item) ? "ready" : "queued";
    return production.tone;
  }

  function dueCellParts(dueState, item) {
    if (!item.dueDate) return { primary: "No date", secondary: "-" };
    const date = new Date(`${item.dueDate}T00:00:00`);
    const primary = Number.isNaN(date.getTime()) ? "No date" : date.toLocaleDateString("en-US", { month: "short", day: "2-digit" });
    const secondary = dueState.label.includes(" / ") ? dueState.label.split(" / ").pop() : dueState.key === "future" ? "Upcoming" : dueState.label;
    return { primary, secondary };
  }

  function orderNextAction(item) {
    const payment = paymentState(item);
    if (productionBlocker(item)) return "RESOLVE BLOCKER";
    if (payment.key === "verification") return "REVIEW PAYMENT";
    if (!paymentSatisfiesProductionGate(item)) return "AWAITING PAYMENT";
    if (readyForProduction(item)) return "READY TO RELEASE";
    if (ACTIVE_STAGES.includes(productionStage(item)) || productionStage(item) === "qc") return "UPDATE PRODUCTION";
    if (["ready", "completed"].includes(productionStage(item))) return "FULFILLMENT";
    return "REVIEW ORDER";
  }

  function orderNextActionTone(item) {
    const action = orderNextAction(item);
    if (action === "RESOLVE BLOCKER") return "overdue";
    if (["AWAITING PAYMENT", "REVIEW PAYMENT"].includes(action)) return "payment";
    if (action === "READY TO RELEASE") return "ready";
    if (action === "FULFILLMENT") return "completed";
    return "queued";
  }

  function orderDashboardAction(item) {
    const action = orderNextAction(item);
    if (action === "RESOLVE BLOCKER") return "Resolve";
    if (action === "REVIEW PAYMENT") return "Review";
    if (action === "READY TO RELEASE") return "Release";
    if (action === "UPDATE PRODUCTION") return "Update";
    if (action === "FULFILLMENT") return "Open";
    return "Open";
  }

  function orderStatusMatches(item, statusValue) {
    if (statusValue === "all") return true;
    if (statusValue === "needs_action") return orderActionRequired(item);
    if (statusValue === "awaiting_payment") return paymentState(item).key === "awaiting";
    if (statusValue === "payment_review") return paymentState(item).key === "verification";
    if (statusValue === "ready_release") return readyForProduction(item);
    if (statusValue === "in_production") return ACTIVE_STAGES.includes(productionStage(item)) || productionStage(item) === "qc";
    if (statusValue === "fulfillment") return ["ready", "completed"].includes(productionStage(item));
    return true;
  }

  function ordersPagination(total, currentPage, pageCount, pageSize) {
    if (!total) return `<footer class="mvp-orders-pagination"><span>Showing 0 orders</span></footer>`;
    const start = (currentPage - 1) * pageSize + 1;
    const end = Math.min(total, currentPage * pageSize);
    const pages = Array.from({ length: pageCount }, (_, index) => index + 1).slice(0, 5);
    return `<footer class="mvp-orders-pagination"><span>Showing ${start} to ${end} of ${total} ${total === 1 ? "order" : "orders"}</span><nav aria-label="Orders pagination"><button type="button" data-mvp-order-page="${Math.max(1, currentPage - 1)}" ${currentPage === 1 ? "disabled" : ""}>&lsaquo;</button>${pages.map((page) => `<button type="button" data-mvp-order-page="${page}" class="${page === currentPage ? "active" : ""}" aria-current="${page === currentPage ? "page" : "false"}">${page}</button>`).join("")}<button type="button" data-mvp-order-page="${Math.min(pageCount, currentPage + 1)}" ${currentPage === pageCount ? "disabled" : ""}>&rsaquo;</button><small>${pageSize} / page</small></nav></footer>`;
  }

  function ordersTable(items) {
    return table("orders", ["Order", "Customer", "Item", "Qty", "Readiness", "Payment", "Due Date", "Production", "Owner"], items.map((item) => {
      const dueState = due(item);
      const readiness = readinessState(item);
      const payment = paymentState(item);
      const production = productionDisplay(item);
      return row("order", item.id, [
        copyButton(orderReference(item), orderReference(item), "order reference"),
        strong(item.customer || "Unnamed customer"),
        cell(itemDisplay(item)),
        cell(item.qty || "-"),
        readinessCell(readiness),
        status(payment.label, payment.tone),
        `<span class="mvp-due ${dueState.key}" title="${html(dueState.label)}">${html(dueShortLabel(dueState, item))}</span>`,
        productionCell(production),
        cell(orderOwner(item)),
      ]);
    }), "NO ORDERS MATCH THIS FILTER");
  }

  function orderCards(items) {
    return `<section class="mvp-order-card-list">${items.length ? items.map(orderMobileCard).join("") : empty("NO ORDERS MATCH THIS FILTER")}</section>`;
  }

  function orderMobileCard(item) {
    const readiness = readinessState(item);
    const payment = paymentState(item);
    const production = productionDisplay(item);
    const dueState = due(item);
    const action = orderActionRequired(item) ? `<span class="mvp-order-action-required">ACTION REQUIRED</span>` : "";
    return `<article class="mvp-order-mobile-card" data-mvp-open="order" data-mvp-id="${html(item.id)}" role="button" tabindex="0"><div class="mvp-order-mobile-header"><div>${copyButton(orderReference(item), orderReference(item), "order reference")}<strong>${html(item.customer || "Unnamed customer")}</strong></div>${status(production.label, production.tone)}</div><div class="mvp-order-mobile-summary"><strong>${html(itemDisplay(item))} ${String.fromCharCode(183)} ${html(item.qty || "-")}</strong><span>${html(readiness.summary)}</span>${status(payment.label, payment.tone)}</div><div class="mvp-order-mobile-meta"><span>Due: ${html(dueShortLabel(dueState, item))}</span><span>Owner: ${html(orderOwner(item))}</span>${action}</div></article>`;
  }

  function orderDrawer(item, renderPayment, renderTracking) {
    if (!item) return "";
    const gate = productionGate(item);
    const activeTab = orderDrawerTabs().some((tab) => tab.key === state.orderTab) ? state.orderTab : "overview";
    const body = {
      overview: orderDrawerOverview(item),
      requirements: orderDrawerRequirements(item, gate),
      payment: orderDrawerPayment(item, renderPayment),
      fulfillment: orderDrawerFulfillment(item, renderTracking),
      history: orderDrawerHistory(item),
    }[activeTab];
    return `<button class="mvp-drawer-backdrop" data-mvp-close type="button" aria-label="Close details"></button><aside class="mvp-drawer order mvp-order-drawer" aria-label="Order details">
      ${orderDrawerHeader(item)}
      ${orderDrawerTabRow(activeTab)}
      <div class="mvp-drawer-body mvp-order-drawer-body">${body}</div>
      <footer class="mvp-drawer-footer mvp-order-drawer-footer">${orderDrawerFooter(item, gate, activeTab)}</footer>
    </aside>`;
  }

  function orderDrawerHeader(item) {
    const statusState = orderOperationalState(item);
    const reference = orderReference(item);
    const meta = [item.contact, shortDate(item.quoteApprovedAt || item.updatedAt), item.source || "Source not set"].filter(Boolean).join(" / ");
    return `<header class="mvp-order-drawer-header"><div class="mvp-order-header-top"><mark class="${html(statusState.tone)}">${html(statusState.label)}</mark><button type="button" data-mvp-close aria-label="Close details">X</button></div><div class="mvp-order-code-row"><code>${html(reference)}</code>${copyButton("COPY", reference, "order reference")}</div><h2>${html(item.customer || "Unnamed customer")}</h2><p>${html(meta || "No contact/date/source")}</p></header>`;
  }

  function orderDrawerTabs() {
    return [
      ["overview", "Overview"],
      ["requirements", "Requirements"],
      ["payment", "Payment"],
      ["fulfillment", "Fulfillment"],
      ["history", "History"],
    ].map(([keyValue, label]) => ({ key: keyValue, label }));
  }

  function orderDrawerTabRow(activeTab) {
    return `<nav class="mvp-order-drawer-tabs" aria-label="Order drawer tabs">${orderDrawerTabs().map((tab) => `<button type="button" data-mvp-order-tab="${tab.key}" class="${activeTab === tab.key ? "active" : ""}" aria-selected="${activeTab === tab.key ? "true" : "false"}">${html(tab.label)}</button>`).join("")}</nav>`;
  }

  function orderDrawerOverview(item) {
    return `${orderCustomerIdentitySummary(item)}<section class="mvp-order-panel"><h3>ORDER SUMMARY</h3><div class="mvp-order-detail-list">
      ${detailLine("Product", itemDisplay(item))}
      ${detailLine("Quantity", quantityDisplay(item))}
      ${detailLine("Sizes", item.sizeBreakdown || "Not set")}
      ${detailLine("Color", item.color || item.garmentColor || messageValue(item.message, ["Color", "Garment Color"]) || "Not set")}
      ${detailLine("Due Date", dueShortLabel(due(item), item))}
      ${detailLine("Assigned Staff", assigned(item))}
      ${detailLine("Fulfillment", fulfillment(item))}
      ${detailLine("Artwork", artworkLabel(item))}
      ${detailLine("Payment", orderPaymentReadinessSummary(item))}
    </div></section>`;
  }

  function orderDrawerRequirements(item, gate) {
    const rows = orderRequirementRows(item, gate);
    const error = state.orderReadinessError ? `<p class="mvp-inline-error">${html(state.orderReadinessError)}</p>` : "";
    return `<section class="mvp-order-panel"><h3>PRODUCTION REQUIREMENTS</h3><div class="mvp-order-requirements">${rows.map((row) => requirementRow(row, item)).join("")}</div>${orderReadinessPanel(item)}${error}<p class="mvp-inline-note">Derived from existing Order readiness rules. No persisted checklist is created.</p></section>`;
  }

  function orderRequirementRows(item, gate) {
    return [
      { key: "product", label: "Product and quantity", ok: Boolean(product(item) && product(item) !== "Not set" && item.service && item.qty), mapsTo: "product/service/qty" },
      { key: "due_date", label: "Agreed due date inherited", ok: Boolean(item.dueDate), mapsTo: "dueDate" },
      { key: "artwork", label: "Artwork approval inherited", ok: orderArtworkKey(item) === "approved", mapsTo: "artworkStatus" },
      { key: "staff", label: "Assigned production staff", ok: hasAssignedStaff(item), mapsTo: "assignedUserId/assignedStaff", action: "ASSIGN STAFF" },
      { label: "Payment requirement · 70% minimum", ok: paymentSatisfiesProductionGate(item), mapsTo: "paymentStatus + verified/confirmed amount" },
      { label: "No revision or explicit blocker", ok: key(item.artworkStatus) !== "revision_requested" && !productionBlocker(item), mapsTo: "artworkStatus + blockedReason" },
    ].map((row) => ({ ...row, blocking: gate.some((entry) => row.mapsTo.toLowerCase().includes(String(entry).split(" ")[0])) || (!row.ok && row.label === "Payment requirement") || (!row.ok && productionBlocker(item)) }));
  }

  function requirementRow(row, item) {
    const action = !row.ok && row.action && hasNativeOrderAuthority(item)
      ? `<button type="button" data-mvp-readiness-action="${html(row.key)}" data-mvp-readiness-id="${html(item.id)}">${html(row.action)}</button>`
      : "";
    return `<div class="${row.ok ? "pass" : "fail"}"><span aria-hidden="true">${row.ok ? "READY" : "BLOCKED"}</span><strong>${html(row.label)}</strong><small>${html(row.ok ? "Ready" : "Needs attention")} / ${html(row.mapsTo)}</small>${action}</div>`;
  }

  function orderReadinessPanel(item) {
    if (!state.orderReadinessAction || state.orderReadinessAction.id !== item.id) return "";
    const mode = state.orderReadinessAction.mode;
    if (mode === "staff") {
      const disabled = assignmentControlsDisabled();
      return `<article class="mvp-order-readiness-editor" data-mvp-readiness-editor="${html(item.id)}"><h4>ASSIGN STAFF</h4><label><span>Production staff</span><select data-mvp-readiness-field="assignedUserId" ${disabled ? "disabled" : ""}>${assignmentSelectOptions(item.assignedUserId, assignmentLegacyValue(item), "Unassigned")}</select></label>${assignmentNotice()}<div><button type="button" class="mvp-primary-action" data-mvp-save-readiness="${html(item.id)}" data-mvp-readiness-save-mode="staff" ${disabled ? "disabled" : ""}>SAVE ASSIGNMENT</button><button type="button" class="mvp-secondary-action" data-mvp-cancel-readiness="${html(item.id)}">CANCEL</button></div></article>`;
    }
    return "";
  }

  function orderDrawerPayment(item, renderPayment) {
    const paymentForm = hasNativeOrderAuthority(item) && typeof renderPayment === "function" ? renderPayment(item) : "";
    return `<section class="mvp-order-panel"><h3>PAYMENT SUMMARY</h3><div class="mvp-order-detail-list">
      ${detailLine("Payment State", orderPaymentDashboardLabel(item))}
      ${detailLine("Payment Method", paymentMethodLabel(item.paymentMethod))}
      ${detailLine("Payment Type", paymentTypeLabel(item.paymentType))}
      ${detailLine("Quote Total", money(amount(item.quotedAmount)))}
      ${detailLine("Confirmed Amount", money(amount(item.paymentVerifiedAmount || item.paymentConfirmedAmount)))}
      ${detailLine("70% minimum", money(depositCents(item.quotedAmount) / 100))}
      ${detailLine("Balance due", money(orderPaymentBalance(item)))}
      ${detailLine("Balance", money(orderPaymentBalance(item)))}
      ${detailLine("Reference", item.paymentReference || "Not set")}
      ${detailLine("Verified Date", dateTime(item.paymentVerifiedAt || item.paymentConfirmedAt))}
    </div></section>${paymentForm}`;
  }

  function orderDrawerFulfillment(item, renderTracking) {
    const trackingForm = hasNativeOrderAuthority(item) && typeof renderTracking === "function" ? renderTracking(item) : "";
    return `<section class="mvp-order-panel"><h3>FULFILLMENT</h3><div class="mvp-order-detail-list">
      ${detailLine("Method", fulfillment(item))}
      ${detailLine("Customer Tracking", tracking(item))}
      ${detailLine("Contact", item.contact || "Not set")}
      ${detailLine("Address", item.deliveryAddress || item.address || messageValue(item.message, ["Delivery Address", "Address"]) || "Not set")}
      ${detailLine("Sub-status", tracking(item))}
      ${detailLine("Customer Note", item.trackingNote || customerNotes(item) || "Not set")}
    </div><p class="mvp-inline-note">${key(item.fulfillmentMethod)==="pickup" ? "Collect the remaining balance and release the order in POS → Orders &amp; Invoices." : "Production packing/QC handoff remains in Production."}</p></section>${trackingForm ? `<section class="mvp-order-panel readonly"><h3>TRACKING CONTRACT</h3><p class="mvp-inline-note">Customer tracking writes remain on the existing inquiry bridge outside this drawer phase.</p></section>` : ""}`;
  }

  function orderDrawerHistory(item) {
    const rows = orderHistoryRows(item);
    return `<section class="mvp-order-panel"><h3>HISTORY</h3><div class="mvp-order-history">${rows.map((row) => `<article><i aria-hidden="true"></i><strong>${html(row.title)}</strong><span>${html(row.when)}</span><small>${html(row.source)}</small></article>`).join("")}</div></section>`;
  }

  function orderHistoryRows(item) {
    const rows = [];
    if (Array.isArray(item.paymentHistory)) item.paymentHistory.forEach((entry) => rows.push({ title: `Payment confirmed${entry.amount ? ` ${money(entry.amount)}` : ""}`, when: dateTime(entry.confirmedAt), source: "Persisted payment_history" }));
    if (item.paymentConfirmedAt || item.paymentVerifiedAt) rows.push({ title: "Payment confirmed", when: dateTime(item.paymentConfirmedAt || item.paymentVerifiedAt), source: "Derived from payment fields" });
    if (item.productionUpdatedAt && (releasedNativeOrder(item) || productionStage(item) !== "queued")) rows.push({ title: "Released to production", when: dateTime(item.productionUpdatedAt), source: "Derived from production fields" });
    if (item.productionStartedAt) rows.push({ title: "Production started", when: dateTime(item.productionStartedAt), source: "Persisted production start fields" });
    if (item.quoteApprovedAt) rows.push({ title: "Quotation approved", when: dateTime(item.quoteApprovedAt), source: "Derived from quote approval" });
    if (item.orderCreatedAt || item.createdAt || item.updatedAt) rows.push({ title: "Order created", when: dateTime(item.orderCreatedAt || item.createdAt || item.updatedAt), source: sourceInquiryReference(item) !== "Not linked" ? `Derived from source inquiry ${sourceInquiryReference(item)}` : "Derived from order data" });
    if (!rows.length) rows.push({ title: "No history events available", when: "Not set", source: "No persisted event rows found" });
    return rows;
  }

  function orderDrawerFooter(item, gate, activeTab) {
    if (!hasNativeOrderAuthority(item)) return `<button class="mvp-secondary-action" type="button" disabled title="Historical Order compatibility records are read only.">Historical Read Only</button>`;
    const statusState = orderOperationalState(item);
    if (["awaiting_payment", "payment_review"].includes(statusState.key)) return `<button class="mvp-primary-action" type="button" data-mvp-order-tab="payment">${statusState.key === "payment_review" ? "Review Payment" : "Record Payment"}</button><button class="mvp-secondary-action" type="button" data-mvp-order-tab="requirements">Requirements</button>`;
    if (statusState.key === "blocked") return `<button class="mvp-secondary-action" type="button" data-mvp-order-tab="requirements">Review Blocker</button><button class="mvp-secondary-action" type="button" disabled title="${html(productionBlocker(item) || gate.join(", "))}">Resolve Blocker</button>`;
    if (statusState.key === "ready_to_release") return orderReleaseFooter(item, gate);
    if (statusState.key === "released") return orderFooterAction(item, gate);
    return `<button class="mvp-secondary-action" type="button" data-mvp-order-tab="${activeTab === "requirements" ? "overview" : "requirements"}">${activeTab === "requirements" ? "View Overview" : "View Requirements"}</button>`;
  }

  function orderReleaseFooter(item, gate) {
    const disabled = state.orderReleaseId === item.id || gate.length;
    const error = state.orderReleaseError ? `<small class="mvp-inline-error">${html(state.orderReleaseError)}</small>` : "";
    return `<button class="mvp-primary-action" type="button" data-mvp-release-order="${html(item.id)}" ${disabled ? "disabled" : ""}>${state.orderReleaseId === item.id ? "RELEASING..." : "RELEASE TO PRODUCTION"}</button><button class="mvp-secondary-action" type="button" data-mvp-order-tab="requirements">Requirements</button>${gate.length ? `<small title="${html(gate.join(", "))}">Resolve before release: ${html(gate.join(", "))}</small>` : ""}${error}`;
  }

  function orderOperationalState(item) {
    const payment = paymentState(item);
    const stage = displayProductionStage(item);
    if (productionBlocker(item)) return { key: "blocked", label: "BLOCKED", tone: "overdue" };
    if (releasedNativeOrder(item) && stage === "queued") return { key: "released", label: "QUEUED FOR PRODUCTION", tone: "ready" };
    if (payment.key === "verification") return { key: "payment_review", label: "PAYMENT REVIEW", tone: "payment" };
    if (!paymentSatisfiesProductionGate(item)) return { key: "awaiting_payment", label: "AWAITING PAYMENT", tone: "payment" };
    if (stage === "queued" && readyForProduction(item)) return { key: "ready_to_release", label: "READY TO RELEASE", tone: "ready" };
    if (stage === "queued") return { key: "not_ready", label: "NOT READY", tone: "queued" };
    if (["ready", "completed"].includes(stage)) return { key: "released", label: productionDisplay(item).label, tone: "completed" };
    return { key: "released", label: "QUEUED FOR PRODUCTION", tone: "ready" };
  }

  function orderPaymentBalance(item) {
    return Math.max(amount(item.quotedAmount || item.amountDue) - amount(item.paymentVerifiedAmount || item.paymentConfirmedAmount), 0);
  }

  function orderPaymentReadinessSummary(item) {
    const payment = paymentState(item);
    if (payment.key === "paid") return `Confirmed / ${money(amount(item.paymentVerifiedAmount || item.paymentConfirmedAmount))}`;
    if (payment.key === "verification") return "Payment proof requires admin review";
    return `${orderPaymentDashboardLabel(item)} / ${money(orderPaymentBalance(item))} due`;
  }

  function detailLine(label, value) {
    return `<div><span>${html(label)}</span><strong>${html(value || "Not set")}</strong></div>`;
  }

  function orderReference(item) {
    return String(item.orderCode || item.orderReference || item.reference || item.code || item.odooSO || humanReadableId(item.id) || "Local order").trim();
  }

  function nativeOrderReference(item) {
    return String(item.nativeOrderReference || item.nativeOrder?.orderReference || "").trim();
  }

  function findOrderByIdentity(items, value) {
    const rows = Array.isArray(items) ? items : [];
    const nativeMatch = rows.find((item) => item?.sourceType === "native" && matchesOrderIdentity(item, value));
    return nativeMatch || rows.find((item) => matchesOrderIdentity(item, value)) || null;
  }

  function matchesOrderIdentity(item, value) {
    const target = identity(value);
    if (!target) return false;
    return [
      item?.nativeOrderId,
      item?.orderReference,
      item?.id,
      item?.sourceInquiryId,
      item?.sourceInquiryReference,
      item?.orderCode,
      item?.reference,
      item?.code,
      item?.odooSO,
    ].some((candidate) => identity(candidate) === target);
  }

  function identity(value) {
    return String(value || "").trim().toLowerCase();
  }

  function hasExistingOrder(item) {
    return Boolean(String(item.orderCode || item.orderReference || item.reference || item.code || item.odooSO || "").trim());
  }

  function sourceInquiryReference(item) {
    const explicit = String(item.sourceInquiryReference || item.sourceInquiryId || item.inquiryReference || item.inquiryId || item.convertedFrom || "").trim();
    if (explicit) return explicit;
    const orderRef = orderReference(item);
    const readableId = humanReadableId(item.id);
    if (readableId && readableId !== orderRef && readableId !== item.odooSO) return readableId;
    return "Not linked";
  }

  function humanReadableId(value) {
    const text = String(value || "").trim();
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(text) ? "" : text;
  }

  function paymentSatisfiesProductionGate(item) {
    return productionDepositMet(item);
  }
  function isReleasedToProduction(item) {
    if (!confirmed(item) || !hasNativeOrderAuthority(item) || !String(item.sourceInquiryId || "").trim()) return false;
    const status = key(item.status);
    if (["lost", "cancelled", "canceled"].includes(status)) return false;
    if (releasedNativeOrder(item)) return true;
    const stage = productionStage(item);
    if ([...ACTIVE_STAGES, "qc", "ready", "completed"].includes(stage)) return true;
    return false;
  }
  function orderFooterAction(item, gate) {
    const stage = displayProductionStage(item);
    if (stage === "completed") return orderFulfillmentFooter(item);
    if (releasedNativeOrder(item) && stage === "queued") return `<button class="mvp-primary-action" data-mvp-route="/production?order=${encodeURIComponent(item.id)}" type="button">Open Production &rarr;</button>`;
    if (stage !== "queued") return `<button class="mvp-primary-action" data-mvp-route="/production?order=${encodeURIComponent(item.id)}" type="button">Open Production &rarr;</button>`;
    if (readyForProduction(item)) return `<button class="mvp-primary-action" data-mvp-route="/production?order=${encodeURIComponent(item.id)}" type="button">Release to Production</button>`;
    return `<button class="mvp-secondary-action" type="button" disabled title="${html(gate.join(", ") || "Order requirements are incomplete")}">View Requirements</button>`;
  }
  function readinessState(item) {
    const artworkKey = orderArtworkKey(item);
    const artwork = artworkKey === "approved" ? "ART APPROVED" : artworkKey === "revision" ? "REVISION NEEDED" : artworkKey === "pending" ? "ART PENDING" : "NOT SET";
    const fulfill = fulfillment(item).toUpperCase();
    return { artwork, artworkKey, fulfillment: fulfill, summary: `${artwork} ${String.fromCharCode(183)} ${fulfill}` };
  }

  function orderArtworkKey(item) {
    const value = key(item.artworkStatus);
    if (value === "approved") return "approved";
    if (value === "revision_requested") return "revision";
    if (item.artworkUrl || ["submitted", "under_review", "approval_required"].includes(value)) return "pending";
    return "not_set";
  }

  function paymentState(item) {
    const value = key(item.paymentStatus);
    const dueAmount = amount(item.amountDue || item.quotedAmount);
    const paidAmount = amount(item.paymentVerifiedAmount || item.paymentConfirmedAmount);
    if (["confirmed", "paid", "full_payment_confirmed"].includes(value)) return { key: "paid", label: "PAID", tone: "completed" };
    if (["down_payment_confirmed", "partially_paid"].includes(value)) return { key: "partial", label: "PARTIALLY PAID", tone: "payment" };
    if (["pay_at_shop", "payment_pending_at_shop"].includes(value)) return { key: "shop", label: "PAY AT SHOP", tone: "payment" };
    if (["correction_required"].includes(value)) return { key: "correction", label: "CORRECTION REQUIRED", tone: "overdue" };
    if (["proof_submitted", "under_review"].includes(value)) return { key: "verification", label: "FOR VERIFICATION", tone: "payment" };
    if (["50_dp", "50%_dp", "half_down", "half_deposit"].includes(value) || key(item.paymentLabel) === "50%_dp" || key(item.paymentLabel) === "50_dp") return { key: "deposit", label: paidAmount && dueAmount && paidAmount * 2 === dueAmount ? "50% DP" : "PARTIAL", tone: "payment" };
    if (["partial", "deposit", "down_payment"].includes(value)) return { key: "partial", label: "PARTIAL", tone: "payment" };
    if (["required", "awaiting_payment", "unpaid"].includes(value)) return { key: "awaiting", label: "UNPAID", tone: "overdue" };
    if (paidAmount > 0 && dueAmount > paidAmount) return { key: "partial", label: "PARTIAL", tone: "payment" };
    return { key: "not_set", label: "NOT SET", tone: "queued" };
  }

  function orderPaymentSummary(item) {
    const total = amount(item.quotedAmount);
    const dueAmount = amount(item.amountDue || item.quotedAmount);
    const selected = amount(item.paymentSelectedAmount);
    const paid = amount(item.paymentVerifiedAmount || item.paymentConfirmedAmount);
    const balance = Math.max(total - paid, 0);
    const payment = paymentState(item);
    return detailSection("Payment", [["Payment State", payment.label], ["Payment Method", paymentMethodLabel(item.paymentMethod)], ["Payment Type", paymentTypeLabel(item.paymentType)], ["Selected Amount", selected ? money(selected) : "Not selected"], ["Reference", item.paymentReference || "Not set"], ["Customer Note", item.paymentCustomerNote || "Not set"], ["Quote Total", money(total)], ["Amount Due", money(dueAmount)], ["Amount Verified", money(paid)], ["Balance", money(balance)], ["Verified At", dateTime(item.paymentVerifiedAt || item.paymentConfirmedAt)]]);
  }
  function productionDisplay(item) {
    const rawStage = productionStage(item);
    const stage = displayProductionStage(item);
    const block = blockedReason(item);
    if (FIRST_PRODUCTION_STATIONS.includes(rawStage) && !productionStarted(item)) return { key: "queued", label: "QUEUED FOR PRODUCTION", tone: "queued" };
    if (stage === "queued") {
      const gate = productionGate(item);
      if (gate.length) return { key: "blocked", label: "BLOCKED", tone: "overdue", detail: gate.join(", ") };
      return { key: stage, label: "READY", tone: "ready" };
    }
    if (stage === "qc") return { key: stage, label: "QC", tone: stage };
    if (stage === "ready") return { key: stage, label: fulfillment(item) === "Delivery" ? "READY FOR DELIVERY" : "READY FOR PICKUP", tone: "ready" };
    if (stage === "completed") return { key: stage, label: "COMPLETED", tone: "completed" };
    if (FIRST_PRODUCTION_STATIONS.includes(stage) && !productionStarted(item)) return { key: "queued", label: "QUEUED FOR PRODUCTION", tone: "queued" };
    return { key: stage, label: stage === "screen_printing" ? "SCREEN PRINTING" : stage === "embroidery" ? "EMBROIDERY" : "IN PRODUCTION", tone: stage };
  }

  function orderOwner(item) {
    return item.orderOwner || item.assignedStaff || item.assigned || "Unassigned";
  }

  function isOrderClosed(item) {
    const status = key(item.status);
    return productionStage(item) === "completed" || ["lost", "cancelled", "canceled"].includes(status);
  }

  function orderActionRequired(item) {
    if (isOrderClosed(item)) return false;
    const dueState = due(item);
    return Boolean(blockedReason(item) || dueState.key === "today" || dueState.key === "overdue" || orderArtworkKey(item) !== "approved" || !paymentSatisfiesProductionGate(item));
  }

  function readyForProduction(item) {
    return Boolean(hasNativeOrderAuthority(item) && !releasedNativeOrder(item) && productionStage(item) === "queued" && product(item) && product(item) !== "Not set" && item.service && item.qty && item.dueDate && orderArtworkKey(item) === "approved" && hasAssignedStaff(item) && paymentSatisfiesProductionGate(item) && !blockedReason(item));
  }

  function readinessCell(readiness) {
    return `<span class="mvp-readiness-cell" title="${html(readiness.summary)}"><strong>${html(readiness.artwork)}</strong><small>${html(readiness.fulfillment)}</small></span>`;
  }

  function productionCell(production) {
    return `<span class="mvp-production-state"><b>${html(production.label)}</b>${production.detail ? `<small>${html(production.detail)}</small>` : ""}</span>`;
  }

  function jobReference(item) {
    return orderReference(item);
  }

  function productionMethod(item) {
    return serviceDisplay(item) === "-" ? "Not set" : serviceDisplay(item);
  }

  function productionMethods(items) {
    return [...new Set(items.map(productionMethod).filter((value) => value && value !== "Not set"))].sort();
  }

  function quantityDisplay(item) {
    const quantity = String(item.qty || "").trim();
    const sizes = String(item.sizeBreakdown || "").trim();
    if (!quantity) return "-";
    if (!sizes) return quantity;
    const trailingBreakdown = quantity.match(/\(([^)]+)\)\s*$/);
    if (!trailingBreakdown) return quantity;
    const normalize = (value) => String(value || "").replace(/\s+/g, "").toLowerCase();
    if (normalize(trailingBreakdown[1]) !== normalize(sizes)) return quantity;
    return quantity.slice(0, trailingBreakdown.index).trim() || quantity;
  }

  function productionBlocker(item) {
    return item.blockedReason || "";
  }

  function productionStartedByLabel(item) {
    const actorId = String(item.productionStartedBy || item.production_started_by || "").trim();
    if (!actorId) return "Not set";
    return assignmentName(findAssignmentUser(actorId)) || actorId;
  }

  function productionMetaLine(item) {
    return [item.contact, item.dueDate ? dateShort(item.dueDate) : "", item.source ? `via ${item.source}` : ""].filter(Boolean).join(" / ");
  }

  function dueShortLabel(dueState, item) {
    if (dueState.key === "overdue") return "OVERDUE";
    if (dueState.key === "today") return "TODAY";
    if (dueState.key === "completed") return "COMPLETED";
    if (!item.dueDate) return "NO DATE";
    const date = new Date(`${item.dueDate}T00:00:00`);
    return Number.isNaN(date.getTime()) ? "NO DATE" : date.toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase();
  }
  function productionSlipActions(item){
    const inquiryRef=sourceInquiryReference(item);
    if(!/^TRY-POS-/.test(inquiryRef))return '';
    currentJobSlip=buildProductionSlip(item,{released:releasedNativeOrder(item),gateClear:productionGate(item).length===0&&paymentSatisfiesProductionGate(item),ref:jobReference(item),inquiryRef,assigned:assigned(item)});
    return currentJobSlip?`<button class="mvp-secondary-action" type="button" data-mvp-thermal-job>Print Job Sheet / PDF</button>`:`<small>Job sheet unavailable: verify released order and complete approved placement specifications.</small>`;
  }
  function renderProduction({ items, notices = "", schemaNotice = "" }) {
    currentJobSlip=null;
    const orders = items.filter(confirmed);
    const productionJobs = orders.filter(isReleasedToProduction);
    const statusQuery = query("status");
    const dueQuery = query("due");
    const staffQuery = query("staff");
    const methodQuery = query("method");
    const blockerQuery = query("blocker");
    const search = state.production.search.toLowerCase();
    const rows = productionJobs.filter((item) => {
      const stateInfo = productionWorkflowState(item);
      const blocker = productionBlocker(item);
      const method = productionMethod(item);
      const dueState = due(item);
      const activeStatus = statusQuery || state.production.status;
      if (activeStatus !== "all" && !productionStatusMatches(item, activeStatus)) return false;
      if (dueQuery && dueState.key !== dueQuery) return false;
      if (staffQuery && assigned(item) !== staffQuery) return false;
      if (methodQuery && method !== methodQuery) return false;
      if (blockerQuery === "blocked" && !blocker) return false;
      if (blockerQuery === "clear" && blocker) return false;
      if (state.production.stage !== "all" && stateInfo.key !== state.production.stage) return false;
      if (state.production.staff !== "all" && (item.assignedUserId || "") !== state.production.staff) return false;
      if (state.production.method !== "all" && method !== state.production.method) return false;
      if (state.production.due !== "all" && dueState.key !== state.production.due) return false;
      if (state.production.blocker === "blocked" && !blocker) return false;
      if (state.production.blocker === "clear" && blocker) return false;
      return !search || [jobReference(item), orderReference(item), sourceInquiryReference(item), item.customer, method, itemDisplay(item), product(item), assigned(item)].join(" ").toLowerCase().includes(search);
    });
    const selectedId = state.productionId || query("order");
    const selected = findOrderByIdentity(productionJobs, selectedId);
    const pageSize = Number(state.production.pageSize) || 5;
    const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
    const currentPage = Math.min(Math.max(1, Number(state.production.page) || 1), pageCount);
    if (state.production.page !== currentPage) state.production.page = currentPage;
    const visibleRows = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
    return `<main class="mvp-page ops-board-page mvp-production-page mvp-production-dashboard-page" data-dashboard="production">
      ${productionDashboardHeader(productionJobs)}
      <p class="mvp-rule">RELEASED ORDERS ONLY</p>${notices}${schemaNotice}
      ${productionDashboardMetrics(productionJobs)}
      ${productionStatusTabs(productionJobs, statusQuery || state.production.status)}
      ${productionDashboardFilterBar(productionJobs)}
      ${productionDashboardTable(visibleRows, rows.length, currentPage, pageCount, pageSize)}
      ${productionCards(visibleRows)}
      ${productionDrawer(selected)}
    </main>`;
  }

  function productionDashboardHeader(jobs) {
    const active = jobs.filter((item) => productionWorkflowState(item).key !== "completed").length;
    return `<header class="mvp-production-dashboard-header"><div><nav aria-label="Breadcrumb"><span>Home</span><i aria-hidden="true">&rsaquo;</i><strong>Production</strong></nav><h1>Production</h1><p>Track released jobs from queue through production completion.</p></div><aside><strong>${active}</strong><span>Active Jobs</span><small>Released from confirmed orders</small></aside></header>`;
  }

  function productionDashboardMetrics(jobs) {
    const rows = [
      ["Queued", jobs.filter((item) => productionWorkflowState(item).key === "queued").length, "Ready to schedule", "queued"],
      ["Ready", jobs.filter((item) => productionWorkflowState(item).key === "ready").length, "Ready for fulfillment", "ready"],
      ["In Production", jobs.filter((item) => productionWorkflowState(item).key === "in_production").length, "Active jobs", "active"],
      ["Quality Check", jobs.filter((item) => productionWorkflowState(item).key === "qc").length, "Waiting approval", "qc"],
      ["Blocked", jobs.filter((item) => productionWorkflowState(item).key === "blocked").length, "Needs attention", "danger"],
    ];
    return `<section class="mvp-production-kpis" aria-label="Production summary">${rows.map(([label, value, hint, tone]) => `<article class="${html(tone)}"><span>${html(label)}</span><strong>${value}</strong><small>${html(hint)}</small></article>`).join("")}</section>`;
  }

  function productionStatusTabs(jobs, activeStatus) {
    const tabs = [
      ["all", "All Jobs", jobs.length],
      ["queued", "Queued", jobs.filter((item) => productionStatusMatches(item, "queued")).length],
      ["ready", "Ready", jobs.filter((item) => productionStatusMatches(item, "ready")).length],
      ["in_production", "In Production", jobs.filter((item) => productionStatusMatches(item, "in_production")).length],
      ["qc", "Quality Check", jobs.filter((item) => productionStatusMatches(item, "qc")).length],
      ["completed", "Completed", jobs.filter((item) => productionStatusMatches(item, "completed")).length],
      ["blocked", "Blocked", jobs.filter((item) => productionStatusMatches(item, "blocked")).length],
    ];
    return `<nav class="mvp-production-status-tabs" aria-label="Production status views">${tabs.map(([value, label, count]) => `<button type="button" data-mvp-production-status="${html(value)}" class="${activeStatus === value ? "active" : ""}" aria-current="${activeStatus === value ? "page" : "false"}">${html(label)} <span>${count}</span></button>`).join("")}</nav>`;
  }

  function productionDashboardFilterBar(jobs) {
    const values = state.production;
    return `<section class="mvp-production-filter-bar" aria-label="Production filters">
      <label class="mvp-search"><span aria-hidden="true">&#8981;</span><input type="search" data-mvp-filter="production:search" value="${html(values.search)}" placeholder="Search job, customer, item..." /><kbd>Ctrl K</kbd></label>
      ${select("production", "method", "All Methods", productionMethodOptions(jobs), values.method)}
      ${select("production", "staff", "All Staff", assignmentFilterOptions(), values.staff, true)}
      ${select("production", "due", "All Dates", [["overdue", "Overdue"], ["today", "Due today"], ["week", "This week"], ["future", "Future"], ["none", "No date"]], values.due)}
      <button class="mvp-reset-filters" type="button" data-mvp-reset-filters="production"><span aria-hidden="true">&#8634;</span> Reset Filters</button>
    </section>`;
  }

  function productionDashboardTable(items, total, currentPage, pageCount, pageSize) {
    const headers = ["JOB", "CUSTOMER", "ITEM", "METHOD", "DUE", "STAGE", "ACTION"];
    const emptyText = total ? "NO PRODUCTION JOBS MATCH THESE FILTERS" : "NO RELEASED PRODUCTION JOBS";
    return `<section class="mvp-production-table-wrap"><div class="mvp-production-table" role="table" aria-label="Production dashboard"><div class="mvp-production-table-head" role="row">${headers.map((header) => `<span role="columnheader">${html(header)}</span>`).join("")}</div><div role="rowgroup">${items.length ? items.map(productionDashboardRow).join("") : empty(emptyText)}</div></div>${productionPagination(total, currentPage, pageCount, pageSize)}</section>`;
  }

  function productionDashboardRow(item) {
    const dueState = due(item);
    const stage = productionWorkflowState(item);
    const action = productionDashboardAction(item);
    return `<div class="mvp-production-table-row" data-mvp-open="production" data-mvp-id="${html(item.id)}" role="row" tabindex="0">
      ${productionJobIdentityCell(item)}
      <span class="mvp-two-line customer"><strong>${html(item.customer || "Unnamed customer")}</strong><small>${html(assigned(item) === "Not Yet Assigned" ? "Unassigned" : assigned(item))}</small></span>
      <span class="summary" title="${html(productionSummaryPrimary(item))}">${html(productionSummaryPrimary(item))}</span>
      <span class="method">${html(productionMethod(item))}</span>
      ${productionDashboardDueCell(dueState, item)}
      <span class="stage-cell">${status(productionDashboardStageLabel(stage), stage.tone)}</span>
      <span class="mvp-production-row-action"><button type="button" data-mvp-open="production" data-mvp-id="${html(item.id)}">${html(action)} <i aria-hidden="true">&rsaquo;</i></button></span>
    </div>`;
  }

  function productionCards(items) {
    return `<section class="mvp-production-card-list">${items.length ? items.map(productionMobileCard).join("") : empty("NO PRODUCTION JOBS MATCH THESE FILTERS")}</section>`;
  }

  function productionMobileCard(item) {
    const stage = productionWorkflowState(item);
    const dueState = due(item);
    const materials = productionMaterialsState(item);
    return `<article class="mvp-production-mobile-card" data-mvp-open="production" data-mvp-id="${html(item.id)}" role="button" tabindex="0"><div class="mvp-production-mobile-header"><div>${copyButton(jobReference(item), jobReference(item), "job reference")}<strong>${html(item.customer || "Unnamed customer")}</strong></div>${status(stage.label, stage.tone)}</div><div class="mvp-production-mobile-job"><strong>${html(productionSummaryPrimary(item))}</strong><span>${html(productionMethod(item))} ${String.fromCharCode(183)} ${html(fulfillment(item).toUpperCase())}</span></div><div class="mvp-production-mobile-ops"><span>Staff: ${html(assigned(item) === "Not Yet Assigned" ? "Unassigned" : assigned(item))}</span><span>Due: ${html(dueShortLabel(dueState, item))}</span><span>Materials: ${html(materials.label)}</span><span>Artwork: ${html(productionArtworkLabel(item))}</span></div></article>`;
  }

  function productionJobIdentityCell(item) {
    return `<span class="job-identity">${copyButton(jobReference(item), jobReference(item), "job reference")}</span>`;
  }

  function productionDashboardDueCell(dueState, item) {
    const parts = dueCellParts(dueState, item);
    if (dueState.key === "overdue") return twoLineCell(parts.primary, "OVERDUE", "due overdue");
    return `<span class="due ${html(dueState.key)}"><strong>${html(parts.primary)}</strong></span>`;
  }

  function productionStaffCell(item) {
    const label = assigned(item);
    if (label === "Not Yet Assigned") return `<span class="staff">Unassigned</span>`;
    if (label === "Inactive user (historical)") return `<span class="staff">Inactive user</span>`;
    const [name] = label.split(/\s+-\s+/, 1);
    return `<span class="staff" title="${html(label)}">${html(name || label)}</span>`;
  }

  function productionSummaryPrimary(item) {
    const itemText = itemDisplay(item);
    const qtyText = quantityDisplay(item);
    if (!qtyText || qtyText === "-" || itemText.toLowerCase().includes(qtyText.toLowerCase())) return itemText;
    return `${itemText} x ${qtyText}`;
  }

  function productionSummarySecondary(item) {
    return [productionMethod(item), fulfillment(item)].filter((value) => value && value !== "-" && value !== "Not set").join(" / ") || "Released order";
  }

  function productionMethodOptions(jobs) {
    const values = [...new Set((Array.isArray(jobs) ? jobs : []).map(productionMethod).filter((value) => value && value !== "Not set"))].sort();
    return values.map((value) => [value, value]);
  }

  function productionWorkflowState(item) {
    const stage = displayProductionStage(item);
    if (productionBlocker(item)) return { key: "blocked", label: "BLOCKED", tone: "overdue" };
    if (stage === "completed") return { key: "completed", label: "COMPLETED", tone: "completed" };
    if (stage === "ready") return { key: "ready", label: "READY FOR FULFILLMENT", tone: "ready" };
    if (stage === "qc") return { key: "qc", label: "QUALITY CHECK", tone: "qc" };
    if (FIRST_PRODUCTION_STATIONS.includes(stage) && productionStarted(item)) return { key: "in_production", label: "IN PRODUCTION", tone: "active" };
    if (FIRST_PRODUCTION_STATIONS.includes(stage)) return { key: "queued", label: "QUEUED", tone: "queued" };
    return { key: "queued", label: "QUEUED", tone: "queued" };
  }

  function productionStarted(item) {
    return Boolean(String(item.productionStartedAt || item.production_started_at || "").trim());
  }

  function productionStatusMatches(item, statusValue) {
    if (statusValue === "all") return true;
    const stateInfo = productionWorkflowState(item);
    return stateInfo.key === statusValue;
  }

  function productionMaterialsState(item) {
    const blocker = productionBlocker(item);
    const explicit = String(item.materialsStatus || item.materialStatus || item.productionMaterialsStatus || "").trim();
    if (explicit) return { label: explicit, tone: key(explicit).includes("missing") || key(explicit).includes("blocked") ? "danger" : "ok" };
    if (/material|thread|stock|fabric|supply/i.test(blocker)) return { label: blocker, tone: "danger" };
    return { label: "Not tracked", tone: "neutral" };
  }

  function productionArtworkLabel(item) {
    const artwork = orderArtworkKey(item);
    if (artwork === "approved") return "APPROVED";
    if (artwork === "revision") return "REVISION";
    if (artwork === "pending") return "PENDING";
    return "NOT SET";
  }

  function productionDashboardAction(item) {
    const stateInfo = productionWorkflowState(item);
    if (stateInfo.key === "blocked") return "Resolve";
    if (stateInfo.key === "queued") return "Start";
    if (stateInfo.key === "qc") return "Inspect";
    if (stateInfo.key === "ready") return "Inspect";
    if (stateInfo.key === "completed") return "View";
    return "Update";
  }

  function productionDashboardStageLabel(stateInfo) {
    if (stateInfo.key === "in_production") return "IN PRODUCTION";
    if (stateInfo.key === "qc") return "QUALITY CHECK";
    if (stateInfo.key === "ready") return "READY";
    if (stateInfo.key === "blocked") return "BLOCKED";
    if (stateInfo.key === "completed") return "COMPLETED";
    return stateInfo.label;
  }

  function productionDrawerTabs() {
    return ["overview", "workflow", "assignment", "history"];
  }

  function productionDrawerTabBar(tabs, activeTab) {
    return `<nav class="mvp-production-drawer-tabs" aria-label="Production drawer tabs">${tabs.map((tab) => `<button type="button" data-mvp-production-tab="${tab}" class="${activeTab === tab ? "active" : ""}" aria-selected="${activeTab === tab ? "true" : "false"}">${html(tabLabel(tab))}</button>`).join("")}</nav>`;
  }

  function productionPagination(total, currentPage, pageCount, pageSize) {
    if (!total) return `<footer class="mvp-production-pagination"><span>Showing 0 jobs</span></footer>`;
    const start = (currentPage - 1) * pageSize + 1;
    const end = Math.min(total, currentPage * pageSize);
    const pages = Array.from({ length: pageCount }, (_, index) => index + 1).slice(0, 5);
    return `<footer class="mvp-production-pagination"><span>Showing ${start} to ${end} of ${total} ${total === 1 ? "job" : "jobs"}</span><nav aria-label="Production pagination"><button type="button" data-mvp-production-page="${Math.max(1, currentPage - 1)}" ${currentPage === 1 ? "disabled" : ""}>&lsaquo;</button>${pages.map((page) => `<button type="button" data-mvp-production-page="${page}" class="${page === currentPage ? "active" : ""}" aria-current="${page === currentPage ? "page" : "false"}">${page}</button>`).join("")}<button type="button" data-mvp-production-page="${Math.min(pageCount, currentPage + 1)}" ${currentPage === pageCount ? "disabled" : ""}>&rsaquo;</button><small>${pageSize} / page</small></nav></footer>`;
  }

  function productionQueuedDrawer(item, fieldsReady, gate) {
    const tabs = productionDrawerTabs();
    const activeTab = tabs.includes(state.productionTab) ? state.productionTab : "overview";
    state.productionTab = activeTab;
    const body = productionQueuedPanel(item, activeTab, fieldsReady);
    return `<button class="mvp-drawer-backdrop" data-mvp-close type="button" aria-label="Close production details"></button><aside class="mvp-drawer production mvp-production-drawer queued-production" aria-label="Production details">
      <header class="mvp-production-drawer-header">
        <div class="mvp-production-header-top"><mark>QUEUED</mark><button type="button" data-mvp-close aria-label="Close details">X</button></div>
        <div class="mvp-production-code-row">${copyButton(jobReference(item), jobReference(item), "job reference")}</div>
        <h2>${html(item.customer || item.company || "Unnamed customer")}</h2>
        <p>${html(productionMetaLine(item))}</p>
        ${productionSlipActions(item)}
      </header>
      ${productionDrawerTabBar(tabs, activeTab)}
      <div class="mvp-drawer-body mvp-production-drawer-body">${body}</div>
      <footer class="mvp-drawer-footer mvp-production-drawer-footer">${productionQueuedFooter(item, activeTab, fieldsReady, gate)}</footer>
    </aside>`;
  }

  function productionInProgressDrawer(item, next, fieldsReady, gate) {
    const tabs = productionDrawerTabs();
    const activeTab = tabs.includes(state.productionTab) ? state.productionTab : "overview";
    state.productionTab = activeTab;
    const body = productionInProgressPanel(item, activeTab, fieldsReady);
    return `<button class="mvp-drawer-backdrop" data-mvp-close type="button" aria-label="Close production details"></button><aside class="mvp-drawer production mvp-production-drawer in-progress" aria-label="Production details">
      <header class="mvp-production-drawer-header">
        <div class="mvp-production-header-top"><mark>IN PRODUCTION</mark><button type="button" data-mvp-close aria-label="Close details">X</button></div>
        <div class="mvp-production-code-row">${copyButton(jobReference(item), jobReference(item), "job reference")}</div>
        <h2>${html(item.customer || item.company || "Unnamed customer")}</h2>
        <p>${html(productionMetaLine(item))}</p>
        ${productionSlipActions(item)}
      </header>
      ${productionDrawerTabBar(tabs, activeTab)}
      <div class="mvp-drawer-body mvp-production-drawer-body">${body}</div>
      <footer class="mvp-drawer-footer mvp-production-drawer-footer">${productionInProgressFooter(item, activeTab, next, fieldsReady, gate)}</footer>
    </aside>`;
  }

  function productionQualityCheckDrawer(item, next, fieldsReady, gate) {
    const tabs = productionDrawerTabs();
    const activeTab = tabs.includes(state.productionTab) ? state.productionTab : "overview";
    state.productionTab = activeTab;
    const body = productionQualityCheckPanel(item, activeTab, fieldsReady);
    return `<button class="mvp-drawer-backdrop" data-mvp-close type="button" aria-label="Close production details"></button><aside class="mvp-drawer production mvp-production-drawer in-progress quality-check" aria-label="Production details">
      <header class="mvp-production-drawer-header">
        <div class="mvp-production-header-top"><mark>QUALITY CHECK</mark><button type="button" data-mvp-close aria-label="Close details">X</button></div>
        <div class="mvp-production-code-row">${copyButton(jobReference(item), jobReference(item), "job reference")}</div>
        <h2>${html(item.customer || item.company || "Unnamed customer")}</h2>
        <p>${html(productionMetaLine(item))}</p>
        ${productionSlipActions(item)}
      </header>
      ${productionDrawerTabBar(tabs, activeTab)}
      <div class="mvp-drawer-body mvp-production-drawer-body">${body}</div>
      <footer class="mvp-drawer-footer mvp-production-drawer-footer">${productionQualityCheckFooter(item, activeTab, next, fieldsReady, gate)}</footer>
    </aside>`;
  }

  function productionReadyDrawer(item, next, fieldsReady, gate) {
    const tabs = productionDrawerTabs();
    const activeTab = tabs.includes(state.productionTab) ? state.productionTab : "overview";
    state.productionTab = activeTab;
    const body = productionReadyPanel(item, activeTab);
    return `<button class="mvp-drawer-backdrop" data-mvp-close type="button" aria-label="Close production details"></button><aside class="mvp-drawer production mvp-production-drawer in-progress ready-fulfillment" aria-label="Production details">
      <header class="mvp-production-drawer-header">
        <div class="mvp-production-header-top"><mark>READY FOR FULFILLMENT</mark><button type="button" data-mvp-close aria-label="Close details">X</button></div>
        <div class="mvp-production-code-row">${copyButton(jobReference(item), jobReference(item), "job reference")}</div>
        <h2>${html(item.customer || item.company || "Unnamed customer")}</h2>
        <p>${html(productionMetaLine(item))}</p>
        ${productionSlipActions(item)}
      </header>
      ${productionDrawerTabBar(tabs, activeTab)}
      <div class="mvp-drawer-body mvp-production-drawer-body">${body}</div>
      <footer class="mvp-drawer-footer mvp-production-drawer-footer">${productionReadyFooter(item, activeTab, next, fieldsReady, gate)}</footer>
    </aside>`;
  }

  function productionCompletedDrawer(item) {
    const tabs = productionDrawerTabs();
    const activeTab = tabs.includes(state.productionTab) ? state.productionTab : "overview";
    state.productionTab = activeTab;
    const body = productionCompletedPanel(item, activeTab);
    return `<button class="mvp-drawer-backdrop" data-mvp-close type="button" aria-label="Close production details"></button><aside class="mvp-drawer production mvp-production-drawer in-progress completed-production" aria-label="Production details">
      <header class="mvp-production-drawer-header">
        <div class="mvp-production-header-top"><mark>COMPLETED</mark><button type="button" data-mvp-close aria-label="Close details">X</button></div>
        <div class="mvp-production-code-row">${copyButton(jobReference(item), jobReference(item), "job reference")}</div>
        <h2>${html(item.customer || item.company || "Unnamed customer")}</h2>
        <p>${html(productionMetaLine(item))}</p>
        ${productionSlipActions(item)}
      </header>
      ${productionDrawerTabBar(tabs, activeTab)}
      <div class="mvp-drawer-body mvp-production-drawer-body">${body}</div>
      <footer class="mvp-drawer-footer mvp-production-drawer-footer">${productionCompletedFooter(item, activeTab)}</footer>
    </aside>`;
  }

  function productionCompletedPanel(item, activeTab) {
    if (activeTab === "workflow") return productionCompletedWorkflow(item);
    if (activeTab === "assignment") return productionCompletedAssignment(item);
    if (activeTab === "fulfillment") return productionFulfillmentPanel(item);
    if (activeTab === "history") return productionCompletedHistory(item);
    return productionCompletedOverview(item);
  }

  function productionReadyPanel(item, activeTab) {
    if (activeTab === "workflow") return productionReadyWorkflow(item);
    if (activeTab === "assignment") return productionReadyAssignment(item);
    if (activeTab === "fulfillment") return productionFulfillmentPanel(item);
    if (activeTab === "history") return productionReadyHistory(item);
    return productionReadyOverview(item);
  }

  function productionCompletedOverview(item) {
    const completedAt = item.productionCompletedAt || item.production_completed_at;
    return `<section class="mvp-production-panel"><h3>ORDER SUMMARY</h3><div class="mvp-production-detail-list">
      ${productionDetailLine("Job reference", jobReference(item))}
      ${productionDetailLine("Product", product(item))}
      ${productionDetailLine("Method", productionMethod(item))}
      ${productionDetailLine("Quantity", quantityDisplay(item))}
      ${productionDetailLine("Sizes", item.sizeBreakdown || "Not set")}
      ${productionDetailLine("Color", item.color || item.garmentColor || messageValue(item.message, ["Color", "Garment Color"]) || "Not set")}
      ${productionDetailLine("Due Date", item.dueDate ? dateShort(item.dueDate) : "Not set")}
      ${productionDetailLine("Current Stage", "COMPLETED", "good")}
      ${productionDetailLine("Assigned Staff", assigned(item))}
    </div><h4>Production Handoff Summary</h4><div class="mvp-production-summary-rows">
      ${productionSummaryRow("Artwork Status", productionArtworkLabel(item), item.artworkApprovedAt)}
      ${productionSummaryRow("Payment Status", paymentState(item).label, item.paymentVerifiedAt || item.paymentConfirmedAt)}
      ${productionDetailLine("Released To Production", item.productionUpdatedAt ? dateTime(item.productionUpdatedAt) : "Not set")}
      ${productionSummaryRow("Production Started", dateTime(item.productionStartedAt), productionStartedByLabel(item))}
      ${productionSummaryRow("QC Started", dateTime(item.qcStartedAt), qcActorLabel(item, "started"))}
      ${productionSummaryRow("QC Completed", dateTime(item.qcCompletedAt), qcActorLabel(item, "completed"))}
      ${productionSummaryRow("Production Completed", dateTime(completedAt), productionCompletedByLabel(item))}
      ${productionReadonlyField("Completed By", productionCompletedByLabel(item))}
      ${productionReadonlyField("Completed At", completedAt ? dateTime(completedAt) : "Completion metadata unavailable")}
    </div><article class="mvp-production-info-card ok"><strong>Production completed</strong><span>Production work and internal handoff are complete. Customer pickup, delivery, and final Order closure remain managed from Orders.</span></article></section>`;
  }

  function productionCompletedWorkflow(item) {
    const rows = [
      { title: "Released to Production", state: "completed", when: item.productionUpdatedAt, actor: "Derived from production release" },
      { title: "In Production", state: "completed", when: item.productionStartedAt, actor: productionStartedByLabel(item) },
      { title: "Quality Check", state: "completed", when: item.qcStartedAt, actor: qcActorLabel(item, "started") },
      { title: "Ready for Fulfillment", state: "completed", when: item.qcCompletedAt, actor: qcActorLabel(item, "completed") },
      { title: "Production Completed", state: "current", when: item.productionCompletedAt || item.production_completed_at, actor: productionCompletedByLabel(item) },
    ];
    return `<section class="mvp-production-panel"><h3>PRODUCTION REQUIREMENTS</h3><div class="mvp-production-timeline">${rows.map(productionTimelineEvent).join("")}</div><article class="mvp-production-info-card neutral"><strong>About this stage</strong><span>Production and QC are closed for this job. Final customer fulfillment is handled from the linked Order.</span></article></section>`;
  }

  function productionCompletedAssignment(item) {
    const completedAt = item.productionCompletedAt || item.production_completed_at;
    return `<section class="mvp-production-panel"><h3>ASSIGNMENT &amp; NOTES</h3><div class="mvp-production-readonly-fields">
      ${productionReadonlyField("Assigned Production Staff", assigned(item))}
      ${productionReadonlyField("Production Started By", productionStartedByLabel(item))}
      ${productionReadonlyField("QC Completed By", qcActorLabel(item, "completed"))}
      ${productionReadonlyField("Production Completed By", productionCompletedByLabel(item))}
      ${productionReadonlyField("Production Completed At", completedAt ? dateTime(completedAt) : "Completion metadata unavailable")}
    </div><label class="mvp-production-note-field"><span>Internal Production Note</span><textarea disabled>${html(item.productionNote || "")}</textarea><small>Read only</small></label><label class="mvp-production-note-field"><span>Quality Check Note</span><textarea disabled>${html(item.qcNote || "")}</textarea><small>Read only</small></label><article class="mvp-production-info-card neutral"><strong>Locked</strong><span>Completed production records are read-only here. Reassignment, production notes, QC notes, and stage changes are not available after completion.</span></article></section>`;
  }

  function productionCompletedHistory(item) {
    const rows = productionHistoryRows(item);
    return `<section class="mvp-production-panel"><h3>HISTORY</h3><div class="mvp-production-history">${rows.map(productionHistoryEvent).join("")}</div></section>`;
  }

  function productionCompletedFooter(item, activeTab) {
    const orderRoute = `/orders?order=${encodeURIComponent(orderReference(item))}`;
    return `<button class="mvp-primary-action" type="button" data-mvp-route="${orderRoute}">VIEW ORDER</button><button class="mvp-secondary-action" type="button" disabled>More</button>`;
  }

  function productionQualityCheckPanel(item, activeTab, fieldsReady) {
    if (activeTab === "workflow") return productionQualityCheckWorkflow(item);
    if (activeTab === "assignment") return productionQualityCheckAssignment(item, fieldsReady);
    if (activeTab === "fulfillment") return productionFulfillmentPanel(item);
    if (activeTab === "history") return productionQualityCheckHistory(item);
    return productionQualityCheckOverview(item);
  }

  function productionReadyOverview(item) {
    const blocker = productionBlocker(item);
    return `<section class="mvp-production-panel"><h3>ORDER SUMMARY</h3><div class="mvp-production-detail-list">
      ${productionDetailLine("Job reference", jobReference(item))}
      ${productionDetailLine("Product", product(item))}
      ${productionDetailLine("Method", productionMethod(item))}
      ${productionDetailLine("Quantity", quantityDisplay(item))}
      ${productionDetailLine("Sizes", item.sizeBreakdown || "Not set")}
      ${productionDetailLine("Color", item.color || item.garmentColor || messageValue(item.message, ["Color", "Garment Color"]) || "Not set")}
      ${productionDetailLine("Due Date", item.dueDate ? dateShort(item.dueDate) : "Not set")}
      ${productionDetailLine("Current Stage", stageLabel("ready"), "good")}
      ${productionDetailLine("Assigned Staff", assigned(item))}
    </div><h4>Release &amp; Payment Summary</h4><div class="mvp-production-summary-rows">
      ${productionSummaryRow("Artwork Status", productionArtworkLabel(item), item.artworkApprovedAt)}
      ${productionSummaryRow("Payment Status", paymentState(item).label, item.paymentVerifiedAt || item.paymentConfirmedAt)}
      ${productionDetailLine("Released To Production", item.productionUpdatedAt ? dateTime(item.productionUpdatedAt) : "Not set")}
      ${productionSummaryRow("Production Started", dateTime(item.productionStartedAt), productionStartedByLabel(item))}
      ${productionSummaryRow("QC Started", dateTime(item.qcStartedAt), qcActorLabel(item, "started"))}
      ${productionSummaryRow("QC Completed", dateTime(item.qcCompletedAt), qcActorLabel(item, "completed"))}
    </div><article class="mvp-production-info-card ${blocker ? "danger" : "ok"}"><strong>${html(blocker ? "Production blocker" : "Production is ready.")}</strong><span>${html(blocker || "Mark Production Complete to hand fulfillment back to Orders.")}</span></article></section>`;
  }

  function productionReadyWorkflow(item) {
    const rows = [
      { title: "Released to Production", state: "completed", when: item.productionUpdatedAt, actor: "Derived from production release" },
      { title: "In Production", state: "completed", when: item.productionStartedAt, actor: productionStartedByLabel(item) },
      { title: "Quality Check", state: "completed", when: item.qcStartedAt, actor: qcActorLabel(item, "started") },
      { title: "Ready for Fulfillment", state: "current", when: item.qcCompletedAt, actor: qcActorLabel(item, "completed") },
      { title: "Completed", state: "pending" },
    ];
    return `<section class="mvp-production-panel"><h3>PRODUCTION REQUIREMENTS</h3><div class="mvp-production-timeline">${rows.map(productionTimelineEvent).join("")}</div><article class="mvp-production-info-card neutral"><strong>About this stage</strong><span>Production has passed quality check and is ready for internal handoff. Customer pickup or delivery completion remains in Orders.</span></article></section>`;
  }

  function productionReadyAssignment(item) {
    return `<section class="mvp-production-panel"><h3>ASSIGNMENT &amp; NOTES</h3><div class="mvp-production-readonly-fields">
      ${productionReadonlyField("Assigned Production Staff", assigned(item))}
      ${productionReadonlyField("Production Started By", productionStartedByLabel(item))}
      ${productionReadonlyField("QC Completed By", qcActorLabel(item, "completed"))}
    </div><label class="mvp-production-note-field"><span>Internal Production Note</span><textarea disabled>${html(item.productionNote || "")}</textarea><small>${html(String(item.productionNote || "").length)} / 500</small></label><label class="mvp-production-note-field"><span>Quality Check Note</span><textarea disabled>${html(item.qcNote || "")}</textarea><small>${html(String(item.qcNote || "").length)} / 500</small></label><article class="mvp-production-info-card neutral"><strong>Locked</strong><span>Production assignment and notes are locked after Quality Check completion.</span></article></section>`;
  }

  function productionReadyHistory(item) {
    const rows = productionHistoryRows(item);
    return `<section class="mvp-production-panel"><h3>HISTORY</h3><div class="mvp-production-history">${rows.map(productionHistoryEvent).join("")}</div></section>`;
  }

  function productionReadyFooter(item, activeTab, next, fieldsReady, gate) {
    if (["fulfillment", "history"].includes(activeTab)) return `<button class="mvp-primary-action" type="button" data-mvp-route="/orders?order=${encodeURIComponent(orderReference(item))}">VIEW ORDER</button><button class="mvp-secondary-action" type="button" disabled>More</button>`;
    const missingQcCompletion = !item.qcCompletedAt;
    const disabled = !fieldsReady || gate.length || next !== "completed" || missingQcCompletion;
    return `<div class="mvp-production-footer-state"><span>NOW: ${html(stageActionLabel("ready"))}</span><strong>NEXT: PRODUCTION COMPLETE</strong></div><button class="mvp-primary-action" type="button" data-mvp-advance="${html(item.id)}" data-mvp-next="completed" ${disabled ? "disabled" : ""}>MARK PRODUCTION COMPLETE</button><button class="mvp-secondary-action" type="button" disabled>More</button>${gate.length ? `<small>Resolve before completing Production: ${html(gate.join(", "))}</small>` : missingQcCompletion ? `<small>QC completion metadata is required before Production completion.</small>` : ""}`;
  }

  function orderFulfillmentFooter(item) {
    const method = key(item.fulfillmentMethod);
    const trackingKey = key(item.trackingSubstatus);
    const productionRoute = `/production?order=${encodeURIComponent(item.id)}`;
    const secondary = `<button class="mvp-secondary-action" data-mvp-route="${productionRoute}" type="button">View Details</button>`;
    const error = state.orderFulfillmentError ? `<small class="mvp-inline-error">${html(state.orderFulfillmentError)}</small>` : "";
    if (method === "pickup" && !trackingKey) {
      const disabled = state.orderFulfillmentId === item.id;
      return `<button class="mvp-primary-action" data-mvp-fulfillment-action="${html(item.id)}" data-mvp-fulfillment-status="ready_for_pickup" type="button" ${disabled ? "disabled" : ""}>${disabled ? "MARKING..." : "MARK READY FOR PICKUP"}</button>${secondary}${error}`;
    }
    if (method === "pickup" && trackingKey === "ready_for_pickup") {
      return `<button class="mvp-primary-action" data-mvp-fulfillment-action="${html(item.id)}" data-mvp-fulfillment-status="completed" type="button">MARK PICKED UP</button>${secondary}${error}`;
    }
    if (method === "delivery" && !trackingKey) {
      return `<button class="mvp-primary-action" data-mvp-fulfillment-action="${html(item.id)}" data-mvp-fulfillment-status="out_for_delivery" type="button">PREPARE DELIVERY</button>${secondary}${error}`;
    }
    return `${secondary}${error}`;
  }

  function productionQualityCheckOverview(item) {
    const blocker = productionBlocker(item);
    return `<section class="mvp-production-panel"><h3>ORDER SUMMARY</h3><div class="mvp-production-detail-list">
      ${productionDetailLine("Job reference", jobReference(item))}
      ${productionDetailLine("Product", product(item))}
      ${productionDetailLine("Method", productionMethod(item))}
      ${productionDetailLine("Quantity", quantityDisplay(item))}
      ${productionDetailLine("Sizes", item.sizeBreakdown || "Not set")}
      ${productionDetailLine("Color", item.color || item.garmentColor || messageValue(item.message, ["Color", "Garment Color"]) || "Not set")}
      ${productionDetailLine("Due Date", item.dueDate ? dateShort(item.dueDate) : "Not set")}
      ${productionDetailLine("Current Stage", "Quality Check", "warning")}
      ${productionDetailLine("Assigned Staff", assigned(item))}
    </div><h4>Release &amp; Payment Summary</h4><div class="mvp-production-summary-rows">
      ${productionSummaryRow("Artwork Status", productionArtworkLabel(item), item.artworkApprovedAt)}
      ${productionSummaryRow("Payment Status", paymentState(item).label, item.paymentVerifiedAt || item.paymentConfirmedAt)}
      ${productionDetailLine("Released To Production", item.productionUpdatedAt ? dateTime(item.productionUpdatedAt) : "Not set")}
      ${productionSummaryRow("Production Started", dateTime(item.productionStartedAt), productionStartedByLabel(item))}
      ${productionSummaryRow("QC Started", dateTime(item.qcStartedAt), qcActorLabel(item, "started"))}
    </div><article class="mvp-production-info-card ${blocker ? "danger" : "ok"}"><strong>${html(blocker ? "Production blocker" : "No production blocker")}</strong><span>${html(blocker || "Every item is in quality check before moving to fulfillment readiness.")}</span></article></section>`;
  }

  function productionQualityCheckWorkflow(item) {
    const rows = [
      { title: "Released to Production", state: "completed", when: item.productionUpdatedAt, actor: "Derived from production release" },
      { title: "In Production", state: "completed", when: item.productionStartedAt, actor: productionStartedByLabel(item) },
      { title: "Quality Check", state: "current", when: item.qcStartedAt, actor: qcActorLabel(item, "started") },
      { title: "Ready for Fulfillment", state: "pending" },
      { title: "Completed", state: "pending" },
    ];
    return `<section class="mvp-production-panel"><h3>PRODUCTION REQUIREMENTS</h3><div class="mvp-production-timeline">${rows.map(productionTimelineEvent).join("")}</div><article class="mvp-production-info-card neutral"><strong>About this stage</strong><span>Every item is inspected for quality, quantity, artwork accuracy, and overall condition before moving to the next stage.</span></article></section>`;
  }

  function productionQualityCheckAssignment(item, fieldsReady) {
    const disabled = !fieldsReady || assignmentControlsDisabled();
    const help = assignmentNotice();
    return `<section class="mvp-production-panel"><h3>ASSIGNMENT &amp; NOTES</h3><div class="mvp-production-assignment-field"><label><span>Assigned Production Staff</span><div class="mvp-production-assignment-row"><select data-mvp-production-staff="${html(item.id)}" ${disabled ? "disabled" : ""}>${assignmentSelectOptions(item.assignedUserId, assignmentLegacyValue(item), "Unassigned")}</select><button type="button" data-mvp-save-production="${html(item.id)}" ${disabled ? "disabled" : ""}>Reassign</button></div></label>${help}</div><label class="mvp-production-note-field"><span>Internal Production Note</span><textarea data-mvp-production-note="${html(item.id)}" maxlength="500" ${fieldsReady ? "" : "disabled"}>${html(item.productionNote || "")}</textarea><small>${html(String(item.productionNote || "").length)} / 500</small></label><label class="mvp-production-note-field"><span>Quality Check Note (Optional)</span><textarea data-mvp-qc-note="${html(item.id)}" maxlength="500" ${fieldsReady ? "" : "disabled"}>${html(item.qcNote || "")}</textarea><small>${html(String(item.qcNote || "").length)} / 500</small></label><article class="mvp-production-info-card ok"><strong>Last Updated</strong><span>${html(item.productionUpdatedAt ? `${dateTime(item.productionUpdatedAt)} by ${assigned(item)}` : "No production update recorded.")}</span></article></section>`;
  }

  function productionQualityCheckHistory(item) {
    const rows = productionHistoryRows(item);
    return `<section class="mvp-production-panel"><h3>HISTORY</h3><div class="mvp-production-history">${rows.map(productionHistoryEvent).join("")}</div></section>`;
  }

  function productionQualityCheckFooter(item, activeTab, next, fieldsReady, gate) {
    if (activeTab === "assignment") return `<button class="mvp-primary-action" type="button" data-mvp-save-qc-note="${html(item.id)}" ${!fieldsReady ? "disabled" : ""}>Save QC Note</button><button class="mvp-secondary-action" type="button" disabled>More</button>`;
    if (["fulfillment", "history"].includes(activeTab)) return `<button class="mvp-primary-action" type="button" data-mvp-route="/orders?order=${encodeURIComponent(orderReference(item))}">VIEW ORDER</button><button class="mvp-secondary-action" type="button" disabled>More</button>`;
    const missingQcStart = !item.qcStartedAt;
    const disabled = !fieldsReady || gate.length || next !== "ready" || missingQcStart;
    return `<div class="mvp-production-footer-state"><span>NOW: ${html(stageActionLabel("qc"))}</span><strong>NEXT: ${html(stageActionLabel("ready"))}</strong></div><button class="mvp-primary-action" type="button" data-mvp-advance="${html(item.id)}" data-mvp-next="ready" ${disabled ? "disabled" : ""}>COMPLETE QUALITY CHECK</button><button class="mvp-secondary-action" type="button" disabled>More</button>${gate.length ? `<small>Resolve before completing QC: ${html(gate.join(", "))}</small>` : missingQcStart ? `<small>QC started metadata is required before completion.</small>` : ""}`;
  }

  function productionQueuedPanel(item, activeTab, fieldsReady) {
    if (activeTab === "workflow") return productionQueuedWorkflow(item);
    if (activeTab === "assignment") return productionQueuedAssignment(item, fieldsReady);
    if (activeTab === "fulfillment") return productionFulfillmentPanel(item);
    if (activeTab === "history") return productionQueuedHistory(item);
    return productionQueuedOverview(item);
  }

  function productionQueuedOverview(item) {
    const blocker = productionBlocker(item);
    return `<section class="mvp-production-panel"><h3>ORDER SUMMARY</h3><div class="mvp-production-detail-list">
      ${productionDetailLine("Job reference", jobReference(item))}
      ${productionDetailLine("Product", product(item))}
      ${productionDetailLine("Method", productionMethod(item))}
      ${productionDetailLine("Quantity", quantityDisplay(item))}
      ${productionDetailLine("Sizes", item.sizeBreakdown || "Not set")}
      ${productionDetailLine("Color", item.color || item.garmentColor || messageValue(item.message, ["Color", "Garment Color"]) || "Not set")}
      ${productionDetailLine("Due Date", item.dueDate ? dateShort(item.dueDate) : "Not set")}
      ${productionDetailLine("Current Stage", "Queued", "warning")}
      ${productionDetailLine("Assigned Staff", assigned(item))}
    </div><h4>Release &amp; Payment Summary</h4><div class="mvp-production-summary-rows">
      ${productionSummaryRow("Artwork Status", productionArtworkLabel(item), item.artworkApprovedAt)}
      ${productionSummaryRow("Payment Status", paymentState(item).label, item.paymentVerifiedAt || item.paymentConfirmedAt)}
      ${productionDetailLine("Released To Production", item.productionUpdatedAt ? dateTime(item.productionUpdatedAt) : "Not set")}
      ${productionSummaryRow("Production Started", "Not started", "Waiting for start action")}
    </div><article class="mvp-production-info-card ${blocker ? "danger" : "ok"}"><strong>${html(blocker ? "Production blocker" : "Queued for production")}</strong><span>${html(blocker || "Production is released and waiting to start. Pickup and delivery remain managed from Orders after production completion.")}</span></article></section>`;
  }

  function productionQueuedWorkflow(item) {
    const rows = [
      { title: "Released to Production", state: "completed", when: item.productionUpdatedAt, actor: "Derived from production release" },
      { title: "Queued for Production", state: "current", when: item.productionUpdatedAt, actor: assigned(item) },
      { title: "In Production", state: "pending" },
      { title: "Quality Check", state: "pending" },
      { title: "Ready for Fulfillment", state: "pending" },
      { title: "Completed", state: "pending" },
    ];
    return `<section class="mvp-production-panel"><h3>PRODUCTION REQUIREMENTS</h3><div class="mvp-production-timeline">${rows.map(productionTimelineEvent).join("")}</div><article class="mvp-production-info-card neutral"><strong>About this stage</strong><span>This job is released and ready to start production. Production owns the start, QC, and completion stages.</span></article></section>`;
  }

  function productionQueuedAssignment(item, fieldsReady) {
    const disabled = !fieldsReady || assignmentControlsDisabled();
    const help = assignmentNotice();
    return `<section class="mvp-production-panel"><h3>ASSIGNMENT &amp; NOTES</h3><div class="mvp-production-assignment-field"><label><span>Assigned Production Staff</span><div class="mvp-production-assignment-row"><select data-mvp-production-staff="${html(item.id)}" ${disabled ? "disabled" : ""}>${assignmentSelectOptions(item.assignedUserId, assignmentLegacyValue(item), "Unassigned")}</select><button type="button" data-mvp-save-production="${html(item.id)}" ${disabled ? "disabled" : ""}>Reassign</button></div></label>${help}</div><label class="mvp-production-note-field"><span>Internal Production Note</span><textarea data-mvp-production-note="${html(item.id)}" maxlength="500" ${fieldsReady ? "" : "disabled"}>${html(item.productionNote || "")}</textarea><small>${html(String(item.productionNote || "").length)} / 500</small></label><article class="mvp-production-info-card ok"><strong>Last Updated</strong><span>${html(item.productionUpdatedAt ? `${dateTime(item.productionUpdatedAt)} by ${assigned(item)}` : "No production update recorded.")}</span></article></section>`;
  }

  function productionQueuedHistory(item) {
    const rows = productionHistoryRows(item);
    return `<section class="mvp-production-panel"><h3>PRODUCTION HISTORY</h3><div class="mvp-production-history">${rows.map(productionHistoryEvent).join("")}</div></section>`;
  }

  function productionQueuedFooter(item, activeTab, fieldsReady, gate) {
    if (activeTab === "assignment") return `<button class="mvp-primary-action" type="button" data-mvp-save-production="${html(item.id)}" ${!fieldsReady ? "disabled" : ""}>Save Note</button><button class="mvp-secondary-action" type="button" disabled>More</button>`;
    if (["fulfillment", "history"].includes(activeTab)) return `<button class="mvp-primary-action" type="button" data-mvp-route="/orders?order=${encodeURIComponent(orderReference(item))}">VIEW ORDER</button><button class="mvp-secondary-action" type="button" disabled>More</button>`;
    const disabled = !fieldsReady || gate.length;
    return `<div class="mvp-production-footer-state"><span>NOW: QUEUED FOR PRODUCTION</span><strong>NEXT: IN PRODUCTION</strong></div><button class="mvp-primary-action" type="button" data-mvp-start-production="${html(item.id)}" ${disabled ? "disabled" : ""}>START PRODUCTION</button><button class="mvp-secondary-action" type="button" disabled>More</button>${gate.length ? `<small>Resolve before starting: ${html(gate.join(", "))}</small>` : ""}`;
  }

  function productionInProgressPanel(item, activeTab, fieldsReady) {
    if (activeTab === "workflow") return productionInProgressWorkflow(item);
    if (activeTab === "assignment") return productionInProgressAssignment(item, fieldsReady);
    if (activeTab === "fulfillment") return productionFulfillmentPanel(item);
    if (activeTab === "history") return productionInProgressHistory(item);
    return productionInProgressOverview(item);
  }

  function productionInProgressOverview(item) {
    const blocker = productionBlocker(item);
    return `<section class="mvp-production-panel"><h3>ORDER SUMMARY</h3><div class="mvp-production-detail-list">
      ${productionDetailLine("Job reference", jobReference(item))}
      ${productionDetailLine("Product", product(item))}
      ${productionDetailLine("Quantity", quantityDisplay(item))}
      ${productionDetailLine("Sizes", item.sizeBreakdown || "Not set")}
      ${productionDetailLine("Color", item.color || item.garmentColor || messageValue(item.message, ["Color", "Garment Color"]) || "Not set")}
      ${productionDetailLine("Due Date", item.dueDate ? dateShort(item.dueDate) : "Not set")}
      ${productionDetailLine("Current Stage", stageLabel(displayProductionStage(item)), "good")}
      ${productionDetailLine("Assigned Staff", assigned(item))}
    </div><h4>Release &amp; Payment Summary</h4><div class="mvp-production-summary-rows">
      ${productionSummaryRow("Artwork Status", productionArtworkLabel(item), item.artworkApprovedAt)}
      ${productionSummaryRow("Payment Status", paymentState(item).label, item.paymentVerifiedAt || item.paymentConfirmedAt)}
      ${productionDetailLine("Released To Production", item.productionUpdatedAt ? dateTime(item.productionUpdatedAt) : "Not set")}
      ${productionSummaryRow("Production Started", dateTime(item.productionStartedAt), productionStartedByLabel(item))}
    </div><article class="mvp-production-info-card ${blocker ? "danger" : "ok"}"><strong>${html(blocker ? "Production blocker" : "No production blocker")}</strong><span>${html(blocker || "Production is in progress.")}</span></article></section>`;
  }

  function productionInProgressWorkflow(item) {
    const rows = [
      { title: "Released to Production", state: "completed", when: item.productionUpdatedAt, actor: "Derived from production release" },
      { title: "In Production", state: "current", when: item.productionStartedAt, actor: productionStartedByLabel(item) },
      { title: "Quality Check", state: "pending" },
      { title: "Ready for Fulfillment", state: "pending" },
      { title: "Completed", state: "pending" },
    ];
    const blocker = productionBlocker(item);
    return `<section class="mvp-production-panel"><h3>PRODUCTION REQUIREMENTS</h3><div class="mvp-production-timeline">${rows.map(productionTimelineEvent).join("")}</div><h4>PRODUCTION BLOCKER</h4><article class="mvp-production-info-card ${blocker ? "danger" : "ok"}"><strong>${html(blocker ? "Blocked" : "No blocker")}</strong><span>${html(blocker || "Production is moving forward smoothly.")}</span></article></section>`;
  }

  function productionInProgressAssignment(item, fieldsReady) {
    const disabled = !fieldsReady || assignmentControlsDisabled();
    const help = assignmentNotice();
    return `<section class="mvp-production-panel"><h3>ASSIGNMENT &amp; NOTES</h3><div class="mvp-production-assignment-field"><label><span>Assigned Production Staff</span><div class="mvp-production-assignment-row"><select data-mvp-production-staff="${html(item.id)}" ${disabled ? "disabled" : ""}>${assignmentSelectOptions(item.assignedUserId, assignmentLegacyValue(item), "Unassigned")}</select><button type="button" data-mvp-save-production="${html(item.id)}" ${disabled ? "disabled" : ""}>Reassign</button></div></label>${help}</div><label class="mvp-production-note-field"><span>Internal Production Note</span><textarea data-mvp-production-note="${html(item.id)}" maxlength="500" ${fieldsReady ? "" : "disabled"}>${html(item.productionNote || "")}</textarea><small>${html(String(item.productionNote || "").length)} / 500</small></label><article class="mvp-production-info-card ok"><strong>Last Updated</strong><span>${html(item.productionUpdatedAt ? `${dateTime(item.productionUpdatedAt)} by ${assigned(item)}` : "No production update recorded.")}</span></article></section>`;
  }

  function productionInProgressHistory(item) {
    const rows = productionHistoryRows(item);
    return `<section class="mvp-production-panel"><h3>PRODUCTION HISTORY</h3><div class="mvp-production-history">${rows.map(productionHistoryEvent).join("")}</div></section>`;
  }

  function productionInProgressFooter(item, activeTab, next, fieldsReady, gate) {
    const context = getAssignmentContext();
    const actor = context.actorId;
    const assigned = context.assignedProductionJob?.(item.id);
    // Recheck ownership, pending state and quantity in the RPC on every click.
    const transfer = actor && (assigned || (hasNativeOrderAuthority(item) && item.assignedUserId === actor)) ? `<button class="mvp-secondary-action" type="button" data-job-op="request" data-job-ref="${html(item.id)}">Hand Over</button>` : "";
    if (activeTab === "assignment") return `<button class="mvp-primary-action" type="button" data-mvp-save-production="${html(item.id)}" ${!fieldsReady ? "disabled" : ""}>Save Note</button>${transfer}`;
    if (["fulfillment", "history"].includes(activeTab)) return `<button class="mvp-primary-action" type="button" data-mvp-route="/orders?order=${encodeURIComponent(orderReference(item))}">VIEW ORDER</button>${transfer}`;
    const disabled = !fieldsReady || gate.length || next !== "qc";
    const stage = displayProductionStage(item);
    return `<div class="mvp-production-footer-state"><span>NOW: ${html(stageActionLabel(stage))}</span><strong>NEXT: ${html(stageActionLabel("qc"))}</strong></div><button class="mvp-primary-action" type="button" data-mvp-advance="${html(item.id)}" data-mvp-next="qc" ${disabled ? "disabled" : ""}>MOVE TO QUALITY CHECK</button>${transfer}${gate.length ? `<small>Resolve before advancing: ${html(gate.join(", "))}</small>` : ""}`;
  }

  function productionFulfillmentPanel(item) {
    const stage = displayProductionStage(item);
    const readiness = stage === "ready" || stage === "completed" ? productionDisplay(item).label : "Not ready";
    return `<section class="mvp-production-panel"><h3>FULFILLMENT HANDOFF</h3><div class="mvp-production-detail-list">
      ${productionDetailLine("Order Reference", orderReference(item))}
      ${productionDetailLine("Method", fulfillment(item))}
      ${productionDetailLine("Customer Tracking", stage === "ready" || tracking(item) !== "Not set" ? tracking(item) : "Not set")}
      ${productionDetailLine("Readiness", readiness, stage === "ready" || stage === "completed" ? "good" : "")}
      ${productionDetailLine("Customer Owner", orderOwner(item))}
    </div><article class="mvp-production-info-card neutral"><strong>Order-owned fulfillment</strong><span>Customer pickup, delivery, and final closure remain managed from the linked Order. Production keeps this as a read-only handoff view.</span></article></section>`;
  }

  function productionHistoryRows(item) {
    const rows = [];
    if (item.createdAt || item.orderCreatedAt) rows.push({ title: "Order created", when: item.orderCreatedAt || item.createdAt, source: sourceInquiryReference(item) !== "Not linked" ? `Derived from source inquiry ${sourceInquiryReference(item)}` : "Derived from order data" });
    if (item.paymentConfirmedAt || item.paymentVerifiedAt) rows.push({ title: "Payment confirmed", when: item.paymentConfirmedAt || item.paymentVerifiedAt, source: "Derived from payment fields" });
    if (item.artworkApprovedAt) rows.push({ title: "Artwork approved", when: item.artworkApprovedAt, source: "Derived from artwork approval" });
    if (item.productionUpdatedAt) rows.push({ title: "Released to production", when: item.productionUpdatedAt, source: "Derived from production fields" });
    if (item.productionStartedAt) rows.push({ title: "Production started", when: item.productionStartedAt, source: "Persisted production start fields", actor: productionStartedByLabel(item) });
    if (item.qcStartedAt) rows.push({ title: "Quality check started", when: item.qcStartedAt, source: "Persisted QC start fields", actor: qcActorLabel(item, "started") });
    if (item.qcCompletedAt) rows.push({ title: "Quality check completed", when: item.qcCompletedAt, source: "Persisted QC completion fields", actor: qcActorLabel(item, "completed") });
    if (productionStage(item) === "ready" && item.qcCompletedAt) rows.push({ title: "Ready for fulfillment", when: item.qcCompletedAt, source: "Derived from QC completion", actor: qcActorLabel(item, "completed") });
    if (item.productionCompletedAt) rows.push({ title: "Production completed", when: item.productionCompletedAt, source: "Persisted Production completion fields", actor: productionCompletedByLabel(item) });
    return rows.sort((a, b) => new Date(b.when || 0) - new Date(a.when || 0));
  }

  function productionDetailLine(label, value, tone = "") {
    return `<div class="${tone ? `tone-${tone}` : ""}"><span>${html(label)}</span><strong>${html(value || "Not set")}</strong></div>`;
  }

  function productionSummaryRow(label, value, meta) {
    return `<div><span>${html(label)}</span><strong>${html(value || "Not set")}</strong>${meta ? `<small>${html(dateTime(meta) === "Not set" ? meta : dateTime(meta))}</small>` : ""}</div>`;
  }

  function productionTimelineEvent(row) {
    return `<article class="${html(row.state)}"><i aria-hidden="true">${row.state === "completed" ? "&check;" : ""}</i><div><strong>${html(row.title)}</strong><span>${html(row.state === "current" ? "Current Stage" : row.when ? dateTime(row.when) : "Pending")}</span>${row.actor ? `<small>${html(row.actor.startsWith("Derived") ? row.actor : `by ${row.actor}`)}</small>` : ""}</div></article>`;
  }

  function productionHistoryEvent(row) {
    return `<article><i aria-hidden="true"></i><div><span>${html(dateTime(row.when))}</span><strong>${html(row.title)}</strong><small>${html(row.actor ? `by ${row.actor}` : row.source)}</small></div></article>`;
  }

  function productionReadonlyField(label, value, tone = "") {
    return `<div class="${tone ? `tone-${tone}` : ""}"><span>${html(label)}</span><strong>${html(value || "Not set")}</strong></div>`;
  }

  function qcActorLabel(item, kind = "started") {
    const actorId = String(kind === "completed" ? item.qcCompletedBy || item.qc_completed_by || "" : item.qcStartedBy || item.qc_started_by || "").trim();
    if (!actorId) return "Not recorded";
    return assignmentName(findAssignmentUser(actorId)) || actorId;
  }

  function productionCompletedByLabel(item) {
    const actorId = String(item.productionCompletedBy || item.production_completed_by || "").trim();
    if (!actorId) return "Not recorded";
    return assignmentName(findAssignmentUser(actorId)) || actorId;
  }

  function dateShort(value) {
    if (!value) return "";
    const date = new Date(`${value}`.includes("T") ? value : `${value}T00:00:00`);
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  function tabLabel(tab) {
    return tab.replace(/^\w/, (value) => value.toUpperCase());
  }

  function productionDrawer(item) {
    if (!item) return "";
    const released = isReleasedToProduction(item);
    const stage = displayProductionStage(item);
    const stateInfo = productionWorkflowState(item);
    const next = released ? nextStage(item) : "";
    const gate = released ? productionAdvanceGate(item) : [];
    const fieldsReady = !item.requiresProductionMigration;
    const editorLocked = !released || ["ready", "completed"].includes(stage);
    const editorEnabled = fieldsReady && !editorLocked;
    const assignmentHelp = assignmentNotice();
    const assignmentDisabled = assignmentControlsDisabled();
    const blocker = productionBlocker(item);
    if (released && stateInfo.key === "queued") return productionQueuedDrawer(item, fieldsReady, gate);
    if (released && stateInfo.key === "in_production") return productionInProgressDrawer(item, next, fieldsReady, gate);
    if (released && stage === "qc") return productionQualityCheckDrawer(item, next, fieldsReady, gate);
    if (released && stage === "ready") return productionReadyDrawer(item, next, fieldsReady, gate);
    if (released && stage === "completed") return productionCompletedDrawer(item);
    const footer = `<section class="mvp-production-action"><span>Not released to Production</span><strong>Return to Orders</strong><button class="mvp-secondary-action" type="button" data-mvp-route="/orders?order=${encodeURIComponent(item.id)}">Open Order</button></section>`;
    return drawer("production", item, released ? stateInfo.label : "Not released", `
      ${detailSection("Job", [["Job Reference", jobReference(item)], ["Item", itemDisplay(item)], ["Method", productionMethod(item)], ["Quantity", quantityDisplay(item)], ["Due Date", dueShortLabel(due(item), item)], ["Order Reference", orderReference(item) === jobReference(item) ? "Same as job" : orderReference(item)], ["Current Production Status", released ? stateInfo.label : "Not released"], ["Production Started", item.productionStartedAt ? dateTime(item.productionStartedAt) : "Not started"]])}
      <section class="mvp-drawer-section"><h3>Production</h3>${released ? "" : `<p class="mvp-inline-note">This confirmed order has not passed the current release requirements and is read-only here.</p>`}${fieldsReady ? "" : `<p class="mvp-inline-error">DATABASE FIELDS NOT READY. Apply the pending migration before saving.</p>`}${editorLocked && released ? `<p class="mvp-inline-note">${stage === "ready" ? "READY IS OPEN FOR FULFILLMENT. PRODUCTION DETAILS ARE LOCKED." : stage === "completed" ? "COMPLETED PRODUCTION DETAILS ARE LOCKED." : "PRODUCTION DETAILS ARE READ ONLY."}</p>` : ""}<div class="mvp-production-editor">
        <label><span>Assigned Staff</span><select data-mvp-production-staff="${html(item.id)}" ${editorEnabled && !assignmentDisabled ? "" : "disabled"}>${assignmentSelectOptions(item.assignedUserId, assignmentLegacyValue(item), "Unassigned")}</select>${assignmentHelp}</label>
        <label><span>Current Stage</span><strong>${stageLabel(stage)}</strong></label>
        <label><span>Next Stage</span><strong>${next ? stageLabel(next) : stage === "completed" ? "Completed" : released ? "None" : "Not available"}</strong></label>
        <label><span>Production Blocker</span><select data-mvp-production-blocked="${html(item.id)}" ${editorEnabled ? "" : "disabled"}><option value="">Not blocked</option>${["No artwork", "Awaiting customer artwork approval", "Payment requirement not completed", "Materials unavailable"].map((reason) => `<option ${item.blockedReason === reason ? "selected" : ""}>${reason}</option>`).join("")}</select></label><label class="wide"><span>Internal Production Note</span><textarea data-mvp-production-note="${html(item.id)}" ${editorEnabled ? "" : "disabled"}>${html(item.productionNote || "")}</textarea></label>
      </div><button class="mvp-secondary-action" type="button" data-mvp-save-production="${html(item.id)}" ${editorEnabled ? "" : "disabled"}>Save Assignment &amp; Note</button>${blocker ? `<p class="mvp-blocked">BLOCKER: ${html(blocker)}</p>` : ""}</section>
      ${detailSection("Release Context", [["Artwork Status", artworkLabel(item)], ["Artwork Approval", item.artworkApprovedAt ? dateTime(item.artworkApprovedAt) : "Not approved"], ["Payment Status", paymentState(item).label], ["Odoo SO", item.odooSO || "Not set"], ["Source Order", orderReference(item)], ["Released", released ? dateTime(item.productionUpdatedAt || item.updatedAt) : "Not released"]])}
      ${detailSection("Fulfillment", [["Method", fulfillment(item)], ["Customer Tracking", stage === "ready" || tracking(item) !== "Not set" ? tracking(item) : "Not set"], ["Readiness", stage === "ready" ? productionDisplay(item).label : "Not ready"]])}
    `, footer);
  }
  function nextStage(item) {
    const stage = displayProductionStage(item);
    if (stage === "queued") return stationFor(item);
    if (FIRST_PRODUCTION_STATIONS.includes(stage) && productionStarted(item)) return "qc";
    if (stage === "qc") return "ready";
    if (stage === "ready") return "completed";
    return "";
  }

  function productionAdvanceGate(item) {
    const blocker = productionBlocker(item);
    if (blocker) return [blocker];
    return productionStage(item) === "queued" ? productionGate(item) : [];
  }

  function productionGate(item) {
    const missing = [];
    if (!product(item) || product(item) === "Not set") missing.push("product");
    if (!item.service || !item.qty) missing.push("service and quantity");
    if (!item.dueDate) missing.push("due date");
    if (artworkLabel(item) !== "Artwork Approved") missing.push("artwork approval");
    if (!hasAssignedStaff(item)) missing.push("assigned staff");
    if (Number(item.quotedAmount || item.amountDue) > 0 && !paymentSatisfiesProductionGate(item)) missing.push("payment");
    if (item.blockedReason) missing.push(item.blockedReason);
    return missing;
  }

  function bind({ root = document, rerender, navigate, copy, createOrder, saveProduction, approveOrderArtwork, confirmPayment, saveFulfillment, saveInquiryRequirements, saveInquiryFollowUp, handleInquiryFollowUpOutcome, linkCustomerIdentity }) {
    bindInquiryMoreDismiss(root);
    root.querySelectorAll('[data-mvp-thermal-job]').forEach(button=>button.addEventListener('click',()=>{if(currentJobSlip)try{openProductionSlip(currentJobSlip);}catch{window.alert('Job slip unavailable. Verify the order details.');}}));
    root.querySelectorAll('.ir-task-shell[data-task="quote"]').forEach(shell=>{
      // Once either save starts, block a second submission until the request settles.
      shell.addEventListener("click",event=>{
        if (event.target.closest("[data-ops-customer-action]") && shell.querySelector("[data-ops-customer-action]:disabled")) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      },true);
    });
    root.querySelectorAll("[data-request-editor]").forEach(form => form.addEventListener("submit", async event=>{
      event.preventDefault();
      const submit = form.closest(".ir-task-shell").querySelector('[form="ir-request-form"]'), error = form.querySelector("[role=alert]");
      if (submit.disabled) return;
      const fields = Object.fromEntries(new FormData(form));
      const missing = requestBasics(fields).missing.filter(([k])=>Object.hasOwn(fields,k));
      if (missing.length) {
        error.hidden=false;
        error.textContent="Enter a valid "+missing[0][1].toLowerCase()+".";
        form.elements.namedItem(missing[0][0]).focus();
        return;
      }
      submit.disabled=true;
      error.hidden=true;
      try {
        const saved = await saveInquiryRequirements(form.dataset.requestEditor,fields);
        if (!saved || requestBasics(saved).missing.length) throw new Error();
        if (form.isConnected) {
          rerender();
        }
      } catch {
        error.hidden=false;
        error.textContent="Could not confirm the saved details. Check the inquiry and retry.";
        error.scrollIntoView({block:"nearest"});
        submit.disabled=false;
      }
    }));
    root.querySelectorAll("[data-mvp-route]").forEach((button) => button.addEventListener("click", () => { closeInquiryMoreMenus(root); navigate(button.dataset.mvpRoute); rerender(); }));
    root.querySelectorAll("[data-mvp-new-inquiry]").forEach((button) => button.addEventListener("click", () => {
      state.inquiryIntakeOpen = !state.inquiryIntakeOpen;
      rerender();
      if (state.inquiryIntakeOpen) requestAnimationFrame(() => root.querySelector("#ops-raw-message")?.focus());
    }));
    root.querySelectorAll("[data-mvp-close-intake]").forEach((button) => button.addEventListener("click", () => { state.inquiryIntakeOpen = false; rerender(); root.querySelector("[data-mvp-new-inquiry]")?.focus(); }));
    root.querySelectorAll("[data-mvp-stage]").forEach((button) => button.addEventListener("click", () => { state.inquiry.stage = button.dataset.mvpStage; state.inquiry.page = 1; clearQuery(); rerender(); }));
    root.querySelectorAll("[data-mvp-filter]").forEach((field) => {
      const [scope, name] = field.dataset.mvpFilter.split(":");
      field.addEventListener(field.type === "search" ? "input" : "change", () => { state[scope][name] = field.value; if (state[scope]?.page !== undefined) state[scope].page = 1; clearQuery(); rerender(); if (field.type === "search") focusAtEnd(field.dataset.mvpFilter); });
    });
    root.querySelectorAll("[data-mvp-order-status]").forEach((button) => button.addEventListener("click", () => {
      state.order.status = button.dataset.mvpOrderStatus || "all";
      state.order.page = 1;
      clearQuery();
      rerender();
    }));
    root.querySelectorAll("[data-mvp-production-status]").forEach((button) => button.addEventListener("click", () => {
      state.production.status = button.dataset.mvpProductionStatus || "all";
      state.production.page = 1;
      clearQuery();
      rerender();
    }));
    root.querySelectorAll("[data-mvp-order-tab]").forEach((button) => button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const tab = button.dataset.mvpOrderTab;
      if (!orderDrawerTabs().some((item) => item.key === tab)) return;
      state.orderTab = tab;
      rerender();
    }));
    root.querySelectorAll("[data-mvp-production-tab]").forEach((button) => button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const tab = button.dataset.mvpProductionTab;
      if (!productionDrawerTabs().includes(tab)) return;
      state.productionTab = tab;
      rerender();
    }));
    root.querySelectorAll("[data-mvp-reset-filters]").forEach((button) => button.addEventListener("click", () => {
      const scope = button.dataset.mvpResetFilters;
      if (!state[scope]) return;
      Object.keys(state[scope]).forEach((keyName) => { state[scope][keyName] = keyName === "page" ? 1 : keyName === "pageSize" ? 5 : "all"; });
      if (state[scope].search !== undefined) state[scope].search = "";
      clearQuery();
      rerender();
    }));
    root.querySelectorAll("[data-mvp-page]").forEach((button) => button.addEventListener("click", () => {
      const page = Number(button.dataset.mvpPage);
      if (!Number.isFinite(page)) return;
      state.inquiry.page = page;
      rerender();
    }));
    root.querySelectorAll("[data-mvp-order-page]").forEach((button) => button.addEventListener("click", () => {
      const page = Number(button.dataset.mvpOrderPage);
      if (!Number.isFinite(page)) return;
      state.order.page = page;
      rerender();
    }));
    root.querySelectorAll("[data-mvp-production-page]").forEach((button) => button.addEventListener("click", () => {
      const page = Number(button.dataset.mvpProductionPage);
      if (!Number.isFinite(page)) return;
      state.production.page = page;
      rerender();
    }));
    root.querySelectorAll("[data-mvp-open]").forEach((element) => {
      const open = (details=false) => {
        const at = element.dataset.mvpOpen==="inquiry" ? placements.findIndex(r=>r.item.id===element.dataset.mvpId) : -1;
        if(!details && at>=0 && costing?.actor()){
          openCosting(placements, at, costing, id=>{
            if(id){state.inquiryId=id;state.inquiryMoreOpen=false;}
            rerender();
          });
          return;
        }
        state.returnFocus = { type: element.dataset.mvpOpen, id: element.dataset.mvpId }; state[`${element.dataset.mvpOpen}Id`] = element.dataset.mvpId; if (element.dataset.mvpOpen === "order") { state.orderTab = "overview"; state.orderReadinessAction = null; state.orderReadinessError = ""; } if (element.dataset.mvpOpen === "production") state.productionTab = "overview"; if (element.dataset.mvpOpen === "inquiry") { state.inquiryMoreOpen = false; } rerender(); requestAnimationFrame(() => root.querySelector(".mvp-drawer [data-mvp-close]")?.focus()); };
      element.addEventListener("click", (event) => { if (event.target.closest("[data-mvp-copy],[data-mvp-route]")) return; event.stopPropagation(); open(!!event.target.closest("button,a,select,input")); });
      element.addEventListener("keydown", (event) => { if (event.target===element && ["Enter", " "].includes(event.key)) { event.preventDefault(); open(); } });
    });
    root.querySelectorAll("[data-mvp-close]").forEach((button) => button.addEventListener("click", () => { const restore = state.returnFocus; state.inquiryId = null; state.orderId = null; state.productionId = null; state.returnFocus = null; state.orderReadinessAction = null; state.orderReadinessError = ""; clearQuery(); rerender(); requestAnimationFrame(() => { if (restore) root.querySelector(`[data-mvp-open="${restore.type}"][data-mvp-id="${CSS.escape(restore.id)}"]`)?.focus(); }); }));
    root.querySelectorAll("[data-mvp-copy]").forEach((button) => button.addEventListener("click", async (event) => { event.stopPropagation(); await copy(button.dataset.mvpCopy); closeInquiryMoreMenus(root); button.dataset.copied = "true"; const label = button.querySelector("small"); if (label) label.textContent = "Copied"; window.setTimeout(() => { button.dataset.copied = "false"; const nextLabel = button.querySelector("small"); if (nextLabel) nextLabel.textContent = "Copy"; }, 1300); }));
    root.querySelectorAll("[data-mvp-create-order]").forEach((button) => button.addEventListener("click", async (event) => {
      event.stopPropagation();
      if (button.disabled) return;
      button.disabled = true;
      await createOrder?.(button.dataset.mvpCreateOrder);
      rerender();
    }));
    root.querySelectorAll("[data-c2-link-customer]").forEach((button) => button.addEventListener("click", async (event) => {
      event.stopPropagation();
      if (button.disabled) return;
      button.disabled = true;
      await linkCustomerIdentity?.(button.dataset.c2LinkCustomer);
      rerender();
    }));
    root.querySelectorAll("[data-mvp-more-toggle]").forEach((button) => button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const menu = button.closest(".mvp-more-wrap")?.querySelector(".mvp-more-menu");
      const shouldOpen = menu ? menu.hidden : false;
      closeInquiryMoreMenus(root);
      if (menu && shouldOpen) {
        menu.hidden = false;
        button.setAttribute("aria-expanded", "true");
      }
    }));
    root.querySelectorAll("[data-mvp-open-messenger]").forEach((button) => button.addEventListener("click", (event) => { event.stopPropagation(); closeInquiryMoreMenus(root); window.open("https://www.messenger.com/", "_blank", "noopener,noreferrer"); }));
    root.querySelectorAll('[data-mvp-note-toggle]').forEach((button) => button.addEventListener('click', (event) => { event.stopPropagation(); const wrap = button.closest('.mvp-note-wrap'); const expanded = wrap?.classList.toggle('expanded'); button.textContent = expanded ? 'SHOW LESS' : 'SHOW FULL NOTE'; }));
    bindMobileQuoteCards(root);
    root.querySelectorAll('[data-mvp-follow-preset]').forEach((button) => button.addEventListener('click', (event) => {
      event.stopPropagation();
      const id = button.dataset.mvpFollowPreset;
      const input = root.querySelector(`[data-mvp-follow-date-input="${CSS.escape(id)}"]`);
      const days = Number(button.dataset.mvpFollowDays || 0);
      const date = new Date();
      date.setDate(date.getDate() + (Number.isFinite(days) ? days : 0));
      if (input) input.value = [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");
    }));
    root.querySelectorAll("[data-mvp-inline-inquiry-owner]").forEach((selectControl) => {
      ["click", "pointerdown", "mousedown", "keydown"].forEach((eventName) => {
        selectControl.addEventListener(eventName, (event) => event.stopPropagation());
      });
      selectControl.addEventListener("change", async (event) => {
        event.stopPropagation();
        const id = selectControl.dataset.mvpInlineInquiryOwner;
        if (!id || selectControl.disabled || state.inquiryOwnerSaving[id]) return;
        const previousValue = selectControl.dataset.mvpOwnerCurrent || "";
        const selectedValue = selectControl.value;
        state.inquiryOwnerSaving = { ...state.inquiryOwnerSaving, [id]: true };
        state.inquiryOwnerErrors = { ...state.inquiryOwnerErrors, [id]: "" };
        rerender();
        try {
          const result = await saveInquiryFollowUp?.(id, { ownerUserId: selectedValue === "__legacy__" ? undefined : selectedValue || null });
          if (result && result.ok === false) throw new Error(result.error || "Owner update failed.");
          state.inquiryOwnerErrors = { ...state.inquiryOwnerErrors, [id]: "" };
        } catch (error) {
          selectControl.value = previousValue;
          state.inquiryOwnerErrors = { ...state.inquiryOwnerErrors, [id]: error?.message || "Owner update failed." };
        } finally {
          const nextSaving = { ...state.inquiryOwnerSaving };
          delete nextSaving[id];
          state.inquiryOwnerSaving = nextSaving;
          rerender();
        }
      });
    });
    root.querySelectorAll('[data-mvp-save-follow]').forEach((button) => button.addEventListener('click', async () => {
      if (button.disabled) return;
      const id = button.dataset.mvpSaveFollow;
      const ownerControl = root.querySelector(`[data-mvp-inquiry-owner="${CSS.escape(id)}"]`);
      const ownerValue = ownerControl?.disabled || !ownerControl ? "__legacy__" : ownerControl.value;
      const followUpDate = root.querySelector(`[data-mvp-follow-date-input="${CSS.escape(id)}"]`)?.value || null;
      button.disabled = true;
      button.textContent = 'Saving...';
      const result = await saveInquiryFollowUp?.(id, { ownerUserId: ownerValue === "__legacy__" ? undefined : ownerValue || null, followUpDate });
      if (result?.ok === false) {button.disabled=false;button.textContent="Save Owner & Date";window.alert(result.error || result.message || "Follow-up could not be saved.");return;}
      rerender();
    }));
    root.querySelectorAll('[data-mvp-clear-follow]').forEach((button) => button.addEventListener('click', async () => {
      if (button.disabled) return;
      const id = button.dataset.mvpClearFollow;
      button.disabled = true;
      button.textContent = 'Clearing...';
      const result = await saveInquiryFollowUp?.(id, { ownerUserId: undefined, followUpDate: null });
      if (result?.ok === false) {button.disabled=false;button.textContent="Clear Follow-up";window.alert(result.error || result.message || "Follow-up could not be cleared.");return;}
      rerender();
    }));
    root.querySelectorAll("[data-mvp-follow-outcome]").forEach(field => field.addEventListener("change",()=>{
      const panel=field.closest(".ir-task-shell");
      const closing=field.value==="not_proceeding";
      panel.querySelector("[data-mvp-follow-reschedule]").closest("label").hidden=closing;
      panel.querySelector("[data-mvp-follow-message]").textContent=closing?"Saving this result closes the inquiry as lost.":"";
      panel.querySelector("[data-mvp-record-follow]").textContent=closing?"Mark as lost":"Save follow-up";
    }));
    root.querySelectorAll('[data-mvp-record-follow]').forEach((button) => button.addEventListener('click', async () => {
      if (button.disabled) return;
      const id = button.dataset.mvpRecordFollow;
      const outcome = root.querySelector(`[data-mvp-follow-outcome="${CSS.escape(id)}"]`)?.value || '';
      const reschedule = root.querySelector(`[data-mvp-follow-reschedule="${CSS.escape(id)}"]`)?.value || null;
      const message = root.querySelector(`[data-mvp-follow-message="${CSS.escape(id)}"]`);
      if (!outcome) { if (message) {message.textContent = 'Select a follow-up result.';message.scrollIntoView({block:"nearest"});} return; }
      if (["no_response", "customer_considering"].includes(outcome) && !reschedule) { if (message) { message.textContent = 'Choose a new follow-up date for this result.';message.scrollIntoView({block:"nearest"}); } return; }
      button.disabled = true;
      button.textContent = 'Saving...';
      const result = ["no_response", "customer_considering"].includes(outcome) ? await saveInquiryFollowUp?.(id, { followUpDate: reschedule }) : await handleInquiryFollowUpOutcome?.(id, outcome);
      if(result?.ok===false){button.disabled=false;button.textContent=outcome==="not_proceeding"?"Mark as lost":"Save follow-up";if(message)message.textContent=result.error||result.message||"Follow-up could not be saved.";return;}
      rerender();
    }));
    root.querySelectorAll("[data-mvp-save-production]").forEach((button) => button.addEventListener("click", async () => {
      if (button.disabled) return;
      const id = button.dataset.mvpSaveProduction;
      const staffControl = root.querySelector(`[data-mvp-production-staff="${CSS.escape(id)}"]`);
      const noteControl = root.querySelector(`[data-mvp-production-note="${CSS.escape(id)}"]`);
      const blockedControl = root.querySelector(`[data-mvp-production-blocked="${CSS.escape(id)}"]`);
      const changes = {};
      if (staffControl) changes.assignedUserId = staffControl.value === "__legacy__" ? null : staffControl.value || null;
      if (noteControl) changes.productionNote = noteControl.value.trim() || null;
      if (blockedControl) changes.blockedReason = blockedControl.value || null;
      button.disabled = true; button.textContent = "Saving...";
      await saveProduction(id, changes);
      rerender();
    }));
    root.querySelectorAll("[data-mvp-readiness-action]").forEach((button) => button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      state.orderTab = "requirements";
      state.orderReadinessError = "";
      state.orderReadinessAction = { id: button.dataset.mvpReadinessId, mode: button.dataset.mvpReadinessAction };
      rerender();
    }));
    root.querySelectorAll("[data-mvp-cancel-readiness]").forEach((button) => button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      state.orderReadinessAction = null;
      state.orderReadinessError = "";
      rerender();
    }));
    root.querySelectorAll("[data-mvp-save-readiness]").forEach((button) => button.addEventListener("click", async (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (button.disabled) return;
      const id = button.dataset.mvpSaveReadiness;
      const mode = button.dataset.mvpReadinessSaveMode;
      const panel = button.closest("[data-mvp-readiness-editor]");
      const changes = {};
      if (mode === "due_date") changes.dueDate = panel?.querySelector('[data-mvp-readiness-field="dueDate"]')?.value || null;
      if (mode === "staff") {
        const staffValue = panel?.querySelector('[data-mvp-readiness-field="assignedUserId"]')?.value || "";
        changes.assignedUserId = staffValue === "__legacy__" ? null : staffValue || null;
      }
      button.disabled = true;
      button.textContent = mode === "due_date" ? "SAVING DATE..." : "SAVING ASSIGNMENT...";
      const result = await saveProduction?.(id, changes);
      if (result && result.ok === false) {
        state.orderReadinessError = result.error || "Readiness update failed.";
      } else {
        state.orderReadinessAction = null;
        state.orderReadinessError = "";
      }
      rerender();
    }));
    root.querySelectorAll("[data-mvp-approve-order-artwork]").forEach((button) => button.addEventListener("click", async (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (button.disabled) return;
      const id = button.dataset.mvpApproveOrderArtwork;
      button.disabled = true;
      button.textContent = "APPROVING...";
      try {
        const result = await approveOrderArtwork?.(id);
        if (result && result.ok === false) throw new Error(result.error || "Artwork approval failed.");
        state.orderReadinessAction = null;
        state.orderReadinessError = "";
      } catch (error) {
        state.orderReadinessError = error?.message || "Artwork approval failed.";
      }
      rerender();
    }));
    root.querySelectorAll("[data-mvp-save-qc-note]").forEach((button) => button.addEventListener("click", async () => {
      if (button.disabled) return;
      const id = button.dataset.mvpSaveQcNote;
      const noteControl = root.querySelector(`[data-mvp-qc-note="${CSS.escape(id)}"]`);
      const changes = { qcNote: noteControl?.value?.trim() || null };
      button.disabled = true; button.textContent = "Saving...";
      await saveProduction(id, changes);
      rerender();
    }));
    root.querySelectorAll("[data-payment-preset]").forEach(button => button.addEventListener("click", () => {
      const input = button.closest("[data-mvp-payment-confirmation]")?.querySelector('[data-mvp-payment-field="amountReceived"]');
      if (input && !input.disabled) {
        input.value = button.dataset.paymentPreset;
        input.dispatchEvent(new Event("input", {bubbles:true}));
      }
    }));
    root.querySelectorAll('[data-mvp-payment-field="amountReceived"]').forEach(input => {
      const updateLabel = () => {
        const button = input.closest("[data-mvp-payment-confirmation]")?.querySelector("[data-mvp-confirm-payment]");
        if (!button || input.disabled) return;
        const amount = Number(input.value);
        const valid = input.value !== "" && Number.isFinite(amount) && amount > 0 && amount <= Number(input.max) && input.validity.valid;
        button.disabled = !valid;
        button.textContent = valid ? `CONFIRM ₱${amount.toLocaleString("en-US", {minimumFractionDigits:2,maximumFractionDigits:2})} PAYMENT` : "ENTER VALID PAYMENT AMOUNT";
      };
      input.addEventListener("input", updateLabel);
      updateLabel();
    });
    root.querySelectorAll("[data-mvp-confirm-payment]").forEach((button) => button.addEventListener("click", async () => {
      if (button.disabled) return;
      const id = button.dataset.mvpConfirmPayment;
      const form = button.closest("[data-mvp-payment-confirmation]");
      const message = form?.querySelector("[data-mvp-payment-message]");
      const amountReceived = form?.querySelector(`[data-mvp-payment-field="amountReceived"]`)?.value || "";
      const paymentSource = form?.querySelector(`[data-mvp-payment-field="paymentSource"]`)?.value || "";
      const referenceNumber = form?.querySelector(`[data-mvp-payment-field="referenceNumber"]`)?.value || "";
      const internalNote = form?.querySelector(`[data-mvp-payment-field="internalNote"]`)?.value || "";
      if (message) message.textContent = "Saving payment confirmation...";
      button.disabled = true;
      button.textContent = "Confirming...";
      await confirmPayment?.(id, { amountReceived, paymentSource, referenceNumber, internalNote });
      rerender();
    }));
    root.querySelectorAll("[data-mvp-release-order]").forEach((button) => button.addEventListener("click", async () => {
      if (button.disabled) return;
      const id = button.dataset.mvpReleaseOrder;
      if (!id) return;
      state.orderReleaseId = id;
      state.orderReleaseError = "";
      button.disabled = true;
      button.textContent = "RELEASING...";
      try {
        const result = await saveProduction?.(id, { releaseProduction: true });
        if (result && result.ok === false) throw new Error(result.error || "Release failed.");
      } catch (error) {
        state.orderReleaseError = error?.message || "Release failed.";
      } finally {
        state.orderReleaseId = null;
      }
      rerender();
    }));
    root.querySelectorAll("[data-mvp-fulfillment-action]").forEach((button) => button.addEventListener("click", async () => {
      if (button.disabled) return;
      const id = button.dataset.mvpFulfillmentAction;
      const trackingSubstatus = button.dataset.mvpFulfillmentStatus;
      if (!id || !trackingSubstatus) return;
      if (trackingSubstatus === "completed" && !window.confirm("Confirm the customer has received the order. This will mark the order Completed.")) return;
      state.orderFulfillmentId = id;
      state.orderFulfillmentError = "";
      button.disabled = true;
      button.textContent = trackingSubstatus === "ready_for_pickup" ? "MARKING..." : "SAVING...";
      try {
        const result = await saveFulfillment?.(id, {
          trackingSubstatus,
          trackingNote: trackingSubstatus === "ready_for_pickup" ? "Ready for pickup." : undefined,
        });
        if (result && result.ok === false) throw new Error(result.error || "Fulfillment update failed.");
      } catch (error) {
        state.orderFulfillmentError = error?.message || "Fulfillment update failed.";
      } finally {
        state.orderFulfillmentId = null;
      }
      rerender();
    }));
    root.querySelectorAll("[data-mvp-start-production]").forEach((button) => button.addEventListener("click", async () => {
      if (button.disabled) return;
      const id = button.dataset.mvpStartProduction;
      button.disabled = true;
      button.textContent = "Starting...";
      await saveProduction(id, { startProduction: true });
      rerender();
    }));
    root.querySelectorAll("[data-mvp-advance]").forEach((button) => button.addEventListener("click", async () => {
      if (button.disabled) return;
      const id = button.dataset.mvpAdvance;
      const staffControl = root.querySelector(`[data-mvp-production-staff="${CSS.escape(id)}"]`);
      const noteControl = root.querySelector(`[data-mvp-production-note="${CSS.escape(id)}"]`);
      const blockedControl = root.querySelector(`[data-mvp-production-blocked="${CSS.escape(id)}"]`);
      const changes = { productionStage: button.dataset.mvpNext };
      if (staffControl) changes.assignedUserId = staffControl.value === "__legacy__" ? null : staffControl.value || null;
      if (noteControl) changes.productionNote = noteControl.value.trim() || null;
      if (blockedControl) changes.blockedReason = blockedControl.value || null;
      button.disabled = true; button.textContent = "Saving...";
      await saveProduction(id, changes);
      rerender();
    }));
  }

  function bindInquiryMoreDismiss(root) {
    if (root.__mvpInquiryMoreDismissBound) return;
    root.__mvpInquiryMoreDismissBound = true;
    root.addEventListener("click", (event) => {
      if (!event.target.closest(".mvp-more-wrap")) closeInquiryMoreMenus(root);
    });
    root.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeInquiryMoreMenus(root);
    });
  }

  function closeInquiryMoreMenus(root) {
    root.querySelectorAll(".mvp-more-menu").forEach((menu) => { menu.hidden = true; });
    root.querySelectorAll("[data-mvp-more-toggle]").forEach((button) => button.setAttribute("aria-expanded", "false"));
  }

  function filterBar(scope, items, fields) {
    const values = state[scope];
    const services = [...new Set(items.map((item) => item.service).filter(Boolean))].sort();
    const people = assignmentFilterOptions();
    const controls = [`<label class="mvp-search"><span aria-hidden="true">⌕</span><input type="search" data-mvp-filter="${scope}:search" value="${html(values.search)}" placeholder="Search code, customer, product..." /><kbd>⌘ K</kbd></label>`];
    if (fields.includes("owner")) controls.push(select(scope, "owner", "All Owners", people, values.owner, true));
    if (fields.includes("staff")) controls.push(select(scope, "staff", "All Staff", people, values.staff, true));
    if (fields.includes("method")) controls.push(select(scope, "method", "All Methods", productionMethods(items), values.method));
    if (fields.includes("service")) controls.push(select(scope, "service", "All Services", services, values.service));
    if (fields.includes("stage")) controls.push(select(scope, "stage", "All Stages", PRODUCTION_STAGES, values.stage));
    if (fields.includes("production")) controls.push(select(scope, "production", "All Production", PRODUCTION_STAGES, values.production));
    if (fields.includes("artwork")) controls.push(select(scope, "artwork", "All Artwork", [["approved", "Art approved"], ["pending", "Art pending"], ["revision", "Revision needed"], ["not_set", "Not set"]], values.artwork));
    if (fields.includes("payment")) controls.push(select(scope, "payment", "All Payments", scope === "order" ? ["NOT SET", "UNPAID", "FOR VERIFICATION", "PARTIAL", "50% DP", "PAID"] : ["Not Yet Requested", "Payment Required", "Pay at Shop", "Correction Required", "For Verification", "Down Payment Confirmed", "Paid"], values.payment));
    if (fields.includes("fulfillment")) controls.push(select(scope, "fulfillment", "All Fulfillment", [["pickup", "Pickup"], ["delivery", "Delivery"]], values.fulfillment));
    if (fields.includes("blocker")) controls.push(select(scope, "blocker", "All Blockers", [["blocked", "Blocked"], ["clear", "Not blocked"]], values.blocker));
    if (fields.includes("due")) controls.push(select(scope, "due", scope === "inquiry" ? "All Follow-up" : "All Dates", [["overdue", "Overdue"], ["today", "Due today"], ["week", "This week"]], values.due));
    if (scope === "inquiry") controls.push(`<button class="mvp-reset-filters" type="button" data-mvp-reset-filters="inquiry"><span aria-hidden="true">↺</span> Reset Filters</button>`);
    return `<section class="mvp-filter-bar">${controls.join("")}</section>`;
  }

  function select(scope, name, allLabel, options, value, includeUnassigned = false) {
    const rows = options.map((option) => Array.isArray(option) ? option : [option, option]);
    if (includeUnassigned) rows.push([scope === "production" ? "Not Yet Assigned" : "Unassigned", "Unassigned"]);
    return `<select data-mvp-filter="${scope}:${name}"><option value="all">${allLabel}</option>${rows.map(([keyValue, label]) => `<option value="${html(keyValue)}" ${value === keyValue ? "selected" : ""}>${html(label)}</option>`).join("")}</select>`;
  }

  function table(type, headers, rows, emptyLabel, footer = "") {
    return `<section class="mvp-table-wrap"><div class="mvp-table ${type}" role="table"><div class="mvp-table-head" role="row">${headers.map((header) => `<span role="columnheader">${html(header)}${type === "inquiry" && header !== "Action" ? `<i aria-hidden="true">&#8597;</i>` : ""}</span>`).join("")}</div><div role="rowgroup">${rows.length ? rows.join("") : empty(emptyLabel)}</div></div>${footer}</section>`;
  }

  function row(type, id, cells) {
    return `<div class="mvp-table-row" data-mvp-open="${type}" data-mvp-id="${html(id)}" role="row" tabindex="0">${cells.join("")}</div>`;
  }

  function drawer(type, item, statusLabel, body, footer = "") {
    const drawerCode = type === "order" ? orderReference(item) : type === "production" ? jobReference(item) : item.id;
    if (String(type).includes("locked")) return `<button class="mvp-drawer-backdrop" data-mvp-close type="button" aria-label="Close details"></button><aside class="mvp-drawer ${type}" aria-label="${type} details"><button class="mvp-locked-close" type="button" data-mvp-close aria-label="Close details">X</button><div class="mvp-drawer-body">${body}</div><footer class="mvp-drawer-footer">${footer}</footer></aside>`;
    return `<button class="mvp-drawer-backdrop" data-mvp-close type="button" aria-label="Close details"></button><aside class="mvp-drawer ${type}" aria-label="${type} details"><header><div><code>${html(drawerCode)}</code><h2>${html(item.customer || item.company || "Details")}</h2><mark>${html(statusLabel)}</mark></div><button type="button" data-mvp-close aria-label="Close details">X</button></header><div class="mvp-drawer-body">${body}</div><footer class="mvp-drawer-footer">${footer}</footer></aside>`;
  }

  function detailSection(title, rows, note = "") {
    return `<section class="mvp-drawer-section"><h3>${html(title)}</h3><div class="mvp-detail-grid">${rows.map(([label, value]) => `<div><span>${html(label)}</span><strong>${html(value || "Not set")}</strong></div>`).join("")}</div>${noteBlock(note)}</section>`;
  }

  function noteBlock(note = "") {
    const text = String(note || "").trim();
    if (!text) return "";
    const canExpand = text.length > 160 || text.split(/\r?\n/).length > 3;
    return `<div class="mvp-note-wrap ${canExpand ? "is-clamped" : ""}"><p class="mvp-customer-message">${html(text)}</p>${canExpand ? `<button class="mvp-note-toggle" data-mvp-note-toggle type="button">SHOW FULL NOTE</button>` : ""}</div>`;
  }

  function pageTitle(kicker, title, meta) {
    return `<header class="mvp-page-title"><div><span>${html(kicker)}</span><h1>${html(title)}</h1></div><strong>${html(meta)}</strong></header>`;
  }

  function metricSection(title, metrics, className) {
    return `<section class="mvp-section"><div class="mvp-section-title"><h2>${title}</h2></div><div class="mvp-metrics ${className}">${metrics.join("")}</div></section>`;
  }

  function metric(label, value, route, hint = "", tone = "") {
    return `<button class="mvp-metric ${tone}" type="button" data-mvp-route="${html(route)}"><span>${html(label)}</span><strong>${value}</strong><small>${html(hint)}</small></button>`;
  }

  function snapshot(orders, production, inProgress) {
    return `<section class="mvp-section"><div class="mvp-section-title"><h2>Production Snapshot</h2><button data-mvp-route="/production" type="button">Open &rarr;</button></div><div class="mvp-snapshot"><span>Queued <b>${production.queued}</b></span><span>Blocked <b>${orders.filter((item) => blockedReason(item)).length}</b></span><span>In Progress <b>${inProgress}</b></span><span>Ready <b>${production.ready}</b></span><span>Completed <b>${production.completed}</b></span></div></section>`;
  }

  function staffWorkload(orders) {
    const rows = assignmentUsers().map((user) => ({ staff: assignmentName(user), count: orders.filter((item) => item.assignedUserId === user.userId && !["ready", "completed"].includes(productionStage(item))).length, overdue: orders.filter((item) => item.assignedUserId === user.userId && due(item).key === "overdue").length })).filter((row) => row.count || row.overdue);
    return `<section class="mvp-section"><div class="mvp-section-title"><h2>Staff Workload</h2></div><div class="mvp-workload">${rows.length ? rows.map((row) => `<span><i>${row.staff.slice(0, 2).toUpperCase()}</i><strong>${html(row.staff)}</strong><b>${row.count} active${row.overdue ? ` / ${row.overdue} overdue` : ""}</b></span>`).join("") : empty("NO STAFF ASSIGNMENTS YET")}</div></section>`;
  }

  function priority(item, reason, when, route, tone) { return { code: item.id, customer: item.customer || "Unnamed", reason, when, route, tone }; }
  function priorityRow(item) { return `<button type="button" data-mvp-route="${html(item.route)}"><code>${html(item.code)}</code><strong>${html(item.customer)}</strong><span>${html(item.reason)}</span><b class="${item.tone}">${html(item.when)}</b><i>View</i></button>`; }
  function countBy(keys, items, getter) { return Object.fromEntries(keys.map((value) => [value, items.filter((item) => getter(item) === value).length])); }
  function inquiryListService(item) {
    const service = serviceDisplay(item);
    // Keep the total and unit, not an attached size breakdown. Full quantity remains in the drawer.
    const qty = quantityDisplay(item).replace(/\s*\((?:[XSML0-9]+\s*:[^)]*)\)\s*$/i, "").trim();
    return [service, qty].filter(value => value && value !== "-" && value !== "Not set").join(" · ");
  }
  function inquiryMobileCard(item, stage) {
    const serviceQty = inquiryListService(item);
    const action = inquiryPrimaryAction(item, stage);
    return `<article class="mvp-inquiry-mobile-card ir-list-mobile" data-mvp-open="inquiry" data-mvp-id="${html(item.id)}" role="button" tabindex="0"><div class="ir-mobile-top">${strong(item.customer || "Unnamed customer")}${status(QUOTE_STAGES[stage], stage)}</div><div class="ir-mobile-request"><div class="ir-list-request">${strong(itemDisplay(item))}${serviceQty ? `<small title="${html(serviceQty)}">${html(serviceQty)}</small>` : ""}</div><b>${html(quoteAmount(item))}</b></div><div class="ir-mobile-owner"><span title="${html(owner(item))}">${html(owner(item))}</span>${item.followUpDate ? followUpCell(item) : ""}</div><div class="mvp-guided-card-action" ${action.route ? `data-mvp-route="${html(action.route)}"` : ""}><b>${html(action.label)}</b><span aria-hidden="true">›</span></div></article>`;
  }
  function itemDisplay(item) {
    return normalizeItemForDisplay(cleanCustomerSuppliedLabel(product(item)), serviceDisplay(item));
  }
  function itemSourceLabel(item) {
    return /^customer-supplied\b/i.test(String(product(item) || "")) ? "Customer-owned item" : "Not set";
  }
  function itemCell(item) {
    const source = itemSourceLabel(item);
    return `<span class="mvp-item-cell" title="${html(itemDisplay(item))}"><strong>${html(itemDisplay(item))}</strong>${source === "Customer-owned item" ? "<small>OWN ITEM</small>" : ""}</span>`;
  }
  function customerCell(item) {
    const phone = String(item.contact || "").trim();
    const identity = item.customerId ? "LINKED ID" : phone ? "UNLINKED" : "ANONYMOUS";
    return `<span class="mvp-customer-cell" title="${html(item.customer || "Unnamed customer")}"><strong>${html(item.customer || "Unnamed customer")}</strong><small>${html(phone || "No contact")} / ${html(identity)}</small></span>`;
  }
  function cleanCustomerSuppliedLabel(value) {
    return String(value || "Not set").replace(/^customer-supplied\s*/i, "").trim() || "Other";
  }
  function normalizeItemForDisplay(value, service) {
    let text = String(value || "Not set").trim();
    const serviceText = String(service || "").trim();
    if (!text || text === "-") return "Not set";
    if (!serviceText || serviceText === "-") return text;

    const escapePattern = (input) => input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const aliases = serviceText === "DTF" ? ["DTF", "DTF Print", "DTF Printing"] : serviceText === "Embroidery" ? ["Embroidery"] : serviceText === "Screen Printing" ? ["Screen Printing", "Screen Print"] : [serviceText];
    for (const alias of aliases) {
      const pattern = escapePattern(alias);
      text = text
        .replace(new RegExp(`\\s*\\(${pattern}\\)\\s*$`, "i"), "")
        .replace(new RegExp(`\\s*[+/\\-]\\s*${pattern}\\s*$`, "i"), "")
        .replace(new RegExp(`\\s+${pattern}\\s*$`, "i"), "")
        .replace(new RegExp(`^${pattern}\\s*[+/\\-]\\s*`, "i"), "")
        .trim();
    }
    return text || value || "Not set";
  }
  function serviceDisplay(item) {
    const value = String(item.service || "").trim();
    const normalized = value.toLowerCase();
    if (!value || normalized.startsWith("customer-supplied")) return "-";
    if (/^TRY-POS-/.test(item.id) && value.includes(" + ")) {
      const methods = value.split(" + ");
      if (methods.every(x=>["Embroidery","DTF print","Screen print"].includes(x))) return methods.join(" + ");
    }
    if (normalized.includes("embro")) return "Embroidery";
    if (normalized.includes("screen")) return "Screen Printing";
    if (normalized.includes("dtf")) return "DTF";
    return value;
  }
  function normalizePhilippineMobile(value) {
    const digits = String(value || "").replace(/\D+/g, "");
    if (/^09\d{9}$/.test(digits)) return `+63${digits.slice(1)}`;
    if (/^639\d{9}$/.test(digits)) return `+${digits}`;
    if (/^9\d{9}$/.test(digits)) return `+63${digits}`;
    return "";
  }
  function requestCell(item, compact = false) {
    const summary = `${fulfillment(item).toUpperCase()} ${String.fromCharCode(183)} ${artworkState(item)}`;
    return `<span class="mvp-request-cell" title="${html(summary)} / ${html(customerNotes(item) || "No notes")}"><strong>${html(summary)}</strong>${compact && !customerNotes(item) ? "" : `<small>${html(customerNotes(item) || "No notes")}</small>`}</span>`;
  }
  function quantityCell(item) {
    const qty = String(item.qty || "").trim() || displayDash();
    const secondary = String(item.sizeBreakdown || "").trim();
    return `<span class="mvp-qty-cell" title="${html([qty, secondary].filter(Boolean).join(" / "))}"><strong>${html(qty)}</strong>${secondary ? `<small>${html(secondary)}</small>` : ""}</span>`;
  }
  function inquiryActionCell(item) {
    const action = inquiryPrimaryAction(item, quoteStage(item));
    return `<span class="mvp-inquiry-action-cell"><button type="button" ${action.route ? `data-mvp-route="${html(action.route)}"` : ""}>${html(action.label)} <i aria-hidden="true">&rsaquo;</i></button></span>`;
  }
  function inquiryPagination(total, currentPage, pageCount, pageSize) {
    if (!total) return `<footer class="mvp-inquiry-pagination"><span>Showing 0 inquiries</span></footer>`;
    const start = (currentPage - 1) * pageSize + 1;
    const end = Math.min(total, currentPage * pageSize);
    const pages = Array.from({ length: pageCount }, (_, index) => index + 1).slice(0, 5);
    return `<footer class="mvp-inquiry-pagination"><span>Showing ${start} to ${end} of ${total} ${total === 1 ? "inquiry" : "inquiries"}</span><nav aria-label="Inquiry pagination"><button type="button" data-mvp-page="${Math.max(1, currentPage - 1)}" ${currentPage === 1 ? "disabled" : ""}>‹</button>${pages.map((page) => `<button type="button" data-mvp-page="${page}" class="${page === currentPage ? "active" : ""}" aria-current="${page === currentPage ? "page" : "false"}">${page}</button>`).join("")}<button type="button" data-mvp-page="${Math.min(pageCount, currentPage + 1)}" ${currentPage === pageCount ? "disabled" : ""}>›</button><small>${pageSize} / page</small></nav></footer>`;
  }
  function toTitleCase(value) {
    return String(value || "").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
  }
  function inquiryKpiLabel(value) {
    return toTitleCase(value).replace("Follow-Up", "Follow-up");
  }
  function artworkState(item) {
    const status = key(item.artworkStatus);
    const artworkUrl = String(item.artworkUrl || "").trim();
    const hasSupportedLink = /^https?:\/\/(?:www\.)?(?:canva\.com|drive\.google\.com|dropbox\.com|figma\.com)\//i.test(artworkUrl);
    if (artworkUrl || hasSupportedLink || ["submitted", "under_review", "approved", "approval_required", "revision_requested"].includes(status)) return "ART READY";
    if (["send_later", "later", "art_later"].includes(status)) return "ART LATER";
    if (["none", "no_art", "no_artwork"].includes(status)) return "NO ART";
    return "NOT SET";
  }
  function quoteAmount(item) {
    const number = Number(item.quotedAmount);
    return Number.isFinite(number) && number > 0 ? peso(number) : displayDash();
  }
  function followUpLabel(item) {
    if (!item.followUpDate) return displayDash();
    const state = inquiryDue(item);
    if (state === "today") return "TODAY";
    if (state === "overdue") return "OVERDUE";
    const date = new Date(`${item.followUpDate}T00:00:00`);
    return Number.isNaN(date.getTime()) ? displayDash() : date.toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase();
  }
  function followUpCell(item) {
    return `<span class="mvp-due ${inquiryDue(item)}" title="${html(item.followUpDate ? shortDate(item.followUpDate) : "No active follow-up")}">${html(followUpLabel(item))}</span>`;
  }
  function isFollowUpDue(item) {
    if (!item.followUpDate || confirmed(item)) return false;
    if (["approved", "lost"].includes(quoteStage(item))) return false;
    const follow = new Date(`${item.followUpDate}T00:00:00`);
    const today = new Date();today.setHours(0,0,0,0);
    return Number.isFinite(follow.getTime()) && follow <= today;
  }
  function internalInquirySection(item, compact = false) {
    const ownerDisabled = assignmentControlsDisabled();
    const ownerHelp = assignmentNotice();
    return `<section class="mvp-drawer-section mvp-internal-section">${compact ? "" : "<h3>Internal</h3>"}<div class="mvp-internal-controls">
      <label><span>Owner</span><select data-mvp-inquiry-owner="${html(item.id)}" ${ownerDisabled ? "disabled" : ""}>${assignmentSelectOptions(item.ownerUserId, item.owner || item.ownerId, "Unassigned")}</select>${ownerHelp}</label>
      <label><span>Next Follow-up</span><input data-mvp-follow-date-input="${html(item.id)}" type="date" value="${html(item.followUpDate || "")}" /></label>
      <div class="mvp-follow-presets"><button type="button" data-mvp-follow-preset="${html(item.id)}" data-mvp-follow-days="0">Today</button><button type="button" data-mvp-follow-preset="${html(item.id)}" data-mvp-follow-days="1">Tomorrow</button><button type="button" data-mvp-follow-preset="${html(item.id)}" data-mvp-follow-days="3">+3 Days</button></div>
      <div class="mvp-follow-actions"><button class="mvp-secondary-action" type="button" data-mvp-save-follow="${html(item.id)}">Save Owner & Date</button><button class="mvp-ghost-action" type="button" data-mvp-clear-follow="${html(item.id)}">Clear Follow-up</button></div>
    </div>${compact ? "" : `<div class="mvp-detail-grid"><div><span>Priority</span><strong>${html(item.priority || "Normal")}</strong></div><div><span>Internal Note</span><strong>${html(item.productionNote || item.internalNote || "Not set")}</strong></div><div><span>Last Update</span><strong>${html(dateTime(item.updatedAt))}</strong></div></div>`}</section>`;
  }
  function recordFollowUpBox(item, showSave = true) {
    const id = html(item.id);
    return `<section class="iv3-card ir-result">
      <h3>Follow-up${item.followUpDate ? ` · ${html(followUpLabel(item))}` : ""}</h3>
      <div class="ir-result-fields">
        <label>Customer response<select data-mvp-follow-outcome="${id}"><option value="">Select result</option><option value="no_response">No response</option><option value="customer_considering">Still deciding</option><option value="not_proceeding">Not proceeding</option></select></label>
        <label>Next follow-up<input data-mvp-follow-reschedule="${id}" type="date"></label>
      </div>
      <p role="status" data-mvp-follow-message="${id}"></p>
      ${showSave ? `<button class="mvp-action-secondary" type="button" data-mvp-record-follow="${id}">Save follow-up</button>` : ""}
    </section>`;
  }
  function copyButton(label, value, aria) { return `<button class="mvp-copy" type="button" data-mvp-copy="${html(value)}" aria-label="Copy ${html(aria)} ${html(label)}"><span>${html(label)}</span><small>Copy</small></button>`; }
  function strong(value) { return `<strong title="${html(value)}">${html(value)}</strong>`; }
  function cell(value) { return `<span title="${html(value)}">${html(value)}</span>`; }
  function status(label, tone) { return `<b class="mvp-status ${tone}" title="${html(label)}">${html(label)}</b>`; }
  function empty(label) { return `<p class="mvp-empty">${html(label)}</p>`; }
  function stationFor(item) { const value = String(item.service || "").toLowerCase(); return value.includes("embro") ? "embroidery" : value.includes("screen") ? "screen_printing" : "printing"; }
  function inquiryDue(item) { if (!item.followUpDate) return "none"; const date = new Date(`${item.followUpDate}T00:00:00`); const today = new Date();today.setHours(0,0,0,0); if (date < today) return "overdue"; if (+date === +today) return "today"; return "week"; }
  function fulfillment(item) { const value = key(item.fulfillmentMethod); return value === "pickup" ? "Pickup" : value === "delivery" ? "Delivery" : "Not set"; }
  function tracking(item) { const labels = { ready_for_pickup: "Ready for Pickup", out_for_delivery: "Out for Delivery", delivered: "Delivered", completed: "Completed" }; return labels[key(item.trackingSubstatus)] || "Not set"; }
  function paymentSummary(item) { const total = amount(item.quotedAmount); const selected = amount(item.paymentSelectedAmount); const paid = amount(item.paymentVerifiedAmount || item.paymentConfirmedAmount); const balance = Math.max(total - paid, 0); return detailSection("Payment", [["Status", paymentLabel(item)], ["Method", paymentMethodLabel(item.paymentMethod)], ["Type", paymentTypeLabel(item.paymentType)], ["Selected Amount", selected ? money(selected) : "Not selected"], ["Reference", item.paymentReference || "Not set"], ["Customer Note", item.paymentCustomerNote || "Not set"], ["Total Amount", money(total)], ["Amount Verified", money(paid)], ["Balance", money(balance)]]); }
  function paymentTypeLabel(value) { const text = key(value); if (text === "down_payment") return "Down Payment"; if (text === "full") return "Full Payment"; if (text === "shop") return "Pay at Shop"; return "Not selected"; }
  function paymentMethodLabel(value) { const text = key(value); if (text === "online") return "Pay Online"; if (text === "cash") return "Cash at Shop"; if (text === "gcash") return "GCash"; if (text === "bank_transfer") return "Bank Transfer"; if (text === "card") return "Card"; if (text === "other") return "Other"; return "Not selected"; }
  function amount(value) { const number = Number(value); return Number.isFinite(number) && number > 0 ? number : 0; }
  function messageValue(message, labels) { for (const label of labels) { const match = String(message || "").match(new RegExp(`^${label}\\s*(?::|—|–)\\s*(.+)$`, "im")); if (match?.[1]?.trim()) return match[1].trim(); } return ""; }
  function customerNotes(item) {
    const direct = String(item.notes || item.customerNotes || "").trim();
    if (direct) return direct;
    const match = String(item.message || "").match(/^Notes:\s*([\s\S]*?)(?=\nCustomer-side submitted at:\s|$)/m);
    const extracted = match?.[1]?.trim() || "";
    return extracted && extracted.toLowerCase() !== "none" ? extracted : "";
  }
  function shortDate(value) { if (!value) return "-"; const date = new Date(`${String(value).slice(0, 10)}T00:00:00`); return Number.isNaN(date.getTime()) ? "-" : date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }
  function dateTime(value) { if (!value) return "Not set"; const date = new Date(value); return Number.isNaN(date.getTime()) ? "Not set" : date.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }); }
  function money(value) { const number = Number(value); return Number.isFinite(number) ? peso(number) : "Not set"; }
  function peso(value) { const number = Number(value); return Number.isFinite(number) ? `${String.fromCharCode(8369)}${formatAmountNumber(number)}` : displayDash(); }
  function formatAmountNumber(number) { return Number.isInteger(number) ? number.toLocaleString("en-US") : number.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function displayDash() { return String.fromCharCode(8212); }
  function key(value) { return String(value || "").trim().toLowerCase().replace(/[\s-]+/g, "_"); }
  function todayIso() { return new Date().toISOString().slice(0, 10); }
  function clearQuery() { if (window.location.search) window.history.replaceState({}, "", window.location.pathname); }
  function focusAtEnd(filter) { requestAnimationFrame(() => { const field = document.querySelector(`[data-mvp-filter="${filter}"]`); field?.focus(); field?.setSelectionRange?.(field.value.length, field.value.length); }); }
  function html(value) { return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char]); }
}


