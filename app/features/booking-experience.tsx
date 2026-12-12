"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Listing, ServiceOption } from "../data/listing-types";
import { amount, bookingHref, calendarHref, dateLabel, isInactiveBooking, parseBookingDraftId, resolveSelection, slotLabel, type Booking, type Contact, type Selection } from "./booking-model";
import { bookingListing, confirmBooking, publicListings, refreshState, useDataLoadError, useDemoData, useDemoReady } from "./store";
import { updateBookingDraft, useBookingDraft } from "./booking-draft";
import type { User } from "../data/types";
import { Icon, Panel } from "./ui";

function validContact(contact: Contact) {
  return Boolean(contact.name.trim() && /^[+\d][\d ()-]{6,19}$/.test(contact.mobile.trim()) && /^[^\s@]+@[^\s@]+$/.test(contact.email.trim()));
}

export function BookingExperience({ selection, user }: {
  selection: Selection; user: User | null;
}) {
  const searchParams = useSearchParams();
  const [newDraftId, setNewDraftId] = useState("");
  const draftId = parseBookingDraftId(searchParams.get("draft") ?? "") || newDraftId;
  const data = useDemoData();
  const ready = useDemoReady();
  const loadError = useDataLoadError();
  const accountSettings = user && data.user?.id === user.id ? data.settings : {};
  const contact = useBookingDraft(user?.id, selection.listingId, draftId, {
    name: typeof accountSettings.displayName === "string" && accountSettings.displayName.trim() ? accountSettings.displayName : user?.name ?? "",
    mobile: typeof accountSettings.mobile === "string" && accountSettings.mobile.trim() ? accountSettings.mobile : user?.phone ?? "",
    email: typeof accountSettings.contactEmail === "string" && accountSettings.contactEmail.trim() ? accountSettings.contactEmail : user?.email ?? "",
    note: "",
  });
  const [terms, setTerms] = useState(false);
  const [failure, setFailure] = useState<"slot" | "expired" | "price" | "">("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submitLock = useRef(false);
  const heading = useRef<HTMLDivElement>(null);
  const details = resolveSelection(selection, publicListings(data));
  const booked = draftId && user ? data.bookings.find((item) => item.ownerId === user.id && item.requestId === draftId && item.listingId === selection.listingId) : undefined;
  const bookedListing = booked ? bookingListing(data, booked.listingId) : undefined;
  const payment = Boolean(user && searchParams.get("step") === "payment" && validContact(contact));
  const serviceHref = "/services/" + encodeURIComponent(selection.listingId);
  const chosenSlot = serviceHref + "?" + new URLSearchParams({
    date: selection.date, ...(failure !== "slot" && { time: selection.time }), service: selection.serviceId, guests: String(selection.guests),
    ...(selection.preference && { preference: selection.preference }), ...(draftId && { draft: draftId }),
  }) + "#reservation";

  useEffect(() => {
    function resetFeedback() {
      setFailure("");
      setMessage("");
      setTerms(false);
    }
    window.addEventListener("popstate", resetFeedback);
    return () => window.removeEventListener("popstate", resetFeedback);
  }, []);

  function writeStage(step: "review" | "payment" | "confirmation", id: string, replace = false) {
    const url = new URL(window.location.href);
    url.searchParams.set("draft", id);
    if (step === "review") url.searchParams.delete("step");
    else url.searchParams.set("step", step);
    if (replace) window.history.replaceState(null, "", url);
    else window.history.pushState(null, "", url);
  }

  function ensureDraftId() {
    if (draftId) return draftId;
    const id = crypto.randomUUID();
    setNewDraftId(id);
    writeStage("review", id, true);
    return id;
  }

  function updateContact(field: keyof Contact, value: string) {
    if (user) updateBookingDraft(user.id, selection.listingId, ensureDraftId(), { ...contact, [field]: value });
  }

  function focusHeading() {
    window.requestAnimationFrame(() => heading.current?.focus());
  }

  function onReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validContact(contact)) {
      setMessage("Enter a full name, valid mobile number and email address.");
      return;
    }
    setMessage("");
    setTerms(false);
    writeStage("payment", ensureDraftId());
    focusHeading();
  }

  async function onConfirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!terms || !user || !details || !validContact(contact) || !draftId || submitLock.current) return;
    submitLock.current = true;
    setSubmitting(true);
    setMessage("");
    try {
      const outcome = await confirmBooking(selection, draftId, contact, details.base + details.fee, terms);
      if (outcome.booking) {
        updateBookingDraft(user.id, selection.listingId, draftId, null);
        writeStage("confirmation", draftId, true);
      } else {
        setFailure(outcome.error ?? "expired");
      }
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Your booking request could not be sent. Try again.");
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
    focusHeading();
  }

  if (loadError && !details && !booked) return <Panel className="demo-stack">
    <h1>Booking details unavailable</h1>
    <p role="alert">We couldn’t load this booking.</p>
    <button className="secondary-button" type="button" onClick={() => void refreshState()}>Try again</button>
  </Panel>;
  if (!ready) return <p className="demo-loading" role="status">Loading your booking…</p>;
  if (booked && bookedListing) return <div className="booking-page booking-figma" ref={heading} tabIndex={-1}>
    <BookingHeading title={bookedStatusLabel[booked.status]} text={bookingResultDescription(booked)} />
    <BookingSteps current={2} />
    <BookingResult booking={booked} listing={bookedListing} />
  </div>;

  if (failure || !details) return <div className="booking-page booking-figma" ref={heading} tabIndex={-1}>
    <BookingHeading title={failure === "price" ? "Price changed" : "Booking unavailable"} />
    <BookingSteps current={failure === "slot" || failure === "price" ? 1 : 0} />
    <div className="booking-result booking-result-error"><Panel className="demo-stack">
      <span className="booking-outcome-badge" aria-hidden="true">!</span>
      <h2>{failure === "price" ? "Review the new total" : failure === "slot" ? "That time is no longer available" : "Your booking session expired"}</h2>
      <p>{failure === "price" ? "The service price was updated. Review the new total before sending your request." :
        failure === "slot" && details ? `Choose a different time to continue with ${details.listing.name}.` : "Return to the service to choose a new date and time."}</p>
      <div className="demo-actions">
        {failure === "price" && details ? <button className="primary-button" type="button" onClick={() => {
          setTerms(false);
          setFailure("");
          writeStage("review", draftId, true);
          focusHeading();
        }}>Review booking</button> : <Link className="primary-button" href={details ? chosenSlot : serviceHref}>
          {failure === "slot" ? "Pick another time" : "Return to service"}</Link>}
        <Link href="/" className="text-button">Back to home</Link>
      </div>
    </Panel></div>
  </div>;

  const { listing, service, base, fee } = details;
  const businessAccount = data.user?.role === "business";
  return <div className="booking-page booking-figma" ref={heading} tabIndex={-1}>
    <BookingHeading title={payment ? "Payment and terms" : "Review your booking"}
      text={payment ? undefined : "Check the reservation and your contact information before continuing."} />
    <BookingSteps current={payment ? 1 : 0} />
    <div className="booking-figma-columns">
      <div className="booking-left">
        {!user ? <Panel className="demo-stack booking-sign-in">
          <h2>{businessAccount ? "Switch to a personal account" : "Sign in to book"}</h2>
          <p>{businessAccount ? "Personal accounts can request appointments." : `Sign in to continue with ${listing.name}.`}</p>
          <div className="demo-actions">
            <Link className="secondary-button" href={serviceHref}>Back to service</Link>
            <Link className="primary-button" href={"/sign-in?returnTo=" + encodeURIComponent(bookingHref(selection, draftId))}>{businessAccount ? "Switch account" : "Sign in"}</Link>
          </div>
        </Panel> : payment ? <Panel className="booking-payment-panel">
          <form className="demo-form" id="venue-checkout" onSubmit={onConfirm}>
            <fieldset className="payment-methods">
              <legend>Payment method</legend>
              <label><input type="radio" name="payment" value="venue" checked readOnly />
                <span className="payment-method-badge" aria-hidden="true"><Icon name="receipt" business /></span>
                <span><strong>Pay at venue</strong><small>Pay the business in person.</small></span>
              </label>
            </fieldset>
            <p className="booking-cancellation">The business will confirm your request. Payment is due at the venue.</p>
            <label className="demo-check"><input type="checkbox" required checked={terms} onChange={(event) => setTerms(event.target.checked)} />
              <span>I agree to the <Link href="/terms">booking terms</Link> and acknowledge that payment is due at the venue.</span></label>
          </form>
        </Panel> : <form className="booking-review-form" id="booking-review" onSubmit={onReview}>
          <Panel>
            <div className="booking-section-heading"><h2>Reservation details</h2>
              <Link href={chosenSlot} className="text-button">Edit date or time</Link></div>
            <dl className="demo-facts">
              <div><dt>Service</dt><dd>{service.name}</dd></div>
              {listing.attributes.stylist && <div><dt>Stylist</dt><dd>{selection.preference || "Any available stylist"}</dd></div>}
              <div><dt>Schedule</dt><dd>{dateLabel(selection.date)} · {slotLabel(selection.time)} PHT</dd></div>
            </dl>
          </Panel>
          <Panel>
            <h2>Contact details</h2>
            <p>The business will use these details to contact you about your booking.</p>
            <div className="demo-form booking-contact-fields">
              <label>Full name<input name="name" maxLength={80} required value={contact.name} onChange={(event) => updateContact("name", event.target.value)} /></label>
              <label>Mobile number<input name="mobile" type="tel" maxLength={20} required value={contact.mobile} onChange={(event) => updateContact("mobile", event.target.value)} /></label>
              <label>Email address<input name="email" type="email" maxLength={120} required value={contact.email} onChange={(event) => updateContact("email", event.target.value)} /></label>
            </div>
          </Panel>
          <Panel>
            <h2>Note to business</h2>
            <label className="demo-field"><span className="sr-only">Note to the business (optional)</span>
              <textarea name="note" maxLength={200} rows={3} placeholder="Add a request for the business (optional)" value={contact.note} onChange={(event) => updateContact("note", event.target.value)} /></label>
            <small className="booking-note-count">{contact.note.length} / 200 characters</small>
          </Panel>
          {message && <p className="demo-error" role="alert">{message}</p>}
        </form>}
        {payment && <button type="button" className="text-button booking-back" onClick={() => {
          setMessage("");
          writeStage("review", draftId, true);
          focusHeading();
        }}>Back to review</button>}
      </div>
      <div>
        <BookingSummary selection={selection} listing={listing} service={service} base={base} fee={fee} />
        {payment && message && <p className="demo-error" role="alert">{message}</p>}
        {user && <div className="booking-action"><button className="primary-button" type="submit" disabled={submitting} form={payment ? "venue-checkout" : "booking-review"}>
          {payment ? submitting ? "Sending request…" : message ? "Try again" : "Send booking request" : "Continue to payment and terms"}
        </button></div>}
      </div>
    </div>
  </div>;
}

