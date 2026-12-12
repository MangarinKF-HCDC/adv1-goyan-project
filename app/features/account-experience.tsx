"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ResultCard } from "../discovery/result-card";
import { amount, available, bookingStatusAt, calendarHref, cancellationDeadline, dateLabel, isInactiveBooking, slotInstant, slotLabel, todayInManila, zone, type Booking, type BookingStatus } from "./booking-model";
import { bookingListing, changeDemo, getDemoData, publicListings, togglePreference, useDemoData, useDemoReady } from "./store";
import { Notifications } from "./notification-center";
import { Empty, Heading, Icon, Modal, Panel, Tabs } from "./ui";
import { Inbox } from "./inbox";
import { CustomerHistory } from "./customer-history";
import { CustomerSettings } from "./customer-settings";

const titles: Record<string, string> = { bookings: "My bookings", saved: "Saved and following", messages: "Messages", notifications: "Notifications", transactions: "History", history: "History", settings: "Account settings" };
type Query = Record<string, string>;
const activityLabels: Record<NonNullable<Booking["activity"]>[number]["type"], string> = {
  requested: "Requested", confirmed: "Confirmed", rescheduled: "Rescheduled", cancelled: "Cancelled",
  completed: "Completed", paid: "Payment recorded", expired: "Expired", completion_undone: "Completion undone",
};
const activityTime = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: zone });

export function AccountExperience({ section, query, child }: { section: string; query: Query; child?: string }) {
  const ready = useDemoReady();
  if (!ready) return <p className="demo-loading" role="status">Loading your account…</p>;
  return <div className="account-figma" data-section={section}>
    <Heading title={titles[section] ?? "Account"} />
    {section === "bookings" && <Bookings query={query} />}
    {section === "saved" && <Saved tab={query.tab} />}
    {section === "messages" && <Inbox role="personal" thread={child || query.thread} bookingId={query.booking} />}
    {section === "notifications" && <Notifications query={query} />}
    {(section === "history" || section === "transactions") && <CustomerHistory />}
    {section === "settings" && <CustomerSettings section={child || query.section} />}
  </div>;
}

