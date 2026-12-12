import { receiptLogo } from "./receipt-logo";

export type ReceiptDetails = {
  id: string; businessName: string; address: string; city: string; businessEmail: string; businessPhone: string;
  customerName: string; listing: string; service: string; appointment: string; paidAt: string;
  guests: number; method: string; subtotal: number; fee: number; total: number;
};

function pdfString(value: string) {
  const punctuation: Record<string, number> = { "‘": 145, "’": 146, "“": 147, "”": 148, "–": 150, "—": 151, "…": 133 };
  return Array.from(value, (ch) => {
    const code = punctuation[ch] ?? ch.codePointAt(0) ?? 0;
    if (code >= 32 && code <= 126) return ch.replace(/[\\()]/g, "\\$&");
    if (code >= 128 && code <= 255) return "\\" + code.toString(8).padStart(3, "0");
    return ch.normalize("NFKD").replace(/[^ -~]/g, "").replace(/[\\()]/g, "\\$&") || "?";
  }).join("");
}

const a4 = [595, 842] as const;
const ink = "0.07 0.15 0.28", muted = "0.28 0.38 0.53", blue = "0.09 0.28 0.66";
const pale = "0.93 0.96 1", line = "0.83 0.88 0.95", white = "1 1 1";
const money = (v: number) => "PHP " + (v / 100).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const clean = (v: string) => String(v ?? "").replace(/[\s\u0000-\u001f]+/g, " ").trim();
const width = (v: string, size: number) => Array.from(v).reduce((n, ch) => n +
  ("ilI.,:;!'| ".includes(ch) ? .3 : "MW@%mw".includes(ch) ? .89 : /[A-Z0-9]/.test(ch) ? .66 : .57), 0) * size;

function wrap(value: string, size: number, limit: number, maxLines: number) {
  const tokens = clean(value).split(" ");
  const chunks: string[] = [];
  for (const word of tokens) {
    let piece = "";
    for (const ch of word) {
      if (piece && width(piece + ch, size) > limit) { chunks.push(piece); piece = ""; }
      piece += ch;
    }
    if (piece) chunks.push(piece);
  }
  const lines: string[] = [];
  for (const token of chunks) {
    const prev = lines.at(-1);
    if (prev && width(prev + " " + token, size) <= limit) lines[lines.length - 1] = prev + " " + token;
    else lines.push(token);
  }
  if (lines.length > maxLines) {
    lines.length = maxLines;
    let last = lines[maxLines - 1];
    while (last && width(last + "...", size) > limit) last = last.slice(0, -1);
    lines[maxLines - 1] = last + "...";
  }
  return lines;
}