function BookingHeading({ title, text }: { title: string; text?: string }) {
  return <header className="booking-page-heading"><h1>{title}</h1>{text && <p>{text}</p>}</header>;
}

const bookedStatusLabel: Record<Booking["status"], string> = {
  Booked: "Booking requested", Confirmed: "Booking confirmed", Completed: "Booking completed", Cancelled: "Booking cancelled", Expired: "Booking request expired",
};

function bookingResultDescription(booking: Booking) {
  if (booking.status === "Booked") return "Awaiting business confirmation. Check My Bookings for updates.";
  if (booking.status === "Expired") return "The business did not confirm the request before the scheduled start.";
  return undefined;
}

function BookingResult({ booking, listing }: { booking: Booking; listing: Listing }) {
  const [notice, setNotice] = useState("");
  const serviceName = booking.serviceName || listing.services.find(({ id }) => id === booking.serviceId)?.name || "Reserved service";
  return <div className="booking-result booking-result-success"><Panel className="demo-stack">
    <span className="booking-outcome-badge" aria-hidden="true">{isInactiveBooking(booking.status) ? "!" : "✓"}</span>
    <h2>Booking details</h2>
    <div className="booking-copy-id">
      <strong>{booking.id}</strong><button type="button" className="text-button" onClick={async () => {
        try { await navigator.clipboard.writeText(booking.id); setNotice("Booking ID copied."); }
        catch { setNotice("Copy the booking reference shown above."); }
      }}>Copy ID</button>
    </div>
    <dl className="demo-facts">
      <div><dt>Service</dt><dd>{serviceName}</dd></div>
      <div><dt>Date</dt><dd>{dateLabel(booking.date)}</dd></div><div><dt>Time</dt><dd>{slotLabel(booking.time)} PHT</dd></div>
      <div><dt>Listing</dt><dd>{booking.listingName || listing.name}</dd></div>
      <div><dt>{booking.payment === "paid" ? "Total paid" : isInactiveBooking(booking.status) ? "Original total" : "Amount due at venue"}</dt><dd>{amount(booking.base + booking.fee)}</dd></div>
      <div><dt>Payment method</dt><dd>{booking.method}</dd></div>
    </dl>
    {notice && <p role="status">{notice}</p>}
    <div className="demo-actions">
      <Link className="primary-button" href={"/account/bookings?open=" + booking.id}>View booking</Link>
      <Link className="secondary-button" href={"/account/messages?" + new URLSearchParams({ thread: listing.id, booking: booking.id })}>Message business</Link>
      {booking.status === "Confirmed" && <a className="secondary-button" href={calendarHref(booking, serviceName, listing.city)} download={booking.id + ".ics"}>Add to calendar</a>}
    </div>
    <Link href="/" className="text-button booking-home-link">Back to home</Link>
  </Panel></div>;
}

