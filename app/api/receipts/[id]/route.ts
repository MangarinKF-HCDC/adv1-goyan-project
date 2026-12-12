import { getUser } from "../../../data/auth";
import { cloudState } from "../../../data/cloud-runtime";
import { receiptPdf, type ReceiptDetails } from "../../../data/receipt-pdf";
import { stagingSupabase } from "../../../data/supabase-client";

const dateTime = new Intl.DateTimeFormat("en-PH", {
  timeZone: "Asia/Manila", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
});
const receiptTime = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not recorded" : dateTime.format(date);
};
const missing = () => new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });

export async function GET(_request: Request, { params }: RouteContext<"/api/receipts/[id]">) {
  const [{ id }, user] = await Promise.all([params, getUser()]);
  if (!user || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) return missing();
  const client = await stagingSupabase();
  const rpc = await client.rpc("release_receipt", { p_booking_id: id });
  // Compatibility while the owner rolls out the receipt RPC; the original access checks still apply.
  if (rpc.error?.code === "PGRST202" || rpc.error?.code === "42883") {
    const state = await cloudState();
    const booking = state.bookings.find((row) => row.id === id && row.payment === "paid");
    const listing = state.listings.find((item) => item.entry.id === booking?.listingId);
    if (!booking?.paymentRecordedAt || (booking.ownerId !== user.id && listing?.businessId !== user.id)) return missing();

    const business = listing?.businessId ? state.profiles[listing.businessId] : undefined;
    const merchant = business?.settings ?? {};
    return receiptPdf({
      id, businessName: business?.name || booking.listingName || "GoYan business",
      address: String(merchant.address || ""), city: String(merchant.city || listing?.entry.city || ""),
      businessEmail: String(merchant.businessEmail || ""), businessPhone: String(merchant.phone || ""),
      customerName: state.bookingContacts[id]?.name || (booking.ownerId === user.id ? user.name : state.profiles[booking.ownerId]?.name) || "Customer",
      listing: booking.listingName || listing?.entry.name || "Booking", service: booking.serviceName || "Reserved service",
      appointment: receiptTime(booking.date + "T" + booking.time + ":00+08:00"), paidAt: receiptTime(booking.paymentRecordedAt),
      guests: booking.guests, method: "Pay at venue", subtotal: booking.base, fee: booking.fee, total: booking.base + booking.fee,
    });
  }
  if (rpc.error) return new Response(null, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  if (!rpc.data) return missing();

  const data = rpc.data as ReceiptDetails;
  return receiptPdf({ ...data, appointment: receiptTime(data.appointment), paidAt: receiptTime(data.paidAt) });
}
