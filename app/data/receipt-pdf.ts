import { bookingBarcode } from "./receipt-barcode";
import { receiptLogo } from "./receipt-logo";

export type ReceiptDetails = {
  id: string; businessName: string; address: string; city: string; businessEmail: string; businessPhone: string;
  customerName: string; listing: string; service: string; appointment: string; paidAt: string;
  guests: number; method: string; subtotal: number; fee: number; total: number;
};

const pageWidth = 432; // 6 in at 72 PDF points/in
const pageHeight = 162; // 2.25 in
const stub = 318;
const ink = "0.063 0.157 0.29", muted = "0.19 0.29 0.42", blue = "0.078 0.333 0.729";
const navy = "0.055 0.16 0.32", pale = "0.918 0.953 0.988", edge = "0.75 0.83 0.92";
const white = "1 1 1", softWhite = "0.82 0.89 0.97", green = "0.067 0.345 0.247";
const clean = (value: string) => String(value ?? "").normalize("NFC").replace(/[\s\u0000-\u001f]+/g, " ").trim();
const formatAmount = (value: number) => (value / 100).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const withPht = (value: string) => !value || value === "Not recorded" ? "Not recorded" : /\bPHT\b/i.test(value) ? value : value + " PHT";

function pdfString(value: string) {
  const punctuation: Record<string, number> = { "\u2018": 145, "\u2019": 146, "\u201c": 147, "\u201d": 148, "\u2013": 150, "\u2014": 151, "\u2026": 133 };
  return Array.from(value, (ch) => {
    const code = punctuation[ch] ?? ch.codePointAt(0) ?? 0;
    if (code >= 32 && code <= 126) return ch.replace(/[\\()]/g, "\\$&");
    if (code >= 128 && code <= 255) return "\\" + code.toString(8).padStart(3, "0");
    return ch.normalize("NFKD").replace(/[^ -~]/g, "").replace(/[\\()]/g, "\\$&") || "?";
  }).join("");
}

// Helvetica's digit advance is 556/1000 em; the other advances below are conservative.
const width = (str: string, size: number) => Array.from(str).reduce((sum, ch) => sum +
  (/[0-9]/.test(ch) ? .556 : "ilI.,:;!'| ".includes(ch) ? .31 : "MW@%mw".includes(ch) ? 1 : /[A-Z]/.test(ch) ? .74 : .64), 0) * size;

const helvetica = [
  278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,
  556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,
  667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,
  278,278,278,469,556,333,
  556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,
  334,260,334,584,
];
const regularWidth = (str: string, size: number) => Array.from(str).reduce((sum, ch) =>
  sum + (helvetica[ch.charCodeAt(0) - 32] ?? 640), 0) * size / 1000;
