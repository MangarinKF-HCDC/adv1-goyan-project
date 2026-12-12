"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { amount, available, bookingPaymentDate, bookingStatusAt, dateLabel, isDate, isInactiveBooking, slotInstant, slotLabel, slotOverlapsDates, todayInManila, type Booking, type BookingStatus } from "./booking-model";
import { bookingContact, bookingListing, changeDemo, getDemoData, useDemoData, workspaceBookings } from "./store";
import { Empty, Modal, Panel, Tabs } from "./ui";

function calendarDate(date: string, delta: number) {
  const value = new Date(date + "T00:00:00Z");
  value.setUTCDate(value.getUTCDate() + delta);
  return value.toISOString().slice(0, 10);
}
function weekday(date: string) { return new Date(date + "T00:00:00Z").getUTCDay(); }

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const modes = ["month", "week", "list"];
const compactCalendar = "(max-width: 780px)";
const calendarHref = (date: string, view: string, open?: string) =>
  "/business/calendar?" + new URLSearchParams({ date, view, ...(open && { open }) });

function subscribeToCalendarWidth(listener: () => void) {
  const media = window.matchMedia(compactCalendar);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

export function useWorkspaceClock() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      clearTimeout(timer);
      const timestamp = Date.now();
      setNow(timestamp);
      timer = setTimeout(update, 60000 - timestamp % 60000);
    };
    update();
    window.addEventListener("focus", update);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", update);
    };
  }, []);
  return now;
}