function Bookings({ query }: { query: Query }) {
  const data = useDemoData();
  const [now, setNow] = useState(Date.now);
  const [text, setText] = useState("");
  const [category, setCategory] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const ownBookings = data.bookings.filter((item) => item.ownerId === data.user?.id);
  const nextBookingChange = ownBookings.reduce((next, item) => {
    if (item.status !== "Booked" && item.status !== "Confirmed") return next;
    const start = slotInstant(item.date, item.time).getTime();
    const cutoff = cancellationDeadline(item);
    return Math.min(next, start > now ? start : Infinity, cutoff > now ? cutoff : Infinity);
  }, Infinity);
  useEffect(() => {
    if (!Number.isFinite(nextBookingChange)) return;
    const timeout = window.setTimeout(() => setNow(Date.now()), Math.min(nextBookingChange - now + 1, 5000));
    return () => window.clearTimeout(timeout);
  }, [nextBookingChange, now]);

  function bookingTab(item: Booking) {
    const status = bookingStatusAt(item, now);
    if (status === "Cancelled") return "cancelled";
    return status === "Completed" || status === "Expired" || slotInstant(item.date, item.time).getTime() <= now ? "past" : "upcoming";
  }
  const opened = ownBookings.find((item) => item.id === query.open);
  const tab = query.tab === "past" || query.tab === "cancelled" || query.tab === "upcoming" ? query.tab :
    opened ? bookingTab(opened) : "upcoming";
  const bookings = ownBookings.filter((item) => {
    const listing = bookingListing(data, item.listingId);
    if (!listing) return false;
    if (item.id === query.open) return true;
    const service = item.serviceName ?? listing.services.find(({ id }) => id === item.serviceId)?.name ?? "";
    return bookingTab(item) === tab && (!category || listing.category === category) && (!from || item.date >= from) &&
      (!to || item.date <= to) && `${item.listingName || listing.name} ${service} ${item.id}`.toLowerCase().includes(text.trim().toLowerCase());
  });
  const categories = Array.from(new Set(ownBookings.flatMap((item) => bookingListing(data, item.listingId)?.category ?? []))).sort();
  return <>
    <Tabs label="Booking status" current={tab} items={["upcoming", "past", "cancelled"].map((value) => ({
      value, label: value[0].toUpperCase() + value.slice(1), href: "/account/bookings?tab=" + value,
    }))} />
    <Panel className="demo-stack account-bookings-panel">
      <div className="demo-filter-row">
        <label className="demo-field">Category<select value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">All categories</option>
          {categories.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
        <label className="demo-field">From<input type="date" max={to} value={from} onChange={(event) => setFrom(event.target.value)} /></label>
        <label className="demo-field">Through<input type="date" min={from} value={to} onChange={(event) => setTo(event.target.value)} /></label>
        <label className="demo-field">Search bookings<input type="search" value={text} placeholder="Service, business or booking ID" onChange={(event) => setText(event.target.value)} /></label>
      </div>
      {!bookings.length ? <Panel className="account-booking-empty">
        <span className="inbox-avatar" aria-hidden="true"><Icon name="calendar" /></span>
        <Empty title={"No " + tab + " bookings"}>
          <p>{category || from || to || text ? "Try changing your booking filters." : "Reservations will appear here as their status changes."}</p>
          <Link href="/search" className="primary-button">Explore services</Link>
        </Empty>
      </Panel> :
        <div className="demo-stack">{bookings.map((booking) => <BookingCard key={booking.id} booking={booking}
          status={bookingStatusAt(booking, now)} upcoming={bookingTab(booking) === "upcoming"}
          canChange={now < cancellationDeadline(booking)} open={query.open === booking.id} />)}</div>}
    </Panel>
  </>;
}

function BookingCard({ booking, status, open, upcoming, canChange }: {
  booking: Booking; status: BookingStatus; open: boolean; upcoming: boolean; canChange: boolean;
}) {
  const data = useDemoData();
  const listing = bookingListing(data, booking.listingId);
  if (!listing) return null;
  const service = listing.services.find(({ id }) => id === booking.serviceId);
  const listingName = booking.listingName || listing.name;
  const name = booking.serviceName ?? service?.name ?? listingName;
  const actionable = upcoming && (status === "Booked" || status === "Confirmed");
  const statusLabel = status === "Booked" ? "Awaiting confirmation" : status === "Confirmed" && booking.changed ? "Rescheduled" : status;
  const steps = ["Booked", "Confirmed", "Completed"];
  const step = steps.indexOf(status);
  const receipt = "/account/history?receipt=" + encodeURIComponent(booking.id);
  const message = "/account/messages?" + new URLSearchParams({ thread: listing.id, booking: booking.id });
  const canRebook = (status === "Completed" || isInactiveBooking(status)) && publicListings(data).some(({ id }) => id === listing.id);
  const originalTotal = isInactiveBooking(status);
  return <article className="demo-row-card account-booking-card">
    <Image className="booking-thumb" src={listing.image} alt="" width={160} height={160} unoptimized />
    <div className="account-booking-copy"><h3>{name}</h3><p>{listingName}</p>
      <p>{dateLabel(booking.date)} · {slotLabel(booking.time)} PHT</p>
      <Modal label={booking.id} title="Booking details" className="text-button account-booking-reference" dialogClassName="account-booking-dialog" initiallyOpen={open}>
        {(close) => <div className="demo-stack">
          <p><span className="status-pill" data-status={status}>{statusLabel}</span></p>
          <dl className="demo-facts account-booking-facts"><div><dt>Service</dt><dd>{name}</dd></div><div><dt>Listing</dt><dd>{listingName}</dd></div>
            <div><dt>Date</dt><dd>{dateLabel(booking.date)}</dd></div><div><dt>Time</dt><dd>{slotLabel(booking.time)} PHT</dd></div>
            <div><dt>Reference</dt><dd>{booking.id}</dd></div>
            <div><dt>{booking.payment === "paid" ? "Amount paid" : originalTotal ? "Original total" : "Amount due at venue"}</dt><dd>{amount(booking.base + booking.fee)}</dd></div></dl>
          {status === "Expired" && <p>The business did not confirm before the scheduled start. Choose a new time to send another request.</p>}
          {status === "Cancelled" && booking.reason && <p>Cancellation reason · {booking.reason}</p>}
          {actionable && !canChange && <p>The cancellation and rescheduling deadline has passed. Message the business if you need help.</p>}
          {booking.policySnapshot?.cancellation && <p>{booking.policySnapshot.cancellation}</p>}
          {booking.activity?.length ? <section><h3>Timeline</h3><ol className="account-booking-activity" aria-label="Booking status history">
            {booking.activity.map((event) => <li key={event.id}>{activityLabels[event.type]} <time dateTime={event.at}>{activityTime.format(new Date(event.at))}</time></li>)}
          </ol></section> : step >= 0 && <section><h3>Timeline</h3><ol className="booking-steps account-booking-timeline" aria-label="Booking status history">
            {steps.map((status, index) => <li key={status} aria-current={index === step ? "step" : undefined} data-complete={index <= step}>{status}</li>)}</ol></section>}
          <div className="demo-actions"><Link href={message} className="secondary-button">Message business</Link>
            {booking.payment === "paid" && <Link href={receipt} className="primary-button">View receipt</Link>}
            {upcoming && status === "Confirmed" && <a href={calendarHref(booking, name, listing.city)} download={booking.id + ".ics"} className="secondary-button">Add to calendar</a>}
            <button className="text-button" type="button" onClick={close}>Close</button></div>
        </div>}
      </Modal>
    </div>
    <div className="demo-actions">
      <div className="account-booking-status">
        <span className="status-pill" data-status={status}>{statusLabel}</span><strong>{amount(booking.base + booking.fee)}</strong>
      </div>
      {actionable && canChange && status === "Confirmed" && <Reschedule key={`${booking.date}:${booking.time}`} booking={booking} />}
      {actionable && canChange && <CancelBooking booking={booking} />}
      {actionable && <Link href={message} className="secondary-button">Message</Link>}
      {status === "Completed" && <WriteReview booking={booking} name={listingName} />}
      {canRebook && <Link href={"/services/" + listing.id + "?service=" + encodeURIComponent(booking.serviceId)} className="secondary-button">Book again</Link>}
      {booking.payment === "paid" && <Link href={receipt} className="secondary-button">Receipt</Link>}
    </div>
  </article>;
}

function updateBooking(id: string, update: (booking: Booking) => Booking) {
  return changeDemo((state) => ({ ...state, bookings: state.bookings.map((item) => item.id === id ? update(item) : item) }));
}

function CancelBooking({ booking }: { booking: Booking }) {
  return <Modal label="Cancel" title="Cancel this booking?" className="danger-button" dialogClassName="account-booking-dialog">
    {(close) => <form className="demo-form" onSubmit={async (event) => {
      event.preventDefault();
      const reason = String(new FormData(event.currentTarget).get("reason"));
      if (await updateBooking(booking.id, (current) => ({ ...current, status: "Cancelled", reason }))) close();
    }}>
      <p>Choose a reason to cancel reservation {booking.id}.</p>
      <fieldset className="account-dialog-reasons"><legend className="sr-only">Cancellation reason</legend>
        {["My plans changed", "I booked a different time", "Other reason"].map((option) => <label key={option}>
          <input type="radio" name="reason" value={option} defaultChecked={option === "My plans changed"} required />{option}</label>)}
      </fieldset>
      <p className="account-dialog-policy">{booking.payment === "due" ? "Payment was due at the venue. There is no payment to refund." : "Refund eligibility is based on the booking policy."}</p>
      <div className="demo-actions"><button className="secondary-button" type="button" onClick={close}>Keep booking</button>
        <button className="danger-button">Cancel booking</button></div>
    </form>}
  </Modal>;
}

function Reschedule({ booking }: { booking: Booking }) {
  const [date, setDate] = useState(booking.date);
  const [time, setTime] = useState(booking.time);
  const [error, setError] = useState("");
  const data = useDemoData();
  const listing = bookingListing(data, booking.listingId);
  const times = listing?.times.filter((slot) => available(listing, date, slot, data.availability, data.blocks, booking.id, booking.duration)) ?? [];
  return <Modal label="Reschedule" title="Reschedule booking" className="primary-button" dialogClassName="account-booking-dialog account-reschedule-dialog">
    {(close) => <form className="demo-form" onSubmit={async (event) => {
      event.preventDefault();
      const state = getDemoData();
      if (!listing || !available(listing, date, time, state.availability, state.blocks, booking.id, booking.duration)) {
        setError("That time is no longer available. Your original time is still held.");
        return;
      }
      if (await updateBooking(booking.id, (current) => ({ ...current, date, time, changed: true }))) close();
    }}>
      <p>Current time · {dateLabel(booking.date)} at {slotLabel(booking.time)} PHT</p>
      <label>New date<input type="date" min={todayInManila()} required value={date} onChange={(event) => {
        setDate(event.target.value); setTime(""); setError("");
      }} /></label>
      <fieldset className="reservation-slots"><legend>Available times <span>· Philippine time</span></legend>
        {times.length ? <div className="slot-options">{times.map((slot) => <label className="slot-option" key={slot}>
          <input className="sr-only" type="radio" name="new-time" value={slot} required checked={slot === time}
            onChange={() => { setTime(slot); setError(""); }} /><span>{slotLabel(slot)}</span>
        </label>)}</div> : <p>No available times. Choose another date.</p>}
      </fieldset>
      <p className="account-reschedule-note">Your current time remains held until you confirm.</p>
      {error && <p className="demo-error" role="alert">{error}</p>}
      <div className="demo-actions"><button className="secondary-button" type="button" onClick={() => {
        setDate(booking.date); setTime(booking.time); setError(""); close();
      }}>Keep original time</button><button className="primary-button" disabled={!times.includes(time)}>Confirm new time</button></div>
    </form>}
  </Modal>;
}

function WriteReview({ booking, name }: { booking: Booking; name: string }) {
  const [success, setSuccess] = useState(false);
  const [count, setCount] = useState(0);
  const [rating, setRating] = useState(0);
  const [error, setError] = useState("");
  const data = useDemoData();
  const { reviews } = data;
  const listing = bookingListing(data, booking.listingId);
  if (!success && reviews.some((item) => item.bookingId === booking.id)) return <span className="status-pill">Review submitted</span>;
  return <Modal label={success ? "Review submitted" : "Write a review"} title={success ? "Thanks for your review" : "Write a review"} className={success ? "secondary-button" : "primary-button"} dialogClassName="account-booking-dialog account-review-dialog">
    {(close) => success ? <div className="demo-actions"><span className="inbox-avatar" aria-hidden="true"><Icon name="check" /></span>
      <button type="button" className="primary-button" onClick={close}>Done</button></div> :
      <form className="demo-form" onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const body = String(form.get("body")).trim();
        const rating = Number(form.get("rating"));
        if (!body || body.length > 500 || !Number.isInteger(rating) || rating < 1 || rating > 5) {
          setError("Choose a rating and enter up to 500 characters."); return;
        }
        if (await changeDemo((data) => data.reviews.some((entry) => entry.bookingId === booking.id) ? data : ({
          ...data, reviews: [{ id: crypto.randomUUID(), author: "", rating, body, reply: "", bookingId: booking.id,
            listingId: booking.listingId, tags: form.getAll("tag").map(String) }, ...data.reviews],
        }))) setSuccess(true);
      }}>
        <div className="account-review-listing">
          {listing && <Image src={listing.image} alt="" width={72} height={66} unoptimized />}
          <div><h3>{name}</h3><p>{booking.serviceName ?? listing?.services.find(({ id }) => id === booking.serviceId)?.name} · {dateLabel(booking.date)}</p></div>
        </div>
        <fieldset className="demo-segmented account-review-stars"><legend>Your rating</legend>{[1, 2, 3, 4, 5].map((value) => <label key={value} data-filled={value <= rating}>
          <input className="sr-only" type="radio" name="rating" value={value} aria-label={`${value} ${value === 1 ? "star" : "stars"}`} checked={rating === value} required onChange={() => setRating(value)} />
          <span aria-hidden="true">{value <= rating ? "★" : "☆"}</span></label>)}</fieldset>
        <fieldset className="demo-segmented account-review-tags"><legend className="sr-only">What went well?</legend>{["Clean", "Friendly", "On time", "Good value"].map((value) => <label key={value}>
          <input className="sr-only" type="checkbox" name="tag" value={value} />{value}</label>)}</fieldset>
        <label>Your review<textarea name="body" placeholder="Tell others about your experience…" maxLength={500} required rows={4} onChange={(event) => { setCount(event.target.value.length); setError(""); }} />
          <small className="account-review-count">{count} / 500</small></label>
        {error && <p role="alert" className="demo-error">{error}</p>}
        <div className="demo-actions"><button type="button" className="secondary-button" onClick={close}>Cancel</button><button className="primary-button">Submit review</button></div>
      </form>}
  </Modal>;
}