export function receiptPdf(d: ReceiptDetails) {
  const ops: string[] = [];
  const pdfCoord = (value: number) => Math.round(value * 1000) / 1000;
  const y = (top: number) => pdfCoord(pageHeight - top);
  const text = (value: string, x: number, top: number, size: number, color = ink, bold = false) =>
    ops.push("BT " + color + " rg /" + (bold ? "F2" : "F1") + " " + size + " Tf " + x + " " + y(top) + " Td (" + pdfString(clean(value)) + ") Tj ET");
  const fit = (value: string, x: number, top: number, preferred: number, limit: number,
    color = ink, bold = false, rightAlign = false, min = 5.2) => {
    const valueClean = clean(value);
    const size = Math.max(min, Math.floor(100 * Math.min(preferred, limit / Math.max(width(valueClean, 1), .001))) / 100);
    const trimmed = Array.from(valueClean);
    const isTruncated = width(valueClean, size) > limit;
    if (isTruncated) {
      while (trimmed.length && width(trimmed.join("") + "...", size) > limit) trimmed.pop();
    }
    const visible = trimmed.join("") + (isTruncated ? "..." : "");
    text(visible, rightAlign ? x - (bold ? width(visible, size) : regularWidth(visible, size)) : x, top, size, color, bold);
  };
  const rect = (x: number, top: number, w: number, h: number, color: string) =>
    ops.push(color + " rg " + [x, y(top + h), w, h].join(" ") + " re f");
  const rule = (x1: number, top1: number, x2: number, top2: number, color = edge, lineWidth = .45, dashed = false) =>
    ops.push("q " + color + " RG " + lineWidth + " w " + (dashed ? "[1.4 2.2] 0 d " : "") +
      [x1, y(top1), "m", x2, y(top2), "l S Q"].join(" "));
  const rounded = (x: number, top: number, w: number, h: number, r: number) => {
    const b = top + h, z = x + w, k = r * .55228475;
    const pt = (a: number, t: number) => pdfCoord(a) + " " + y(t);
    return [
      pt(x + r, top) + " m", pt(z - r, top) + " l",
      [pt(z-r+k,top), pt(z,top+r-k), pt(z,top+r), "c"].join(" "),
      pt(z, b-r) + " l", [pt(z,b-r+k),pt(z-r+k,b),pt(z-r,b),"c"].join(" "),
      pt(x+r, b) + " l", [pt(x+r-k,b),pt(x,b-r+k),pt(x,b-r),"c"].join(" "),
      pt(x,top+r) + " l", [pt(x,top+r-k),pt(x+r-k,top),pt(x+r,top),"c h"].join(" "),
    ].join(" ");
  };
  const label = (value: string, x: number, top: number, color = blue) => text(value, x, top, 5.5, color, true);
  const price = (value: number, x: number, top: number, max: number, wanted: number, alignRight: boolean) => {
    const str = formatAmount(value);
    const advance = width(str, 1) + .77;
    const size = Math.min(wanted, max / advance);
    const start = alignRight ? x - advance * size : x;
    // Draw the peso sign on Helvetica's P using two vector bars.
    ops.push("/Span << /ActualText <FEFF20B1> >> BDC");
    text("P", start, top, size, white, true);
    rule(start - .025*size, top-.50*size, start+.64*size, top-.50*size, white, .054*size);
    rule(start - .025*size, top-.37*size, start+.64*size, top-.37*size, white, .054*size);
    ops.push("EMC");
    text(str, start + .77 * size, top, size, white, true);
  };

  const frame = rounded(.45, .45, pageWidth-.9, pageHeight-.9, 8);
  ops.push("q " + frame + " W n");
  rect(0, 0, pageWidth, pageHeight, "0.986 0.993 1");
  rect(0, 0, stub, 3, blue);
  rect(0, 151, stub, 11, pale);
  rect(stub, 0, pageWidth - stub, pageHeight, navy);
  // Subtle concentric ticket ornament, confined to the upper end of the stub.
  for (const r of [15, 23, 31, 39]) {
    ops.push("q 0.17 0.30 0.48 RG .42 w " + rounded(425-r, 11-r, 2*r, 2*r, r) + " S Q");
  }
  rule(stub, 6, stub, 156, edge, .55, true);

  rect(15.5, 12, 18, 18, white);
  ops.push("q 18 0 0 18 15.5 132 cm /Logo Do Q");
  text("GoYan!", 37, 24.5, 9, ink, true);
  rule(75, 13, 75, 31);
  label("PAY AT VENUE", 82, 18.5, muted);
  text("Booking receipt", 82, 29.5, 9.4, ink, true);
  rule(16, 37, 302, 37);

  fit(d.businessName || "GoYan business", 16, 52, 12, 166, ink, true, false, 7.5);
  const location = [d.address, clean(d.city) !== clean(d.address) ? d.city : ""].filter(Boolean).join(", ");
  fit(location || "Location not provided", 16, 65, 6.7, 160, muted);
  fit(d.businessEmail || "Email not provided", 302, 49, 6.3, 115, muted, false, true);
  fit(d.businessPhone || "Phone not provided", 302, 63, 6.3, 115, muted, false, true);
  rule(16, 72, 302, 72);
  rule(181, 82, 181, 124);

  label("BOOKING DETAILS", 16, 85);
  fit(d.service || "Reserved service", 16, 98, 8.6, 156, ink, true);
  const listing = clean(d.listing);
  const guestText = d.guests > 0 ? (d.guests === 1 ? "1 guest" : d.guests + " guests") : "";
  const detail = [listing && listing !== clean(d.service) ? listing : "", guestText].filter(Boolean).join(" | ");
  if (detail) fit(detail, 16, 108, 6.3, 156, muted);
  fit(withPht(d.appointment), 16, detail ? 122 : 114, 7, 156, muted);
  label("CUSTOMER", 192, 85);
  fit(d.customerName || "Customer", 192, 98, 8.5, 109, ink, true);
  label("BOOKING REFERENCE", 192, 111);
  fit(d.id, 192, 123, 7, 109, ink, true, false, 3.5);


  const barcode = bookingBarcode(d.id);
  if (barcode) {
    const boxWidth = 286;
    const moduleWidth = Math.min(.52, boxWidth / (barcode.modules + 20)); // 10 quiet modules per side
    const barStart = 16 + (boxWidth - barcode.modules * moduleWidth) / 2;
    ops.push(white + " rg " + edge + " RG .4 w " + rounded(16, 126, boxWidth, 23, 3) + " B");
    for (const bar of barcode.bars) {
      const left = pdfCoord(barStart + bar.offset * moduleWidth);
      const right = pdfCoord(barStart + (bar.offset + bar.width) * moduleWidth);
      rect(left, 129, pdfCoord(right - left), 17.5, "0.025 0.045 0.075");
    }
  }
  const year = /\b20\d{2}\b/.exec(d.paidAt)?.[0] || String(new Date().getUTCFullYear());
  text("\u00a9 " + year + " GoYan! All rights reserved.", 16, 158.5, 5.5, muted);
  fit("Payment recorded by the business", 302, 158.5, 5.5, 128, muted, true, true);

  ops.push("0.78 0.95 0.87 rg " + rounded(330, 13, 34, 13, 6.5) + " f");
  rule(335, 19, 337, 21, green, .9);
  rule(337, 21, 341, 16.8, green, .9);
  text("PAID", 343.7, 22, 6.3, green, true);
  label("PAYMENT SUMMARY", 330, 42, softWhite);
  text("Service", 330, 55, 6.5, softWhite);
  price(d.subtotal, 418, 55, 59, 7.1, true);
  text("Booking fee", 330, 68, 6.5, softWhite);
  price(d.fee, 418, 68, 50, 7.1, true);
  rule(330, 76, 418, 76, "0.30 0.43 0.61");
  label("TOTAL PAID", 330, 87, softWhite);
  price(d.total, 330, 104, 88, 16.5, false);
  rule(330, 114, 418, 114, "0.30 0.43 0.61");
  label("PAYMENT METHOD", 330, 126, softWhite);
  fit(d.method || "Pay at venue", 330, 137, 8.1, 88, white, true);
  fit(withPht(d.paidAt), 330, 150, 5.8, 88, softWhite);
  ops.push("Q");
  ops.push(edge + " RG .5 w " + frame + " S");
  for (const t of [0, pageHeight]) {
    ops.push(white + " rg " + edge + " RG .5 w " + rounded(stub-5.3, t-5.3, 10.6, 10.6, 5.3) + " B");
  }

  const stream = ops.join("\n") + "\n";
  const jpg = Buffer.from(receiptLogo, "base64").toString("hex").toUpperCase() + ">";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + pageWidth + " " + pageHeight +
      "] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> /XObject << /Logo 7 0 R >> >> /Contents 6 0 R >>",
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
