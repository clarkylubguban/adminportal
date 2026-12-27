import { access, readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";

const requiredFiles = [
  "index.html",
  "src/main.js",
  "src/mvpDashboard.js",
  "api/_lib/opsWorkflow.js",
  "api/inquiries/[id]/workflow.js",
  "src/styles.css",
  "src/materials5a.js",
  "src/materials5a.css",
  "src/services/adminMaterials.js",
  "vercel.json",
];

await Promise.all(requiredFiles.map((file) => access(file)));

const appCode = `${await readFile("src/main.js", "utf8")}\n${await readFile("src/mvpDashboard.js", "utf8")}`;
const html = await readFile("index.html", "utf8");
const requiredCopy = [
  "TRRY Admin",
  "Overview",
  "Orders",
  "Clients",
  "Products",
  "Settings",
  "Urban Coffee",
  "Admin Polo Uniform",
  "Embroidered Staff Cap",
  "admin.trryapparel.com",
  "Pending Review",
  "Save Inquiry",
  "Inquiry Pipeline",
  "Confirmed Orders",
  "PRODUCTION",
  "What needs attention today",
  "NO QUOTATION / NO WORK",
  "NO CONFIRMED ORDER / DO NOT PRINT",
  "RELEASED ORDERS ONLY",
  "Create Order",
  "Native TRRY Order",
  "Production Snapshot",
  "Search clients by name, slug, or domain...",
  "Add New Client",
  "Copy Portal Link",
  "Products module parked",
  "Search request no., client, or requested by...",
  "Update Status",
  "Add Internal Note",
  "Open Portal",
  "View Orders",
  "Select a product to view details.",
  "Portal visibility",
  "View in Client Portal",
  "Copy Product Code",
  "Product code copied",
  "Edit Product",
  "System Information",
  "Workflow gates",
];

for (const text of requiredCopy) {
  if (!appCode.includes(text)) {
    throw new Error(`Missing required UI text: ${text}`);
  }
}

for (const text of ["TRRY Apparel Management", "/src/styles.css", "/src/env.js", "/src/main.js", "/src/materials5a.css", "/src/materials5a.js"]) {
  if (!html.includes(text)) {
    throw new Error(`Root index.html is missing: ${text}`);
  }
}

const staleTemplateName = ["zen", "da"].join("");
const staleTemplatePattern = new RegExp(staleTemplateName, "i");
const disallowedCopy = [
  ["Urb", "an", "Sti", "tch", "Co."],
  ["Pe", "ak", "Perf", "ormance"],
  ["Veloc", "ity", "Spo", "rts"],
  ["Elev", "ate", "App", "arel"],
  ["Sum", "mit", "Athl", "etics"],
  ["Sal", "on", "Aur", "elia"],
  ["Cli", "nic", "Cent", "ral"],
  ["Al", "ex", "Tho", "rne"],
  ["UC", "000126"],
  ["SA", "000125"],
  ["CC", "000124"],
  ["Dr.", "Ama", "nda", "Ru", "iz"],
  ["Ma", "ya", "Pat", "el"],
  ["Cla", "rk", "Lub", "guban"],
];

if (staleTemplatePattern.test(html) || staleTemplatePattern.test(appCode)) {
  throw new Error("Found stale copy in deployable app files.");
}

for (const parts of disallowedCopy) {
  const text = parts.length === 2 && parts[0].length === 2
    ? parts.join("-")
    : parts.join("").replace("Co.", " Co.");
  if (html.includes(text) || appCode.includes(text)) {
    throw new Error(`Found disallowed placeholder copy: ${text}`);
  }
}

const materialsCode = await readFile("src/materials5a.js", "utf8");
for (const text of ["Raw Materials", "Purchase History", "weighted-average cost", "Confirm receipt"]) {
  if (!materialsCode.includes(text)) throw new Error(`Raw Materials UI is missing required copy: ${text}`);
}
const syntaxCheck = spawnSync(process.execPath, ["--check", "src/materials5a.js"], { encoding: "utf8" });
if (syntaxCheck.status !== 0) throw new Error(`Raw Materials module syntax check failed: ${syntaxCheck.stderr || syntaxCheck.stdout}`);
const phase5aTests = spawnSync(process.execPath, ["scripts/test-phase-5a-material-costing.mjs"], { encoding: "utf8" });
if (phase5aTests.status !== 0) throw new Error(`Phase 5A costing tests failed: ${phase5aTests.stderr || phase5aTests.stdout}`);

console.log("Build validation passed.");