export function BusinessCalendar({ query, now }: { query: Record<string, string>; now: number }) {
  const data = useDemoData();
  const router = useRouter();
  const compact = useSyncExternalStore(subscribeToCalendarWidth, () => window.matchMedia(compactCalendar).matches, () => false);
  const appointments = workspaceBookings(data).slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const opened = appointments.find((item) => item.id === query.open);
  const today = todayInManila(new Date(now));
  const date = isDate(query.date ?? "") ? query.date : opened?.date ?? today;
  const view = modes.includes(query.view) ? query.view : compact ? "list" : "month";
  const weekly = view !== "month";
  const first = date.slice(0, 7) + "-01";
  const origin = weekly ? date : first;
  const start = calendarDate(origin, -((weekday(origin) + 6) % 7));
  const grid = Array.from({ length: weekly ? 7 : 42 }, (_, index) => calendarDate(start, index));
  const blocks = data.blocks.filter((item) => item.businessId === data.user?.id);
  const month = (day: string) => day.slice(0, 7);
  const selectedDay = appointments.filter((item) => item.date === date);
  const agendaDays = grid.filter((day) => day === date || appointments.some((item) => item.date === day) ||
    blocks.some((item) => item.from <= day && item.through >= day));
  const selected = opened ?? selectedDay.find((item) => bookingStatusAt(item, now) === "Booked") ?? selectedDay[0];
  const monthLabel = new Intl.DateTimeFormat("en-PH", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(date + "T00:00:00Z"));
  const shortDate = (value: string) => new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(value + "T00:00:00Z"));
  const periodLabel = weekly ? shortDate(start) + " – " + shortDate(grid[6]) : monthLabel;
  const stateLabel = (item: Booking) => {
    const status = bookingStatusAt(item, now);
    return status === "Booked" ? "Pending" : status;
  };
  const serviceName = (item: Booking) => item.serviceName ?? bookingListing(data, item.listingId)?.services.find((option) => option.id === item.serviceId)?.name ?? "Service";
  const selectHref = (item: Booking) => calendarHref(item.date, view, item.id) + "#calendar-booking-details";
  const shift = (direction: -1 | 1) => {
    if (weekly) return calendarDate(date, direction * 7);
    const target = new Date(first + "T00:00:00Z");
    target.setUTCMonth(target.getUTCMonth() + direction);
    return target.toISOString().slice(0, 10);
  };

  if (query.block === "1") return <BlockDates date={date < today ? today : date} returnHref={calendarHref(date, view, selected?.id)} />;

  if (opened) return <div className="workspace-calendar calendar-detail-page demo-stack">
    <Link className="secondary-button" href={calendarHref(date, view)}>Back to Calendar</Link>
    <Panel className="calendar-detail demo-stack"><Appointment key={opened.id + opened.date + opened.time} booking={opened} view={view} now={now} /></Panel>
  </div>;

  return <div className="workspace-calendar demo-stack">
    <Panel className="calendar-toolbar">
      <Tabs current={view} label="Calendar view" items={modes.map((value) => ({
        value, label: value === "list" ? "Agenda" : value[0].toUpperCase() + value.slice(1), href: calendarHref(date, value),
      }))} />
      <div className="demo-actions calendar-period">
        <Link className="secondary-button" href={calendarHref(shift(-1), view)} aria-label={"Previous " + (weekly ? "week" : "month")}>‹</Link>
        <strong>{periodLabel}</strong><Link className="secondary-button" href={calendarHref(shift(1), view)} aria-label={"Next " + (weekly ? "week" : "month")}>›</Link>
        <Link className="text-button" href={calendarHref(today, view)}>Today</Link>
      </div>
      <Link className="secondary-button calendar-block-link" href={calendarHref(date, view, selected?.id) + "&block=1"}>Block dates</Link>
    </Panel>
    <div className="calendar-columns">
      <Panel className="calendar-content">
        {view === "list" ? <div className="calendar-agenda">
          <header><h2>Weekly agenda</h2><label className="demo-field">Jump to date
            <input type="date" value={date} onChange={(event) => {
              if (isDate(event.target.value)) router.push(calendarHref(event.target.value, view), { scroll: false });
            }} /></label></header>
          {agendaDays.map((day) => {
            const entries = appointments.filter((item) => item.date === day);
            const blocked = blocks.some((item) => item.from <= day && item.through >= day);
            return <section className="calendar-agenda-day" key={day}>
              <h3>{dateLabel(day)}{day === today && <small>Today</small>}</h3>
              {blocked && <Link className="secondary-button" href={calendarHref(day, view) + "#calendar-booking-details"}>View blocked date</Link>}
              {entries.length ? <ul>{entries.map((item) => <li key={item.id}>
                <Link href={selectHref(item)} aria-current={item.id === selected?.id || undefined}>
                  <span><strong>{serviceName(item)}</strong><small>{slotLabel(item.time)} · {customerName(item)}</small></span>
                  <span className="status-pill" data-status={bookingStatusAt(item, now)}>{stateLabel(item)}</span>
                </Link>
              </li>)}</ul> : !blocked && <p>No bookings.</p>}
            </section>;
          })}
        </div> : <div className="calendar-overflow" tabIndex={0} role="region" aria-label={view === "week" ? "Week appointments" : "Month appointments"}><div className={"calendar-grid calendar-grid-" + view}>
          {days.map((day) => <strong className="calendar-weekday" key={day}>{day}</strong>)}
          {grid.map((day) => {
            const rows = appointments.filter((item) => item.date === day);
            const blocked = blocks.some((item) => item.from <= day && item.through >= day);
            return <div key={day} data-today={day === today || undefined} data-selected={day === date || undefined}
              className={month(day) === month(date) ? "calendar-day" : "calendar-day outside-month"}>
              <Link href={calendarHref(day, view)} aria-current={day === date ? "date" : undefined}
                aria-label={dateLabel(day)} className="calendar-day-link">{Number(day.slice(-2))}</Link>
              {rows.slice(0, view === "week" ? 6 : 2).map((item) => <Link key={item.id} href={selectHref(item)}
                className="calendar-event status-pill" data-status={bookingStatusAt(item, now)}>
                <strong>{slotLabel(item.time)} · {view === "week" ? customerName(item) : serviceName(item)}</strong>
                <span>{stateLabel(item)}</span>
              </Link>)}
              {rows.length > (view === "week" ? 6 : 2) && <Link className="calendar-more" href={calendarHref(day, "list", rows[0].id)}>+{rows.length - (view === "week" ? 6 : 2)} more</Link>}
              {blocked && <span className="status-pill" data-status="Paused">Blocked</span>}
            </div>;
          })}
        </div></div>}
      </Panel>
      <div className="calendar-detail-target" id="calendar-booking-details" tabIndex={-1}><Panel className="calendar-detail demo-stack">
        {selected ? <Appointment key={selected.id + selected.date + selected.time} booking={selected} view={view} now={now} /> : <Empty title="No appointment selected" />}
        {blocks.filter((item) => item.from <= date && item.through >= date).map((item) => <article className="calendar-block-entry" key={item.id}>
          <h3>{item.reason}</h3><p>{dateLabel(item.from)} through {dateLabel(item.through)}</p>{item.note && <p>{item.note}</p>}
          <button type="button" className="text-button" onClick={() => changeDemo((state) => ({
            ...state, blocks: state.blocks.filter((entry) => entry.id !== item.id),
          }))}>Remove block</button>
        </article>)}
      </Panel></div>
    </div>
  </div>;
}