function Saved({ tab }: { tab?: string }) {
  const data = useDemoData();
  const params = useSearchParams();
  const order = params.get("sort");
  const sort = order === "name" || order === "rating" ? order : "recent";
  const [message, setMessage] = useState("");
  const [recentlyUnfollowed, setUnfollowed] = useState<string[]>([]);
  const following = tab === "following";
  const followed = [...new Set([...data.following, ...recentlyUnfollowed])].flatMap((id) => data.profiles[id] ?? []);
  const catalogue = publicListings(data);
  const available = new Map(catalogue.map((entry) => [entry.id, entry]));
  const entries = data.saved.slice().reverse().flatMap((id) => available.get(id) ?? bookingListing(data, id) ?? [])
    .sort((a, b) => !following && sort === "name" ? a.name.localeCompare(b.name) : !following && sort === "rating" ? b.rating - a.rating : 0);
  return <div className="account-saved">
    <div className="account-state-toolbar">
      <Tabs current={following ? "following" : "services"} label="Saved items" items={[
        { value: "services", label: "Saved services", href: "/account/saved" },
        { value: "following", label: "Following", href: "/account/saved?tab=following" },
      ]} />
      {!following && <label className="account-sort"><span>Sort</span><select value={sort} onChange={(event) => {
        const next = new URLSearchParams(window.location.search);
        if (event.target.value === "recent") next.delete("sort"); else next.set("sort", event.target.value);
        window.history.replaceState(null, "", "/account/saved" + (next.size ? "?" + next : ""));
      }}>
        <option value="recent">Recently saved</option><option value="name">Name</option><option value="rating">Highest rated</option>
      </select></label>}
    </div>
    {message && <p role="status" className="account-status">{message}</p>}
    {!(following ? followed.length : entries.length) ? <Panel className="account-saved-empty"><Empty title={following ? "You aren’t following any businesses yet" : "Save services you like"}>
      <p>{following ? "Follow a business to see it here." : "Select the heart on a listing to find it here later."}</p>
      <Link className="primary-button" href="/search">Explore services</Link>
    </Empty></Panel> : following ? <div className="demo-stack">
      {followed.map((entry) => {
        const active = data.following.includes(entry.id);
        return <Panel className="account-following-row" key={entry.id}>
          <span className="inbox-avatar" aria-hidden="true">{entry.name.split(" ").slice(0, 2).map((word) => word[0]).join("")}</span>
          <div><h3>{entry.name}</h3><p>{entry.settings.city}</p></div>
          <div className="demo-actions"><Link className="secondary-button" href={"/businesses/" + entry.id}>View profile</Link>
            <button type="button" className="secondary-button" aria-pressed={active} onClick={async () => {
              if (!await togglePreference("following", entry.id)) return;
              if (active) setUnfollowed([...recentlyUnfollowed, entry.id]);
              setMessage(active ? "Unfollowed " + entry.name + "." : "Following " + entry.name + ".");
            }}>{active ? "✓ Following" : "Follow"}</button></div>
        </Panel>;
      })}
    </div> : <div className="account-saved-grid">
      {entries.map((entry) => <div className="saved-card-shell" key={entry.id}>
        {available.has(entry.id) ? <ResultCard listing={entry} href={"/services/" + entry.id} /> : <Panel className="saved-unavailable">
          <h2>{entry.name}</h2><p>This service is currently unavailable.</p>
        </Panel>}
        <button type="button" className="saved-card-heart" aria-pressed="true" aria-label={"Remove " + entry.name + " from saved services"} onClick={(event) => {
          const card = event.currentTarget.parentElement;
          const next = card?.nextElementSibling?.querySelector<HTMLButtonElement>("button") ?? card?.previousElementSibling?.querySelector<HTMLButtonElement>("button") ??
            card?.closest(".account-saved")?.querySelector<HTMLAnchorElement>(".demo-tabs [aria-current]");
          togglePreference("saved", entry.id);
          setMessage("Removed from saved services.");
          requestAnimationFrame(() => next?.focus());
        }}><span aria-hidden="true">♥</span></button>
      </div>)}
    </div>}
  </div>;
}
