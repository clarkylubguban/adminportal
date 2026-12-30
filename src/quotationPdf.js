// Browser-only export. Only explicitly selected customer fields reach the canvas.
export function downloadQuotation(q) {
  const pages = [];
  const canvas = document.createElement('canvas');
  canvas.width = 1500;
  canvas.height = 2070;
  const ctx = canvas.getContext('2d');
  ctx.scale(3, 3);
  const ink = '#16191b', lime = '#b7fa28', muted = '#51585f', light = '#f1f3f4';
  let y;
  function box(x, top, width, height, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, top, width, height);
  }
  function text(value, x, top, size = 11, bold = false, color = ink, align = 'left', width = 440) {
    ctx.fillStyle = color;
    ctx.font = (bold ? 'bold ' : '') + size + 'px Arial, sans-serif';
    ctx.textAlign = align;
    ctx.fillText(value, x, top, width);
  }
  function start() {
    box(0, 0, 500, 690, 'white');
    box(0, 0, 500, 58, ink);
    text('TRRY', 29, 37, 24, true, lime);
    text('APPAREL', 100, 37, 12, true, 'white');
    text(new Date().toLocaleDateString('en-GB', {
      timeZone: 'Asia/Manila', day: 'numeric', month: 'short', year: 'numeric'
    }).toUpperCase(), 471, 35, 11, true, 'white', 'right');
    text('Quotation', 29, 97, 26, true);
    box(344, 76, 127, 25, lime);
    text('DRAFT FOR REVIEW', 407, 92, 10, true, ink, 'center');
    text(q.id, 29, 116, 10, false, muted);
    y = 142;
  }
  function finish() {
    box(29, 646, 442, 1, light);
    text('TRRY Apparel   /   Torralba St., Brgy. Poblacion, Iligan City', 29, 667, 9, false, muted);
    text(String(pages.length + 1), 471, 667, 10, true, muted, 'right');
    const data = canvas.toDataURL('image/jpeg', 0.94);
    if (!data.startsWith('data:image/jpeg')) throw Error('JPEG export unavailable');
    pages.push(Uint8Array.from(atob(data.split(',')[1]), c => c.charCodeAt(0)));
  }
  function room(height) {
    if (y + height > 638) { finish(); start(); }
  }
  function paragraph(value, size = 11, bold = false) {
    if (!value) return;
    let line = '';
    function flush() {
      room(size + 6);
      text(line, 29, y, size, bold);
      y += size + 6;
      line = '';
    }
    for (const word of value.trim().split(/\s+/)) {
      ctx.font = (bold ? 'bold ' : '') + size + 'px Arial, sans-serif';
      if (ctx.measureText(line + ' ' + word).width > 440 && line) flush();
      line += (line ? ' ' : '') + word;
    }
    flush();
  }
  start();
  text('PREPARED FOR', 29, y, 10, true, muted);
  text('REQUESTED ' + q.method.toUpperCase(), 471, y, 10, true, muted, 'right', 165);
  text(q.customer, 29, y + 21, 15, true, ink, 'left', 278);
  text(q.date || 'To confirm', 471, y + 21, 13, true, ink, 'right', 150);
  y += 39;
  paragraph(q.company);
  if (q.items) {
    y += 7;
    for (const [index,row] of q.items.entries()) {
      const header = index===0 || y+57>638;
      room(57);
      if (header) {
        box(29,y-12,442,24,light);
        for (const [label,x] of [[q.serviceOnly?'SERVICE':'GARMENT',38],['QTY',267],['UNIT PRICE',358],['AMOUNT',463]])
          text(label,x,y+4,9,true,muted,x===38?'left':'right');
        y+=33;
      }
      text(row.name,38,y,12,true,ink,'left',174);
      text(row.quantity,267,y,11,true,ink,'right',48);
      text(row.unit,358,y,11,false,ink,'right',86);
      text(row.amount,463,y,11,true,ink,'right',100);
      text(row.detail,38,y+17,10,false,muted,'left',424);
      box(29,y+26,442,1,light);
      y+=44;
    }
    room(45);
    if(!q.standalone)paragraph('Service details',11,true);
    q.placements.slice(q.items.length).forEach(v=>paragraph(v));
    y+=6;
  } else {
  y += 9;
  box(29, y - 12, 442, 24, light);
  for (const [label, value, x, width] of [
    ['ITEM', q.product, 38, 180], ['QTY', q.qty, 263, 42],
    ['UNIT PRICE', q.unit, 359, 91], ['AMOUNT', q.subtotal, 463, 100]
  ]) {
    const align = label === 'ITEM' ? 'left' : 'right';
    text(label, x, y + 4, 9, true, muted, align);
    text(value, x, y + 33, 12, true, ink, align, width);
  }
  y += 54;
  paragraph(q.fabric);
  q.placements.forEach(p => paragraph(p));
  }
  if(q.extras?.length){
    room(48);paragraph('Additional charges',11,true);
    for(const x of q.extras)paragraph(x.label+'   '+x.amount,11);
  }
  if (q.setup) paragraph('One-time setup fee   ' + q.setup, 11, true);
  if (q.sizes.length) {
    y += 10;
    room(75);
    text('SIZE BREAKDOWN', 29, y, 10, true, muted);
    text(q.qty + ' pieces', 471, y, 10, true, ink, 'right');
    y += 12;
    for (let i = 0; i < q.sizes.length; i += 7) {
      room(54);
      const row = q.sizes.slice(i, i + 7), width = 448 / row.length;
      row.forEach((entry, j) => {
        const [size, count] = entry.split(/\s*×\s*/);
        const x = 29 + j * width;
        box(x, y, width - 6, 44, light);
        text(size, x + width/2 - 3, y + 16, 10, false, muted, 'center', width - 10);
        text(count || '', x + width/2 - 3, y + 35, 14, true, ink, 'center', width - 10);
      });
      y += 54;
    }
  }
  room(124);
  box(29, y, 442, 49, ink);
  text('Quotation total', 43, y + 31, 15, true, 'white');
  text(q.total, 457, y + 32, 21, true, lime, 'right', 254);
  text('70% deposit', 43, y + 73);
  text(q.deposit, 457, y + 73, 12, true, ink, 'right');
  text('Balance at ' + (q.method === 'Pickup' ? 'pickup' : 'release'), 43, y + 97);
  text(q.balance, 457, y + 97, 12, true, ink, 'right');
  y += 123;
  if (q.method === 'Delivery') paragraph('Delivery fee excluded.', 11, true);
  if (q.pending) paragraph('Artwork pending. Please send your artwork for review.', 11, true);
  paragraph(q.standalone?'Please confirm the design brief and due date.':'Please confirm the sizes and design details. Requested date subject to confirmation.');
  finish();
  const link = document.createElement('a');
  link.download = 'TRRY-Quotation-' + q.id.replace(/[^a-z0-9_-]/gi, '-') + '.pdf';
  link.href = URL.createObjectURL(imagePdf(pages));
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

