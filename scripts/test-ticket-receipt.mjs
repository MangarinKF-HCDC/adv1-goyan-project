// Local fixtures only; never connects to Supabase.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

function moduleAt(file, imports = {}) {
  const compiled = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, { exports, require: (key) => {
    assert.ok(key in imports, "Unmocked import: " + key);
    return imports[key];
  }, Buffer, Request, Response, Intl });
  return exports;
}

const logo = moduleAt("app/data/receipt-logo.ts");
const barcode = moduleAt("app/data/receipt-barcode.ts");
const renderer = moduleAt("app/data/receipt-pdf.ts", { "./receipt-logo": logo, "./receipt-barcode": barcode });
assert.equal(barcode.bookingBarcode("GY-123456").modules, 112);
assert.equal(barcode.bookingBarcode("https://example.com"), null);
assert.equal(barcode.bookingBarcode(""), null);
const fixture = {
  id: "GY-00000000-0000-4000-8000-000000000142", businessName: "Harborline Studio",
  address: "Sample Avenue", city: "Davao City", businessEmail: "hello@harborline.example",
  businessPhone: "+63 900 000 0000", customerName: "Alex Reyes", listing: "Harborline Studio",
  service: "Classic haircut", appointment: "2026-12-13T06:00:00Z", paidAt: "2026-12-13T06:06:00Z",
  guests: 1, method: "Pay at venue", subtotal: 50000, fee: 2500, total: 52500,
};
let user = null;
const owners = new Set(["customer", "business"]);
const route = moduleAt("app/api/receipts/[id]/route.ts", {
  "../../../data/auth": { getUser: async () => user },
  "../../../data/cloud-runtime": { cloudState: async () => { throw new Error("Unexpected compatibility path"); } },
  "../../../data/receipt-pdf": renderer,
  "../../../data/supabase-client": { stagingSupabase: async () => ({
    rpc: async (name, args) => {
      assert.equal(name, "release_receipt");
      return { data: owners.has(user.id) && args.p_booking_id === fixture.id ? fixture : null };
    },
  }) },
});
const request = new Request("http://localhost/api/receipts/" + fixture.id);
const get = (id = fixture.id) => route.GET(request, { params: Promise.resolve({ id }) });
assert.equal((await get()).status, 404);
user = { id: "unrelated" };
assert.equal((await get()).status, 404);
user = { id: "customer" };
assert.equal((await get("unpaid")).status, 404);
const customerResponse = await get();
assert.equal(customerResponse.status, 200);
assert.equal(customerResponse.headers.get("content-type"), "application/pdf");
assert.equal(customerResponse.headers.get("cache-control"), "private, no-store");
assert.equal(customerResponse.headers.get("content-disposition"), 'attachment; filename="' + fixture.id + '.pdf"');
const pdf = await customerResponse.text();
user = { id: "business" };
assert.equal(await (await get()).text(), pdf);
assert.match(pdf, /\/MediaBox \[0 0 432 162\]/);
assert.match(pdf, /\/Count 1/);
assert.equal(pdf.split("0.025 0.045 0.075 rg ").length - 1, barcode.bookingBarcode(fixture.id).bars.length);
for (const text of ["GoYan!", fixture.id, fixture.businessName, fixture.businessEmail, fixture.businessPhone,
  fixture.customerName, fixture.service, "500.00", "25.00", "525.00", "PAID", "Pay at venue", "PHT"]) assert.ok(pdf.includes(text), text);
const optionalOutput = process.argv[2];
if (optionalOutput) {
  fs.writeFileSync(optionalOutput, pdf);
  const long = await renderer.receiptPdf({
    ...fixture, id: "GY-abcdefab-cdef-4abc-abcd-abcdefabcdef", businessName: "Harborline Studio and Wellness Center with an Extremely Long Business Name",
    businessEmail: "extraordinarily-long-business-contact-address@harborline.example", city: "Davao City",
    businessPhone: "", customerName: "Alex Reyes (Sample) with a Very Long Name",
    service: "Classic haircut with an Extremely Long Service Name and Additional Extras",
    appointment: "Dec 13, 2026, 2:00 PM", paidAt: "Dec 13, 2026, 2:06 PM",
    subtotal: 12345678900, fee: 2500, total: 12345681400,
  }).text();
  fs.writeFileSync(path.join(path.dirname(optionalOutput), "receipt-long.pdf"), long);
}
console.log("PASS: one exact 6 x 2.25 in page, expected receipt data, private downloads, and matching PDFs for both permitted roles in local fixtures.");
