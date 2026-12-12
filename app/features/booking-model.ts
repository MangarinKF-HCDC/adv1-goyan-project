import type { Listing } from "../data/listing-types";
import type { Availability } from "../data/types";

export const fee = 2500;
export const zone = "Asia/Manila";
export const bookingTermsVersion = "2026-12-12";

export type Selection = { listingId: string; serviceId: string; date: string; time: string; guests: number; preference?: string };
export type Contact = { name: string; mobile: string; email: string; note: string };
export type BookingStatus = "Booked" | "Confirmed" | "Completed" | "Cancelled" | "Expired";
export type BookingActivity = {
  id: string; at: string; type: "requested" | "confirmed" | "rescheduled" | "cancelled" | "completed" | "paid" | "expired" | "completion_undone";
  undoUntil?: string;
  actor: "personal" | "business" | "system";
};
export type Booking = Selection & {
  id: string; requestId: string; ownerId: string; status: BookingStatus; method: "Pay at venue" | "GCash";
  payment: "due" | "paid"; serviceName?: string; base: number; fee: number; duration: number; changed?: boolean; reason?: string;
  listingName?: string; requestedAt?: string; statusUpdatedAt?: string; paymentRecordedAt?: string; paymentRecordedBy?: string;
  customerRemoved?: boolean; activity?: BookingActivity[]; revision?: number;
  policySnapshot?: { termsVersion: string; acceptedAt: string; cancellation: string; instructions: string; cancellationHours?: number };
};
export type Block = { id: string; businessId: string; from: string; through: string; reason: string; note: string };

export function parseBookingDraftId(value: string) {
  return /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value) ? value.toLowerCase() : "";
}

export function bookingHref(selection: Selection, draftId = "") {
  const params = new URLSearchParams({
    service: selection.serviceId, date: selection.date, time: selection.time, guests: String(selection.guests),
    ...(selection.preference && { preference: selection.preference }),
    ...(draftId && { draft: draftId }),
  });
  return "/booking/" + encodeURIComponent(selection.listingId) + "?" + params;
}

export function todayInManila(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: zone, dateStyle: "short" }).format(now);
}

export function slotInstant(date: string, time: string) {
  return new Date(date + "T" + time + ":00+08:00");
}

export function bookingStatusAt(booking: Pick<Booking, "date" | "time" | "status">, now: number): BookingStatus {
  return booking.status === "Booked" && slotInstant(booking.date, booking.time).getTime() <= now ? "Expired" : booking.status;
}

export function isInactiveBooking(status: BookingStatus) { return status === "Cancelled" || status === "Expired"; }

export function cancellationDeadline(booking: Pick<Booking, "date" | "time" | "policySnapshot">) {
  return slotInstant(booking.date, booking.time).getTime() - (booking.policySnapshot?.cancellationHours ?? 0) * 3600000;
}

export function bookingPaymentDate(booking: Pick<Booking, "date" | "paymentRecordedAt">) {
  return booking.paymentRecordedAt ? todayInManila(new Date(booking.paymentRecordedAt)) : booking.date;
}

export function slotLabel(time: string) {
  return new Intl.DateTimeFormat("en-PH", { hour: "numeric", minute: "2-digit", timeZone: zone }).format(slotInstant("2026-01-01", time));
}

export function dateLabel(date: string) {
  return new Intl.DateTimeFormat("en-PH", { dateStyle: "long", timeZone: "UTC" }).format(new Date(date + "T00:00:00Z"));
}

export function isDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function isTime(value: string) {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function dateOpen(listing: Listing, date: string) {
  return isDate(date) && date >= todayInManila() &&
    !listing.closedDays.includes(new Date(date + "T00:00:00Z").getUTCDay());
}

export function slotOverlapsDates(date: string, time: string, duration: number, from: string, through: string) {
  const start = slotInstant(date, time).getTime();
  const end = start + Math.max(1, duration) * 60000;
  return start < slotInstant(through, "00:00").getTime() + 86400000 &&
    end > slotInstant(from, "00:00").getTime();
}

export function available(listing: Listing, date: string, time: string, bookings: Availability[] = [], blocks: Block[] = [], ignore?: string, duration = 0) {
  const start = slotInstant(date, time).getTime();
  const now = Date.now();
  return dateOpen(listing, date) && Number.isFinite(start) && start > now &&
    (listing.weeklyTimes ? listing.weeklyTimes[String(new Date(date + "T00:00:00Z").getUTCDay())] ?? [] : listing.times).includes(time) &&
    !blocks.some((block) => (block.businessId === listing.id || block.businessId === listing.businessId) &&
      slotOverlapsDates(date, time, duration, block.from, block.through)) &&
    !bookings.some((booking) => {
      if (booking.listingId !== listing.id || booking.id === ignore || isInactiveBooking(bookingStatusAt(booking, now))) return false;
      const existingStart = slotInstant(booking.date, booking.time).getTime();
      return (start < existingStart + booking.duration * 60000 && existingStart < start + duration * 60000) || existingStart === start;
    });
}

export function resolveSelection(selection: Selection, customListings: Listing[] = []) {
  const listing = customListings.find((entry) => entry.id === selection.listingId);
  const service = listing?.services.find((option) => option.id === selection.serviceId);
  return listing && service && Number.isInteger(selection.guests) && selection.guests > 0 &&
    selection.guests <= listing.capacity && isDate(selection.date) && isTime(selection.time)
    ? { listing, service, base: Math.round(service.price * 100) * selection.guests, fee } : null;
}

const pesos = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 2, minimumFractionDigits: 0 });
export function amount(centavos: number) {
  return pesos.format(centavos / 100);
}

export function calendarHref(booking: Booking, name: string, city: string) {
  const start = slotInstant(booking.date, booking.time);
  const icsDate = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const safe = (input: string) => input.replaceAll("\\", "\\\\").replace(/[\r\n]/g, " ").replace(/[;,]/g, "\\$&");
  const content = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//GoYan//Bookings//EN", "BEGIN:VEVENT", "UID:" + booking.id + "@goyan.example",
    "DTSTAMP:" + icsDate(new Date()), "DTSTART:" + icsDate(start),
    "DTEND:" + icsDate(new Date(start.getTime() + booking.duration * 60000)),
    "SUMMARY:" + safe(name), "LOCATION:" + safe(city), "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
  return "data:text/calendar;charset=utf-8," + encodeURIComponent(content);
}