function BookingSteps({ current }: { current: 0 | 1 | 2 }) {
  return <ol className="booking-steps" aria-label="Booking progress">
    {["Review", "Payment and terms", "Request result"].map((label, index) => <li key={label} aria-current={current === index ? "step" : undefined} data-complete={index < current || undefined}>
      <span className="booking-step-number" aria-hidden="true">{index < current ? "✓" : index + 1}</span>
      {label}{index < current && <span className="sr-only"> (complete)</span>}
    </li>)}
  </ol>;
}


function BookingSummary({ selection, listing, service, base, fee }: {
  selection: Selection; listing: Listing; service: ServiceOption; base: number; fee: number;
}) {
  return <Panel className="booking-summary">
    <h2 className="sr-only">Booking summary</h2><Image src={listing.image} alt={listing.imageAlt} width={520} height={200} unoptimized />
    <h3>{listing.name}</h3><p className="status-pill">{listing.category}</p>
    <dl>
      <div><dt>Date</dt><dd>{dateLabel(selection.date)}</dd></div><div><dt>Time</dt><dd>{slotLabel(selection.time)} PHT</dd></div>
      <div><dt>Guests</dt><dd>{selection.guests} {selection.guests === 1 ? "guest" : "guests"}</dd></div>
      {selection.preference && <div><dt>Preference</dt><dd>{selection.preference}</dd></div>}
      <div><dt>Duration</dt><dd>{service.duration} minutes</dd></div>
      <div className="booking-subtotal"><dt>Service subtotal</dt><dd>{amount(base)}</dd></div><div><dt>Service fee</dt><dd>{amount(fee)}</dd></div>
      <div className="booking-total"><dt>Total due at venue</dt><dd>{amount(base + fee)}</dd></div>
    </dl>
    {typeof listing.policies?.cancellationHours === "number" && <p className="booking-cancellation">
      {listing.policies.cancellationHours === 0 ? "Cancel or reschedule before the appointment starts." :
        `Cancel or reschedule at least ${listing.policies.cancellationHours} ${listing.policies.cancellationHours === 1 ? "hour" : "hours"} before the appointment.`}
    </p>}
    {listing.policies?.cancellation && <p className="booking-cancellation">{listing.policies.cancellation}</p>}
  </Panel>;
}