export function receiptPdf(d: ReceiptDetails) {
  const ops: string[] = [];
  const text = (v: string, x: number, y: number, size = 11, color = ink, bold = false) =>
    ops.push("BT " + color + " rg /" + (bold ? "F2" : "F1") + " " + size + " Tf " + x + " " + y + " Td (" + pdfString(clean(v)) + ") Tj ET");
  const rect = (x: number, y: number, w: number, h: number, color: string) =>
    ops.push(color + " rg " + [x, y, w, h].join(" ") + " re f");
  const rule = (y: number) => rect(48, y, 499, .8, line);
  const lines = (v: string, x: number, y: number, opt: { size?: number; color?: string; bold?: boolean; limit?: number; max?: number; } = {}) => {
    const size = opt.size ?? 11;
    wrap(v || "Not provided", size, opt.limit ?? 499, opt.max ?? 2).forEach((str, i) =>
      text(str, x, y - i * (size + 3), size, opt.color, opt.bold));
  };
  const label = (v: string, x: number, y: number) => text(v, x, y, 9, muted, true);
  const row = (k: string, v: string, y: number) => {
    text(k, 64, y, 11, muted);
    text(v, 531 - width(v, 12), y, 12, ink, true);
  };

  rect(0, 0, a4[0], a4[1], white);
  rect(0, 727, 595, 115, blue);
  rect(48, 754, 56, 56, white);
  ops.push("q 52 0 0 52 50 756 cm /Logo Do Q");
  text("GoYan!", 120, 790, 18, white, true);
  text("PAYMENT RECEIPT", 120, 762, 22, white, true);
  rect(468, 768, 79, 24, "0.84 0.97 0.91");
  text("PAID", 492, 776, 10, "0.06 0.37 0.23", true);

  label("BUSINESS", 48, 695);
  lines(d.businessName, 48, 675, { size: 17, bold: true, limit: 280, max: 2 });
  label("LOCATION", 48, 629);
  lines([d.address, d.city !== d.address ? d.city : ""].filter(Boolean).join(", "), 48, 614, { limit: 270, max: 3 });
  label("BUSINESS EMAIL", 338, 695);
  lines(d.businessEmail, 338, 677, { limit: 209, max: 2, size: 10 });
  label("CONTACT NUMBER", 338, 639);
  lines(d.businessPhone, 338, 621, { limit: 209, max: 2, size: 10 });
  rule(572);

  label("BOOKING DETAILS", 48, 546);
  rect(48, 489, 499, 40, pale);
  label("BOOKING REFERENCE", 63, 513);
  lines(d.id, 63, 499, { size: 10, bold: true, max: 1, limit: 465 });
  label("CUSTOMER", 48, 465);
  lines(d.customerName, 48, 449, { bold: true, limit: 230 });
  label("APPOINTMENT (PHT)", 312, 465);
  lines(d.appointment, 312, 449, { limit: 235, max: 1 });
  label("LISTING", 48, 406);
  lines(d.listing, 48, 390, { limit: 230 });
  label("SERVICE", 312, 406);
  lines(d.service, 312, 390, { limit: 235 });
  label("PAYMENT RECORDED (PHT)", 48, 348);
  lines(d.paidAt, 48, 332, { limit: 235, max: 1 });
  label("PAYMENT METHOD", 312, 348);
  lines(d.method + (d.guests > 0 ? "  |  Guests: " + d.guests : ""), 312, 332, { limit: 235, max: 1 });
  rule(303);

  label("PAYMENT SUMMARY", 48, 278);
  rect(48, 190, 499, 73, pale);
  row("Service subtotal", money(d.subtotal), 237);
  row("GoYan service fee", money(d.fee), 211);
  rect(48, 138, 499, 45, blue);
  text("TOTAL PAID", 64, 154, 13, white, true);
  const paid = money(d.total);
  text(paid, 531 - width(paid, 18), 152, 18, white, true);

  rule(86);
  const year = /\b20\d{2}\b/.exec(d.paidAt)?.[0] || "2026";
  text("© " + year + " GoYan! All rights reserved.", 48, 65, 10, muted);
  text("GoYan!  /  Booking payment record", 48, 49, 9, muted);

  const stream = ops.join("\n") + "\n";
  const jpg = Buffer.from(receiptLogo, "base64").toString("hex").toUpperCase() + ">";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> /XObject << /Logo 7 0 R >> >> /Contents 6 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "endstream",
    "<< /Type /XObject /Subtype /Image /Width 192 /Height 192 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length " + jpg.length + " >>\nstream\n" + jpg + "\nendstream",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((body, i) => {
    const offset = pdf.length;
    pdf += (i + 1) + " 0 obj\n" + body + "\nendobj\n";
    return offset;
  });
  const xref = pdf.length;
  const count = objects.length + 1;
  pdf += "xref\n0 " + count + "\n0000000000 65535 f \n" + offsets.map((offset) => String(offset).padStart(10, "0") + " 00000 n \n").join("");
  pdf += "trailer\n<< /Size " + count + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
  return new Response(pdf, { headers: {
    "Content-Type": "application/pdf",
    "Content-Disposition": 'attachment; filename="' + d.id.replace(/[^A-Za-z0-9_-]/g, "_") + '.pdf"',
    "Cache-Control": "private, no-store",
  } });
}
