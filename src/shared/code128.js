const CODE128_PATTERNS = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
  "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
  "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
  "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
  "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
  "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
  "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
  "114131", "311141", "411131", "211412", "211214", "211232", "2331112",
];

const START_B = 104;
const STOP = 106;

export function encodeCode128B(value) {
  const text = String(value ?? "");
  if (!text) throw new Error("Barcode text is required.");
  const codes = [START_B];
  for (const character of text) {
    const charCode = character.charCodeAt(0);
    if (charCode < 32 || charCode > 127) {
      throw new Error("Code128-B supports ASCII characters 32-127 only.");
    }
    codes.push(charCode - 32);
  }
  codes.push(calculateCode128Checksum(codes));
  codes.push(STOP);
  return codes;
}

export function calculateCode128Checksum(codes) {
  if (!Array.isArray(codes) || codes[0] !== START_B) throw new Error("Code128-B codes must start with Start B.");
  const total = codes.slice(1).reduce((sum, code, index) => sum + code * (index + 1), START_B);
  return total % 103;
}

export function getCode128Pattern(value) {
  return encodeCode128B(value).map((code) => CODE128_PATTERNS[code]).join("");
}

export function renderCode128Svg(value, { width = 320, height = 86, showText = true } = {}) {
  const text = String(value ?? "");
  const pattern = getCode128Pattern(text);
  const modules = pattern.split("").reduce((sum, item) => sum + Number(item), 0);
  const barHeight = showText ? height - 22 : height;
  let x = 0;
  let bars = "";

  pattern.split("").forEach((rawWidth, index) => {
    const moduleWidth = Number(rawWidth);
    if (index % 2 === 0) {
      bars += `<rect x="${x}" y="0" width="${moduleWidth}" height="${barHeight}" />`;
    }
    x += moduleWidth;
  });

  return `<svg class="code128-svg" viewBox="0 0 ${modules} ${height}" width="${width}" height="${height}" role="img" aria-label="CODE128 ${escapeSvg(text)}" xmlns="http://www.w3.org/2000/svg"><g fill="#111111">${bars}</g>${showText ? `<text x="${modules / 2}" y="${height - 5}" text-anchor="middle" font-family="Arial, sans-serif" font-size="10" letter-spacing="0">${escapeSvg(text)}</text>` : ""}</svg>`;
}

function escapeSvg(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** Print numeric labels at two 203-dpi dots per module, with 10-module quiet zones. */
export function renderCompactLabelBarcode(value) {
  const text = String(value ?? "");
  const numeric = /^(?:[0-9]{2})+$/.test(text);
  const codes = numeric ? [105, ...text.match(/../g).map(Number)] : encodeCode128B(text).slice(0, -2);
  const checksum = codes.slice(1).reduce((sum, code, index) => sum + code * (index + 1), codes[0]) % 103;
  const pattern = [...codes, checksum, STOP].map(code => CODE128_PATTERNS[code]).join("");
  let x = 10;
  let bars = "";
  for (const [index, raw] of [...pattern].entries()) {
    const w = Number(raw);
    if (index % 2 === 0) bars += `<rect x="${x}" y="0" width="${w}" height="88"/>`;
    x += w;
  }
  const modules = x + 10;
  const width = Math.min(28, modules * 2 * 25.4 / 203);
  return `<svg class="code128-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${modules} 88" preserveAspectRatio="none" style="width:${width}mm;height:11mm;max-width:100%;display:block;margin:0 auto" role="img" aria-label="CODE128 ${escapeSvg(text)}"><g fill="#000">${bars}</g></svg>`;
}