function customerName(booking: Booking) {
  return booking.customerRemoved ? "Former customer" : bookingContact(booking.id)?.name ?? getDemoData().profiles[booking.ownerId]?.name ?? "Customer";
}

function Appointment({ booking, view, now }: { booking: Booking; view: string; now: number }) {
  const router = useRouter();
  const data = useDemoData();
  const listing = bookingListing(data, booking.listingId);
  const option = listing?.services.find((item) => item.id === booking.serviceId);
  const contact = bookingContact(booking.id);
  const [newDate, setNewDate] = useState(booking.date);
  const [newTime, setNewTime] = useState("");
  const [message, setMessage] = useState("");
  const appointmentStart = slotInstant(booking.date, booking.time).getTime();
  const paid = booking.payment === "paid";
  const latestCompletion = booking.activity?.slice().reverse().find((event) => event.type === "completed");
  const undoUntil = Date.parse(latestCompletion?.undoUntil ?? "");
  const [saving, setSaving] = useState(false);
  const status = bookingStatusAt(booking, now);
  const times = listing?.times.filter((time) => available(listing, newDate, time, data.availability, data.blocks, booking.id, booking.duration)) ?? [];
  async function update(nextStatus: BookingStatus, updates: Partial<Booking> = {}) {
    if (saving) return false;
    setSaving(true);
    try {
      return await changeDemo((state) => {
        const current = workspaceBookings(state).find((entry) => entry.id === booking.id);
        if (!current || current.revision !== booking.revision || bookingStatusAt(current, Date.now()) !== status) return state;
        return { ...state, bookings: state.bookings.map((item) => item.id === current.id ? { ...item, ...updates, status: nextStatus } : item) };
      });
    } finally { setSaving(false); }
  }
  return <>
    <div><h2>Booking details</h2><p className="calendar-reference">{booking.id}</p></div>
    <span className="status-pill" data-status={status}>{status === "Booked" ? "Pending" : status}</span>
    {status === "Expired" && <p>This request expired before it was accepted. Ask the customer to choose a new time.</p>}
    <dl className="demo-facts">
      <div><dt>Service</dt><dd>{booking.serviceName ?? option?.name ?? listing?.name ?? "Service"}</dd></div>
      <div><dt>Appointment</dt><dd>{dateLabel(booking.date)} · {slotLabel(booking.time)} PHT</dd></div>
      <div><dt>Customer</dt><dd>{customerName(booking)}</dd></div>
      <div><dt>Contact</dt><dd>{contact?.email || "Unavailable"}{contact?.mobile && <><br />{contact.mobile}</>}</dd></div>
      <div><dt>Customer note</dt><dd>{contact?.note || "None"}</dd></div>
      <div><dt>{booking.payment === "paid" ? "Amount paid" : "Booking total"}</dt><dd>{amount(booking.base + booking.fee)}</dd></div>
      {booking.paymentRecordedAt && <div><dt>Payment recorded</dt><dd>{dateLabel(bookingPaymentDate(booking))}</dd></div>}
    </dl>
    {status === "Booked" && <div className="demo-actions">
      <button className="primary-button" disabled={saving} onClick={() => update("Confirmed")}>Accept Booking</button>
      <Modal label="Decline booking" title="Decline booking">
        {(close) => <div className="demo-stack"><p>Decline this request and release the time slot?</p><div className="demo-actions">
          <button className="secondary-button" onClick={close}>Keep booking</button>
          <button className="danger-button" onClick={async () => { if (await update("Cancelled", { reason: "Declined by the business" })) close(); }}>Decline booking</button>
        </div></div>}
      </Modal>
    </div>}
    {status === "Confirmed" && <div className="demo-actions">
      {!paid ? <button className="primary-button" disabled={saving} onClick={() => update("Confirmed", { payment: "paid" })}>Record Payment</button>
        : <button className="primary-button" disabled={saving || appointmentStart > now} onClick={() => update("Completed")}>Mark Complete</button>}
      {paid && appointmentStart > now && <p>Completion is available once the appointment starts.</p>}
      {!paid && appointmentStart > now && <Modal label="Reschedule" title="Reschedule appointment">
        {(close) => <form className="demo-form" onSubmit={async (event) => {
          event.preventDefault();
          const state = getDemoData();
          if (!listing || !available(listing, newDate, newTime, state.availability, state.blocks, booking.id, booking.duration)) {
            setMessage("That time is unavailable. The original booking is unchanged."); return;
          }
          if (!await update("Confirmed", { date: newDate, time: newTime, changed: true })) return;
          setMessage(""); close();
          router.replace(calendarHref(newDate, view, booking.id), { scroll: false });
        }}>
          <label>Date<input required type="date" min={todayInManila()} value={newDate} onChange={(event) => { setNewDate(event.target.value); setNewTime(""); }} /></label>
          <label>Time<select required value={newTime} onChange={(event) => setNewTime(event.target.value)}><option value="">Select time</option>
            {times.map((time) => <option key={time} value={time}>{slotLabel(time)} PHT</option>)}</select></label>
          {message && <p role="alert" className="demo-error">{message}</p>}
          <div className="demo-actions"><button className="secondary-button" type="button" onClick={close}>Keep original time</button>
            <button className="primary-button">Save new time</button></div>
        </form>}
      </Modal>}
    </div>}
    <div className="demo-actions">
      {status === "Completed" && !paid && <button className="primary-button" disabled={saving}
        onClick={() => update("Completed", { payment: "paid" })}>Record Payment</button>}
      {paid && booking.paymentRecordedAt && <a className="secondary-button" href={"/api/receipts/" + encodeURIComponent(booking.id)} target="_blank" rel="noreferrer">View Receipt</a>}
      {status === "Completed" && paid && now < undoUntil && <button className="secondary-button" disabled={saving}
        onClick={() => update("Confirmed")}>Undo Completion</button>}
    </div>
    {!booking.customerRemoved && <Link
      href={"/business/messages?" + new URLSearchParams({ thread: booking.ownerId, booking: booking.id })}
      className="demo-title-link">Message customer</Link>}
  </>;
}

