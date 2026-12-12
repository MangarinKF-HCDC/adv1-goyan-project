import type { State } from "../data/types";
import { bookingPaymentDate, dateLabel, slotLabel, todayInManila, type Booking, type BookingActivity } from "./booking-model";
import { bookingListing, changeDemo, workspaceBookings } from "./store";

export type Notification = { id: string; kind: "bookings" | "messages" | "businesses" | "payments"; title: string; body: string; href: string; icon: string; when: string };

const activityTitles: Record<BookingActivity["type"], string> = {
  requested: "Booking requested", confirmed: "Booking confirmed", rescheduled: "Booking rescheduled",
  cancelled: "Booking cancelled", completed: "Booking completed", paid: "Payment receipt", expired: "Booking expired", completion_undone: "Booking completion undone",
};

function bookingNotifications(data: State, bookings: Booking[], role: "personal" | "business") {
  return bookings.flatMap((booking) => {
    const body = booking.listingName ?? bookingListing(data, booking.listingId)?.name ?? booking.serviceName ?? "Reservation";
    const href = role === "business"
      ? "/business/calendar?" + new URLSearchParams({ date: booking.date, open: booking.id })
      : "/account/bookings?open=" + encodeURIComponent(booking.id);
    const legacy: BookingActivity["type"] = booking.status === "Booked" ? "requested" :
      booking.changed && booking.status === "Confirmed" ? "rescheduled" : booking.status === "Confirmed" ? "confirmed" :
      booking.status === "Cancelled" ? "cancelled" : booking.status === "Expired" ? "expired" : "completed";
    const when = dateLabel(booking.date) + " · " + slotLabel(booking.time);
    const items = (booking.activity ?? [{
      type: legacy, id: booking.id + "-" + (booking.changed ? booking.date + booking.time : booking.status),
      at: booking.date, actor: legacy === "requested" || legacy === "cancelled" ? "personal" : "business",
    }] satisfies BookingActivity[]).filter((activity) => role === "business"
      ? activity.actor !== "business"
      : activity.type === "paid" || data.settings["BookingsIn app"] !== false);
    const notifications = items.map((activity) => ({
      id: activity.id, at: activity.at, kind: activity.type === "paid" ? "payments" as const : "bookings" as const,
      title: role === "business" && activity.type === "requested" ? "Booking request" : activityTitles[activity.type],
      body, href: activity.type === "paid" ? "/account/history?receipt=" + encodeURIComponent(booking.id) : href,
      icon: activity.type === "paid" ? "receipt" : "calendar",
      when: activity.type === "paid" ? dateLabel(bookingPaymentDate(booking)) : when,
    }));
    if (role === "personal" && booking.payment === "paid" && !items.some((item) => item.type === "paid")) {
      notifications.push({ id: booking.id + "-receipt", at: booking.paymentRecordedAt ?? booking.date, kind: "payments",
        title: "Payment receipt", body, href: "/account/history?receipt=" + encodeURIComponent(booking.id),
        icon: "receipt", when: dateLabel(bookingPaymentDate(booking)) });
    }
    return notifications;
  });
}

export function notificationsFor(data: State): Notification[] {
  const user = data.user;
  if (!user) return [];
  const business = user.role === "business";
  const bookings = business ? workspaceBookings(data) : data.bookings.filter((booking) => booking.ownerId === user.id);
  const today = todayInManila();
  const feed: (Notification & { at: string })[] = [
    ...bookingNotifications(data, bookings, user.role),
    ...(!business ? data.reviewReplies.map((item): Notification & { at: string } => ({
      id: "review-reply-" + item.id, at: item.at, kind: "bookings", title: "A business replied to your review",
      body: item.businessName, href: "/account/notifications?open=" + encodeURIComponent("review-reply-" + item.id),
      icon: "chat", when: new Date(item.at).toLocaleDateString("en-PH", { timeZone: "Asia/Manila" }),
    })) : []),
    ...data.messages.filter((item) => item.sender !== user.role && (business || data.settings["MessagesIn app"] !== false)).map((message): Notification & { at: string } => ({
      id: message.id, at: message.at, kind: "messages", title: message.sender === "support" ? "GoYan Support replied" : business ? "New customer message" : "New message",
      body: message.text, href: (business ? "/business/messages" : "/account/messages") + "?thread=" + encodeURIComponent(message.thread), icon: "chat",
      when: new Date(message.at).toLocaleDateString("en-PH", { timeZone: "Asia/Manila" }),
    })),
    ...data.announcements.filter((item) => !business && item.businessId && data.following.includes(item.businessId) &&
      data.settings["AnnouncementsIn app"] !== false && (item.status === "Published" || item.status === "Scheduled" && item.date <= today))
      .map((item): Notification & { at: string } => ({
        id: item.id, at: item.date, kind: "businesses", title: item.title, body: data.profiles[item.businessId!]?.name ?? "Business announcement",
        href: "/businesses/" + encodeURIComponent(item.businessId!) + "?tab=announcements", icon: "bell",
        when: item.date ? dateLabel(item.date) : "",
      })),
  ];
  return feed.sort((first, second) => second.at.localeCompare(first.at)).slice(0, 100);
}

export function isUnread(item: Notification, read: readonly string[]) { return !read.includes(item.id); }
export function markNotificationsRead(ids: readonly string[]) {
  return changeDemo((data) => ({ ...data, read: [...new Set([...data.read, ...ids])].slice(-2000) }));
}
