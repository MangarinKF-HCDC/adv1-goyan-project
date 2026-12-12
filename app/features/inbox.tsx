"use client";

import Link from "next/link";
import { ProfileAvatar } from "./profile-identity";
import { useRef, useState, type FormEvent } from "react";
import type { Role } from "../data/types";
import { dateLabel, slotLabel } from "./booking-model";
import { bookingListing, changeDemo, publicListings, useDemoData, workspaceBookings } from "./store";
import { Empty, Icon, Panel } from "./ui";

const supportPrompts = [
  ["Listing help", "Hi GoYan Support, I need help with my listing. The listing name is "],
  ["Booking issue", "Hi GoYan Support, I need help with a booking. The booking reference is "],
  ["Verification", "Hi GoYan Support, can you help me with my business verification?"],
] as const;

function ConversationAvatar({ name, photo, support }: { name: string; photo?: string; support: boolean }) {
  return <ProfileAvatar name={name} photo={support ? "/logo.png" : photo} className="inbox-avatar" />;
}

export function Inbox({ role, thread = "", bookingId }: { role: Role; thread?: string; bookingId?: string }) {
  const data = useDemoData();
  const base = role === "business" ? "/business/messages" : "/account/messages";
  const support = role === "business" ? "workspace-support" : "support";
  const published = publicListings(data);
  const bookings = role === "business" ? workspaceBookings(data) : data.bookings.filter((booking) => booking.ownerId === data.user?.id);
  const fromBookings = bookings.filter((booking) => !booking.customerRemoved).map((booking) => role === "business" ? booking.ownerId : booking.listingId);
  const chosen = thread === support || fromBookings.includes(thread) || data.messages.some((item) => item.thread === thread) ||
    role === "personal" && published.some((item) => item.id === thread) ? thread : "";
  const businessIdFor = (id: string) => bookingListing(data, id)?.businessId ?? data.messages.find((item) => item.thread === id)?.businessId;
  const identityFor = (id: string) => {
    if (id === support) return { name: "GoYan! Support", photo: "" };
    const counterpart = role === "business" ? id : businessIdFor(id) ?? "";
    const scoped = data.messageProfiles[counterpart];
    const profile = data.profiles[counterpart];
    return { name: scoped?.name || profile?.name || (role === "business" ? "Customer" : bookingListing(data, id)?.name || "Business"),
      photo: scoped?.photo || (role === "personal" ? String(profile?.settings.logo ?? "") : "") };
  };
  const names = (id: string) => identityFor(id).name;
  const ids = [...new Set([support, ...data.messages.map((item) => item.thread), ...fromBookings, chosen].filter(Boolean))];
  const [query, setQuery] = useState("");
  const filtered = ids.filter((id) => names(id).toLowerCase().includes(query.trim().toLowerCase()));
  const messages = data.messages.filter((item) => item.thread === chosen);
  const related = bookings.filter((item) => (role === "business" ? item.ownerId : item.listingId) === chosen);
  const booking = related.find((item) => item.id === bookingId) ?? related.at(-1);
  const bookingLink = booking && (role === "business" ? "/business/calendar?date=" + booking.date + "&open=" + booking.id : "/account/bookings?open=" + booking.id);
  const profile = chosen === support ? "" : role === "business" ? data.profiles[chosen]?.settings.publicProfile ? "/profiles/" + chosen : "" :
    bookingListing(data, chosen)?.businessId ? "/businesses/" + bookingListing(data, chosen)?.businessId : "";
  return <div className={"demo-inbox inbox-figma inbox-" + role} data-thread-open={Boolean(chosen) || undefined}>
    <Panel className="inbox-sidebar"><div className="inbox-search">
      <label className="demo-field" htmlFor="inbox-query">Search conversations</label>
      <input id="inbox-query" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name" />
    </div><nav aria-label="Conversations" className="inbox-threads">
      {filtered.map((id) => <Link key={id} href={base + "?thread=" + encodeURIComponent(id)} aria-current={id === chosen ? "page" : undefined}>
        <ConversationAvatar {...identityFor(id)} support={id === support} />
        <span className="inbox-thread-text"><strong>{names(id)}</strong>
          <small>{data.messages.findLast((item) => item.thread === id)?.text ?? (id === support ? "Contact support" : "Open conversation")}</small></span>
      </Link>)}
    </nav>{!filtered.length && <p>No matching conversations.</p>}</Panel>
    <Panel className="inbox-conversation">{chosen ? <div className="inbox-conversation-body">
      <Link className="text-button inbox-mobile-back" href={base}>← Conversations</Link>
      <header className="inbox-contact"><ConversationAvatar {...identityFor(chosen)} support={chosen === support} />
        <div><h2>{names(chosen)}</h2></div>{profile && <Link className="text-button" href={profile}>View profile</Link>}</header>
      <div className="inbox-stream">
        {messages.length ? <ol className="inbox-messages" aria-label="Messages">{messages.map((item) => <li key={item.id} className={item.sender === role ? "message-out" : ""}>
          <span className="sr-only">{item.sender === role ? "You" : names(chosen)}</span>
          <p>{item.text}</p><time dateTime={item.at}>{new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", dateStyle: "short", timeStyle: "short" }).format(new Date(item.at))}</time>
        </li>)}</ol> : <p>No messages yet.</p>}
        {booking && bookingLink && <div className="inbox-booking">
          <span className="inbox-avatar"><Icon name="calendar" /></span>
          <div><strong>{booking.serviceName || "Reservation"}</strong><p>{dateLabel(booking.date)} · {slotLabel(booking.time)} PHT</p>
            <span className="status-pill" data-status={booking.status}>{booking.status === "Booked" ? "Pending" : booking.status}</span></div>
          <Link href={bookingLink}>View booking</Link>
        </div>}
      </div>
      <Composer key={chosen + (bookingId ?? "")} thread={chosen} role={role} showPresets={role === "business" && chosen === support}
        listingId={role === "business" && chosen !== support ?
          bookingId && booking?.id === bookingId ? booking.listingId : messages.at(-1)?.listingId ?? booking?.listingId : undefined} />
    </div> : <Empty title="Select a conversation"><p>Choose a conversation or contact GoYan! Support.</p>
      <Link className="primary-button" href={base + "?thread=" + support}>Open Support</Link></Empty>}</Panel>
  </div>;
}

function Composer({ thread, role, listingId, showPresets }: { thread: string; role: Role; listingId?: string; showPresets: boolean }) {
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const id = useRef("");
  const busy = useRef(false);
  const messageField = useRef<HTMLTextAreaElement>(null);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!body.trim() || busy.current) return;
    busy.current = true;
    setSending(true);
    id.current ||= crypto.randomUUID();
    const message = { id: id.current, thread, sender: role, text: body.trim(), at: new Date().toISOString(), listingId };
    const saved = await changeDemo((data) => ({ ...data, messages: [...data.messages.filter((item) => item.id !== message.id), message] }));
    if (saved) { setBody(""); id.current = ""; }
    setFailed(!saved);
    setSending(false);
    busy.current = false;
  }

  return <form className="inbox-compose" onSubmit={send}>
    {showPresets && <div className="inbox-replies demo-actions" role="group" aria-label="Suggested messages">
      {supportPrompts.map(([label, prompt]) => <button key={label} type="button" className="secondary-button"
        disabled={sending} onClick={() => { setBody(prompt); messageField.current?.focus(); }}>{label}</button>)}
    </div>}
    {failed && <p role="alert" className="demo-error">Message could not be sent. Try again.</p>}
    <label className="inbox-message-field"><span className="sr-only">Message</span>
      <textarea ref={messageField} rows={showPresets ? 2 : 1} required maxLength={1000} placeholder="Write a message…" value={body} disabled={sending} onChange={(event) => setBody(event.target.value)} /></label>
    <button className="primary-button" disabled={sending || !body.trim()}>{sending ? "Sending…" : failed ? "Retry" : "Send"}</button>
  </form>;
}