function BlockDates({ date, returnHref }: { date: string; returnHref: string }) {
  const router = useRouter();
  const data = useDemoData();
  const [mode, setMode] = useState<"range" | "dates">("range");
  const [from, setFrom] = useState(date);
  const [through, setThrough] = useState(date);
  const [month, setMonth] = useState(date.slice(0, 7) + "-01");
  const [selected, setSelected] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const today = todayInManila();
  const gridStart = calendarDate(month, -((weekday(month) + 6) % 7));
  const availableDates = Array.from({ length: 42 }, (_, index) => calendarDate(gridStart, index));
  const monthLabel = new Intl.DateTimeFormat("en-PH", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(month + "T00:00:00Z"));
  function adjacentMonth(delta: number) {
    const target = new Date(month + "T00:00:00Z");
    target.setUTCMonth(target.getUTCMonth() + delta);
    return target.toISOString().slice(0, 10);
  }
  function conflicts(state: ReturnType<typeof getDemoData>, start: string, end: string) {
    return state.blocks.some((item) => item.businessId === state.user?.id && item.from <= end && item.through >= start) ||
      workspaceBookings(state).some((item) => !isInactiveBooking(bookingStatusAt(item, Date.now())) &&
        slotOverlapsDates(item.date, item.time, item.duration, start, end));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    const reason = String(form.get("reason")).trim();
    const state = getDemoData();
    const workspaceId = state.user?.id;
    if (!workspaceId) return;
    const dates = mode === "range" ? [{ from, through }] : selected.slice().sort().map((day) => ({ from: day, through: day }));
    if (!dates.length || dates.some((range) => !isDate(range.from) || !isDate(range.through) || range.from < today || range.through < range.from) || !reason) {
      setError("Choose at least one valid date and enter a reason."); return;
    }
    if (dates.some((range) => conflicts(state, range.from, range.through))) {
      setError("One or more dates overlap an existing booking or block."); return;
    }
    setError("");
    setSaving(true);
    const note = String(form.get("note")).trim();
    const blocks = dates.map((range) => ({ ...range, id: crypto.randomUUID(), businessId: workspaceId, reason, note }));
    const saved = await changeDemo((current) => ({ ...current, blocks: [...current.blocks, ...blocks] }));
    setSaving(false);
    if (!saved) return;
    const destination = new URL(returnHref, window.location.origin);
    destination.searchParams.set("date", dates[0].from);
    destination.searchParams.delete("open");
    router.push(destination.pathname + destination.search);
  }
  return <Panel className="calendar-block-form demo-stack">
    <form className="demo-form" onSubmit={submit}>
      <fieldset className="demo-segmented"><legend>Choose dates</legend>
        <label><input type="radio" name="mode" checked={mode === "range"} onChange={() => { setMode("range"); setError(""); }} />Date range</label>
        <label><input type="radio" name="mode" checked={mode === "dates"} onChange={() => { setMode("dates"); setError(""); }} />Specific dates</label>
      </fieldset>
      {mode === "range" ? <div className="demo-fields">
        <label>Start date<input type="date" required min={today} value={from} onChange={(event) => {
          const start = event.target.value;
          setFrom(start);
          if (start && start > through) setThrough(start);
        }} /></label>
        <label>End date<input type="date" required min={from || today} value={through} onChange={(event) => setThrough(event.target.value)} /></label>
      </div> : <div className="block-date-picker">
        <div className="block-date-month">
          <button type="button" className="secondary-button" aria-label="Previous month" disabled={month <= today.slice(0, 7) + "-01"}
            onClick={() => setMonth(adjacentMonth(-1))}>‹</button>
          <strong aria-live="polite">{monthLabel}</strong>
          <button type="button" className="secondary-button" aria-label="Next month" onClick={() => setMonth(adjacentMonth(1))}>›</button>
        </div>
        <div className="block-date-grid" aria-label={monthLabel}>
          {days.map((day) => <span key={day}>{day}</span>)}
          {availableDates.map((day) => {
            if (!day.startsWith(month.slice(0, 7))) return <span key={day} aria-hidden="true" />;
            const pressed = selected.includes(day);
            const unavailable = day < today || conflicts(data, day, day);
            return <button type="button" key={day} aria-label={dateLabel(day) + (unavailable ? " (unavailable)" : "")} aria-pressed={pressed}
              disabled={!pressed && (unavailable || selected.length >= 40)} onClick={() => {
                setSelected((current) => pressed ? current.filter((value) => value !== day) : [...current, day]);
                setError("");
              }}>{Number(day.slice(-2))}</button>;
          })}
        </div>
        <div className="block-date-month">
          <p aria-live="polite">{selected.length ? selected.length + " selected" : "Select up to 40 dates."}</p>
          {selected.length > 0 && <button type="button" className="text-button" onClick={() => setSelected([])}>Clear selection</button>}
        </div>
      </div>}
      <label>Reason<input name="reason" required maxLength={80} /></label><label>Internal note<textarea name="note" maxLength={200} rows={3} /></label>
      <p>Customers see these dates as unavailable.</p>
      {error && <p role="alert" className="demo-error">{error}</p>}
      <div className="demo-actions"><Link className="secondary-button" href={returnHref}>Cancel</Link>
        <button className="primary-button" disabled={saving}>{saving ? "Saving…" : "Block dates"}</button></div>
    </form>
  </Panel>;
}