// One JPEG per page preserves browser-rendered Unicode including the peso sign.
function imagePdf(pages) {
  const parts = [], offsets = [0], encoder = new TextEncoder();
  let length = 0;
  function add(data) {
    const bytes = typeof data === 'string' ? encoder.encode(data) : data;
    parts.push(bytes);
    length += bytes.length;
  }
  function object(body, stream) {
    offsets.push(length);
    add((offsets.length - 1) + ' 0 obj\n<< ' + body);
    if (stream) {
      add(' /Length ' + stream.length + ' >>\nstream\n');
      add(stream);
      add('\nendstream');
    } else add(' >>');
    add('\nendobj\n');
  }
  add('%PDF-1.4\n%âãÏÓ\n');
  object('/Type /Catalog /Pages 2 0 R');
  object('/Type /Pages /Count ' + pages.length + ' /Kids [' + pages.map((_, i) => (3+i*3)+' 0 R').join(' ') + ']');
  pages.forEach((jpeg, i) => {
    const id = 3 + i*3;
    object(`/Type /Page /Parent 2 0 R /MediaBox [0 0 500 690] /Resources << /XObject << /Im ${id+1} 0 R >> >> /Contents ${id+2} 0 R`);
    object('/Type /XObject /Subtype /Image /Width 1500 /Height 2070 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode', jpeg);
    object('', encoder.encode('q 500 0 0 690 0 0 cm /Im Do Q'));
  });
  const xref = length;
  add('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n');
  for (const offset of offsets.slice(1)) add(String(offset).padStart(10, '0') + ' 00000 n \n');
  add(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, {type:'application/pdf'});
}
