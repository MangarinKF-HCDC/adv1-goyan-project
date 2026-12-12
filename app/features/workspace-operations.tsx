"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authRequest } from "./auth-experience";
import { BusinessCategoryFields, readBusinessCategory } from "./business-category-fields";
import { amount, bookingPaymentDate, bookingStatusAt, dateLabel, isInactiveBooking, isTime, todayInManila } from "./booking-model";
import { businessSettingsSections } from "./business-routes";
import { signOut } from "./site-controls";
import { bookingListing, changeDemo, useDemoData, workspaceBookings, type Announcement } from "./store";
import { Empty, Heading, Icon, Modal, Panel, Tabs } from "./ui";
import { businessHours, businessWeekdays, defaultListingPolicy } from "./workspace-profile";
import { verificationDocuments } from "./business-verification-storage";
import { readProfilePhoto } from "./listing-photos";

export function BusinessReviews() {
  const data = useDemoData();
  const [rating, setRating] = useState("");
  const [unanswered, setUnanswered] = useState(false);
  const [alert, setAlert] = useState("");
  const [sendingReply, setSendingReply] = useState("");
  const ids = new Set(data.listings.filter((item) => item.businessId === data.user?.id).map((item) => item.entry.id));
  const all = data.reviews.filter((item) => ids.has(item.listingId));
  const shown = all.filter((item) => (!rating || item.rating === Number(rating)) && (!unanswered || !item.reply));

  return <div className="workspace-review-layout">
    <Panel className="workspace-review-summary">
      <h2>Review summary</h2><p>All published reviews</p>
      <div className="workspace-rating">
        <div><strong>{all.length ? (all.reduce((sum, item) => sum + item.rating, 0) / all.length).toFixed(1) : "—"}</strong>
          <p aria-hidden="true">★★★★★</p><small>{all.length} reviews</small></div>
        <ul className="ratings-distribution">{[5, 4, 3, 2, 1].map((stars) =>
          <li key={stars}><span>{stars} ★</span><meter aria-label={stars + "-star reviews"} min={0} max={Math.max(1, all.length)} value={all.filter((item) => item.rating === stars).length} /></li>)}</ul>
      </div>
    </Panel>
    <div className="demo-stack">
      <Panel className="workspace-review-filters">
        <label className="demo-field">Rating<select value={rating} onChange={(event) => setRating(event.target.value)}><option value="">All ratings</option>
          {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} stars</option>)}</select></label>
        <label className="workspace-editor-toggle"><span>Unanswered only</span><input type="checkbox" role="switch" checked={unanswered} onChange={(event) => setUnanswered(event.target.checked)} /></label>
      </Panel>
      {alert && <p className="workspace-feedback" role="status">{alert}</p>}
      {!shown.length ? <Panel><Empty title="No matching reviews" /></Panel> : shown.map((item) => <article id={"review-" + item.id} key={item.id}>
        <Panel className="workspace-review-card">
        <header><span className="inbox-avatar" aria-hidden="true">{item.author.split(" ").map((word) => word[0]).slice(0, 2).join("")}</span>
          <div><h3>{item.author}</h3><p>{bookingListing(data, item.listingId)?.name ?? "Customer review"}</p></div>
          <span className="status-pill">★ {item.rating.toFixed(1)}</span></header>
        <p>{item.body}</p>
        {item.reply ? <div className="review-reply"><strong>Business reply</strong><p>{item.reply}</p></div> :
          <form className="demo-form" onSubmit={async (event) => {
            event.preventDefault();
            const reply = String(new FormData(event.currentTarget).get("reply")).trim();
            if (!reply || sendingReply) return;
            setSendingReply(item.id); setAlert("");
            try {
              if (await changeDemo((state) => ({ ...state, reviews: state.reviews.map((entry) => entry.id === item.id ? { ...entry, reply } : entry) }))) setAlert("Reply sent.");
              else setAlert("The reply could not be sent. Try again.");
            } finally { setSendingReply(""); }
          }}>
            <label>Public reply<textarea name="reply" placeholder="Write a public reply." required maxLength={500} rows={2} disabled={Boolean(sendingReply)} /></label>
            <button className="primary-button" disabled={Boolean(sendingReply)}>{sendingReply === item.id ? "Sending…" : "Post reply"}</button>
          </form>}
        <button type="button" className="text-button" disabled={Boolean(item.reported) || Boolean(sendingReply)} onClick={async () => {
          if (await changeDemo((state) => ({ ...state, reviews: state.reviews.map((entry) => entry.id === item.id ? { ...entry, reported: true, report: true } : entry) }))) setAlert("Review reported.");
        }}>{item.reported ? "Reported" : "Report review"}</button>
        </Panel>
      </article>)}
    </div>
  </div>;
}

const blankAnnouncement: Announcement = { id: "", title: "", body: "", audience: "All followers", date: "", status: "Draft" };
export function Announcements() {
  const { announcements, workspaceSettings, onboarding, user } = useDemoData();
  const name = String(workspaceSettings.name || onboarding.name || user?.name || "Your business");
  const own = announcements.filter((item) => item.businessId === user?.id);
  const [draft, setDraft] = useState(blankAnnouncement);
  const [result, setResult] = useState("");
  async function save(status: Announcement["status"]) {
    const title = draft.title.trim();
    const body = draft.body.trim();
    if (!title || !body) { setResult("Enter a title and announcement text."); return; }
    const date = draft.date;
    if (status !== "Draft" && date && date < todayInManila()) { setResult("Choose today or a future date."); return; }
    const next: Announcement = { ...draft, id: draft.id || crypto.randomUUID(), businessId: user?.id, title, body,
      status: status === "Draft" ? "Draft" : date > todayInManila() ? "Scheduled" : "Published" };
    if (!await changeDemo((state) => ({ ...state, announcements: [next, ...state.announcements.filter((item) => item.id !== next.id)] }))) return;
    setDraft(blankAnnouncement);
    setResult(next.status === "Draft" ? "Draft saved." : next.status === "Scheduled" ? "Announcement scheduled." : "Announcement published.");
  }
  return <div className="workspace-announcements">
      <Panel className="workspace-announcement-form"><h2>{draft.id ? "Edit announcement" : "New announcement"}</h2>
        <form className="demo-form" onSubmit={(event) => { event.preventDefault(); save("Published"); }}>
          <label>Title<input name="title" required value={draft.title} maxLength={100} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
          <label>Announcement<textarea name="body" required value={draft.body} rows={4} maxLength={600} onChange={(event) => setDraft({ ...draft, body: event.target.value })} /></label>
          <div className="demo-fields"><label>Audience<select value={draft.audience} onChange={(event) => setDraft({ ...draft, audience: event.target.value })}>
            <option>All followers</option><option>Recent customers</option></select></label>
          <label>Schedule date (optional)<input type="date" min={todayInManila()} value={draft.date} onChange={(event) => setDraft({ ...draft, date: event.target.value })} /></label></div>
          {result && <p role="status">{result}</p>}
          <div className="demo-actions"><button type="button" className="secondary-button" onClick={() => save("Draft")}>Save draft</button>
            <button className="primary-button">{draft.date && draft.date > todayInManila() ? "Schedule" : "Publish"}</button></div>
        </form>
      </Panel>
      <div className="demo-stack"><Panel className="demo-stack"><h2>Preview</h2>
      <div className="workspace-announcement-preview"><header><span className="inbox-avatar" aria-hidden="true">{name.split(" ").slice(0, 2).map((word) => word[0]).join("")}</span><div><strong>{name}</strong><p>{draft.audience}</p></div></header>
        <h3>{draft.title || "Announcement title"}</h3><p>{draft.body || "Your announcement appears here as you type."}</p></div>
    </Panel>
    <Panel className="demo-stack"><h2>Your announcements</h2>
      {own.map((item) => <article className="demo-row-card" key={item.id}>
        <div><span className="status-pill" data-status={item.status}>{item.status}</span><h3>{item.title}</h3><p>{item.body}</p>
          {item.date && <p>{dateLabel(item.date)}</p>}</div>
        <div className="demo-actions"><button className="secondary-button" onClick={() => { setDraft(item); setResult(""); }}>Edit</button>
          <Modal label="Delete" title="Delete announcement" className="text-button">
            {(close) => <div className="demo-stack"><p>Remove {item.title}?</p><div className="demo-actions">
              <button className="secondary-button" onClick={close}>Keep announcement</button>
              <button className="danger-button" onClick={async () => {
                if (!await changeDemo((state) => ({ ...state, announcements: state.announcements.filter((entry) => entry.id !== item.id) }))) return;
                if (draft.id === item.id) setDraft(blankAnnouncement);
                close();
              }}>Delete announcement</button>
            </div></div>}
          </Modal></div>
      </article>)}
      {!own.length && <Empty title="No announcements yet" />}
    </Panel></div>
  </div>;
}

export function BusinessTransactions({ now }: { now: number }) {
  const data = useDemoData();
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const records = workspaceBookings(data).filter((item) => !isInactiveBooking(bookingStatusAt(item, now)) || item.payment === "paid")
    .map((item) => ({
      id: item.id, appointmentDate: item.date, date: item.payment === "paid" ? bookingPaymentDate(item) : item.date,
      recordedPayment: item.payment === "paid" && Boolean(item.paymentRecordedAt),
      customer: item.customerRemoved ? "Former customer" : data.bookingContacts[item.id]?.name ?? data.profiles[item.ownerId]?.name ?? "Customer",
      service: item.serviceName ?? bookingListing(data, item.listingId)?.services.find(({ id }) => id === item.serviceId)?.name ?? "Service",
      gross: item.base + item.fee, fee: item.fee, net: item.base,
      status: item.payment === "paid" ? "Paid" : "Due at venue",
    })).sort((a, b) => b.date.localeCompare(a.date));
  const totals = Object.fromEntries(["Paid", "Due at venue"].map((value) =>
    [value, amount(records.filter((item) => item.status === value).reduce((sum, item) => sum + item.gross, 0))]));
  const invalidRange = Boolean(from && to && to < from);
  const filtered = invalidRange ? [] : records.filter((item) => (!status || item.status === status) && (!from || item.date >= from) && (!to || item.date <= to));
  const pages = Math.max(1, Math.ceil(filtered.length / 8));
  const activePage = Math.min(page, pages);
  const fields = ["Date", "Reference", "Customer", "Service", "Gross", "Fee", "Net", "Status"];
  function csvCell(value: string | number) {
    const text = typeof value === "string" && /^[=+\-@\t\r]/.test(value) ? "'" + value : String(value);
    return '"' + text.replaceAll('"', '""') + '"';
  }
  const csv = [[...fields, "Appointment date", "Date basis"], ...filtered.map((item) => [
    item.date, item.id, item.customer, item.service, item.gross / 100, item.fee / 100, item.net / 100, item.status,
    item.appointmentDate, item.recordedPayment ? "Payment recorded" : "Appointment",
  ])]
    .map((row) => row.map(csvCell).join(",")).join("\r\n");
  return <div className="workspace-transactions demo-stack">
    <Heading title="Transactions">{invalidRange ? <button className="secondary-button" disabled>Export CSV</button> :
      <a className="secondary-button" href={"data:text/csv;charset=utf-8," + encodeURIComponent(csv)} download="goyan-transactions.csv">Export CSV</a>}</Heading>
    <div className="workspace-metrics">{[["Paid", "Total received", "receipt"], ["Due at venue", "Due at venue", "clock"]].map(([key, label, glyph]) =>
      <Panel key={key}><div><span><Icon name={glyph} business /></span><p>{label}</p></div><strong>{totals[key]}</strong></Panel>)}</div>
    <Panel className="demo-stack">
      <div className="demo-filter-row">
        <label className="demo-field">From<input type="date" value={from} onChange={(event) => { setFrom(event.target.value); setPage(1); }} /></label>
        <label className="demo-field">Through<input type="date" min={from} value={to} onChange={(event) => { setTo(event.target.value); setPage(1); }} /></label>
        <label className="demo-field">Status<select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
          {["", "Paid", "Due at venue"].map((value) => <option key={value} value={value}>{value || "All statuses"}</option>)}</select></label>
      </div>
      <p>Dates use the recorded payment day when available and the appointment day for unpaid or older records.</p>
      {invalidRange && <p role="alert" className="demo-error">The end date must be on or after the start date.</p>}</Panel><Panel className="demo-stack">
      {!filtered.length ? <Empty title="No matching transactions" /> : <div className="demo-table-scroll"><table className="demo-table workspace-data-table">
        <thead><tr>{fields.map((label) => <th key={label} scope="col">{label}</th>)}<th scope="col">Receipt</th></tr></thead>
        <tbody>{filtered.slice((activePage - 1) * 8, activePage * 8).map((item) => <tr key={item.id}>
          <td>{dateLabel(item.date)}<small className="workspace-transaction-date">{item.recordedPayment ? "Payment recorded" : "Appointment"}</small></td>
          <th scope="row">{item.id}</th><td>{item.customer}</td><td>{item.service}</td>
          <td>{amount(item.gross)}</td><td>{amount(item.fee)}</td><td>{amount(item.net)}</td><td><span className="status-pill" data-status={item.status}>{item.status}</span></td>
          <td>{item.recordedPayment ? <a className="secondary-button" href={"/api/receipts/" + encodeURIComponent(item.id)}>Download PDF</a> : "—"}</td>
        </tr>)}</tbody>
      </table></div>}
      <div className="demo-actions"><button className="secondary-button" disabled={activePage === 1} onClick={() => setPage(activePage - 1)}>Previous</button>
        <span>Page {activePage} of {pages}</span><button className="secondary-button" disabled={activePage === pages} onClick={() => setPage(activePage + 1)}>Next</button></div>
    </Panel>
  </div>;
}

const labels: Record<string, string> = { profile: "Business profile", hours: "Hours and contact", policies: "Policies", verification: "Verification", team: "Workspace access", payout: "Payments", security: "Security" };
const verificationStatus = { submitted: "Awaiting review", approved: "Verified", rejected: "Resubmission required" };

export function BusinessSettings({ section = "profile", listingDraft }: { section?: string; listingDraft?: string }) {
  const { workspaceSettings, onboarding, user, listingDrafts } = useDemoData();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const name = String(workspaceSettings.name ?? onboarding.name);
  const category = String(workspaceSettings.category ?? onboarding.category);
  const customCategory = String(workspaceSettings.customCategory ?? onboarding.customCategory ?? "");
  const schedule = businessHours(workspaceSettings.publicHours);
  const policy = defaultListingPolicy(workspaceSettings);
  const activeDraft = ["profile", "policies"].includes(section) &&
    listingDrafts.find((item) => item.id === listingDraft && item.businessId === user?.id);
  const draftLink = activeDraft ? "/business/listings/edit/" + encodeURIComponent(activeDraft.id) : "";

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const field = (key: string) => String(fields.get(key) ?? "").trim();
    const changes: Record<string, string | boolean> = {};
    setStatus("");
    setError("");
    if (section === "profile") {
      const businessCategory = readBusinessCategory(fields);
      if (!field("name") || !field("city") || !businessCategory) {
        setError("Enter a business name, a category, and a location."); return;
      }
      for (const key of ["name", "description", "city"]) changes[key] = field(key);
      Object.assign(changes, businessCategory);
      setSaving(true);
      try {
        for (const key of ["logo", "cover"]) {
          const src = await readProfilePhoto(fields, key);
          if (src !== undefined) changes[key] = src;
        }
      } catch {
        setError("Could not prepare the image. Choose a JPG, PNG or WebP image up to 5 MB.");
        setSaving(false);
        return;
      }
    }
    if (section === "hours") {
      if (!field("address") || (field("phone") && !/^\+?[\d()\s-]{7,24}$/.test(field("phone")))) {
        setError("Enter an address and a valid phone number."); return;
      }
      const entries = businessWeekdays.map(([day]) => {
        const open = fields.has("open-" + day);
        return [day, { open, start: field("start-" + day) || schedule[day].start, end: field("end-" + day) || schedule[day].end }] as const;
      });
      if (entries.some(([, day]) => day.open && (!isTime(day.start) || !isTime(day.end) || day.end <= day.start))) {
        setError("Closing time must be after opening time on each open day."); return;
      }
      for (const key of ["address", "phone", "businessEmail"]) changes[key] = field(key);
      changes.publicHours = JSON.stringify(Object.fromEntries(entries));
    }
    if (section === "policies") {
      const hours = field("defaultCancellationHours");
      if (hours && (!/^\d+$/.test(hours) || Number(hours) > 720)) {
        setError("Enter a whole number from 0 to 720 for the cancellation notice."); return;
      }
      changes.defaultCancellation = field("defaultCancellation");
      changes.defaultCancellationHours = hours ? String(Number(hours)) : "";
      changes.defaultInstructions = field("defaultInstructions");
    }
    if (section === "security") {
      const password = fields.get("newPassword");
      if (password !== fields.get("confirmation")) { setError("Your passwords do not match."); return; }
      try {
        await authRequest("change-password", { currentPassword: fields.get("currentPassword"), password });
        form.reset();
        setStatus("Password changed.");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not change your password.");
      }
      return;
    }
    setSaving(true);
    try {
      if (await changeDemo((data) => ({ ...data, workspaceSettings: { ...data.workspaceSettings, ...changes } }))) {
        if (draftLink) { router.push(draftLink); return; }
        form.reset();
        setStatus("Changes saved.");
      }
    } finally { setSaving(false); }
  }

  return <div className="demo-settings-layout workspace-settings">
    <Panel className="workspace-settings-navigation"><h2>Business settings</h2><Tabs current={section} label="Business settings sections" items={businessSettingsSections.map((value) =>
      ({ value, label: labels[value], href: "/business/settings/" + value }))} /></Panel>
    <Panel className="demo-stack workspace-settings-content">
      <div className="workspace-settings-heading"><h2>{labels[section]}</h2></div>
      {["profile", "hours", "policies", "security"].includes(section) && <form className="demo-form" onSubmit={save}>
        {section === "profile" && <>
          <label>Business name<input name="name" defaultValue={name} required maxLength={80} /></label>
          <label>Business description<textarea name="description" defaultValue={String(workspaceSettings.description ?? "")} rows={4} maxLength={600} /></label>
          <div className="demo-fields">{[["logo", "Business logo"], ["cover", "Cover image"]].map(([key, title]) => <div className="demo-stack" key={key}>
            <label>{title}<input name={key} type="file" accept="image/jpeg,image/png,image/webp" /></label>
            {workspaceSettings[key] && <label className="demo-check"><input name={"remove-" + key} type="checkbox" />Remove current image</label>}
          </div>)}</div>
          <div className="demo-fields">
            <BusinessCategoryFields key={category + ":" + customCategory} initialCategory={category} initialCustomCategory={customCategory} />
            <label>City<input name="city" autoComplete="address-level2" required maxLength={80} defaultValue={String(workspaceSettings.city ?? "")} /></label>
          </div>
        </>}
        {section === "hours" && <>
          <div className="demo-fields">
            <label>Contact Number<input name="phone" type="tel" defaultValue={String(workspaceSettings.phone ?? "")} maxLength={24} /></label>
            <label>Business email<input name="businessEmail" type="email" defaultValue={String(workspaceSettings.businessEmail ?? "")} maxLength={120} /></label>
          </div>
          <label>Business Address<input name="address" defaultValue={String(workspaceSettings.address ?? "")} required maxLength={120} /></label>
          <BusinessHoursFields schedule={schedule} />
        </>}
        {section === "policies" && <>
          <p>Import these defaults when editing a listing.</p>
          <label>Cancellation notice in hours (optional)
            <input name="defaultCancellationHours" type="number" min={0} max={720} step={1} defaultValue={policy.cancellationHours ?? ""}
              aria-describedby="workspace-default-cancellation-help" />
            <small id="workspace-default-cancellation-help">Leave blank to allow cancellation until the appointment starts.</small>
          </label>
          <label>Cancellation details<textarea name="defaultCancellation" defaultValue={policy.cancellation} maxLength={300} rows={3} /></label>
          <label>Customer instructions<textarea name="defaultInstructions" defaultValue={policy.instructions} maxLength={300} rows={3} /></label>
        </>}
        {section === "security" && <>
          <label>Current password<input name="currentPassword" type="password" autoComplete="current-password" required /></label>
          <div className="demo-fields">
            <label>New password<input name="newPassword" type="password" minLength={8} autoComplete="new-password" required /></label>
            <label>Confirm password<input name="confirmation" type="password" minLength={8} autoComplete="new-password" required /></label>
          </div>
        </>}
        {error && <p className="demo-error" role="alert">{error}</p>}
        {draftLink ? <div className="demo-actions">
          <Link className="secondary-button" href={draftLink}>Return to saved draft</Link>
          <button className="primary-button" disabled={saving}>{saving ? "Saving…" : "Save and return to listing"}</button>
        </div> : <button className="primary-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>}
      </form>}
      {section === "payout" && <div className="workspace-settings-callout"><Icon name="receipt" business /><div>
        <h3>Pay at venue</h3><p>Customers pay your business directly at the venue.</p><Link href="/business/transactions">View transactions</Link>
      </div></div>}
      {section === "verification" && <>
        <div className="workspace-settings-callout"><Icon name="shield" business />
          <div><h3>Verification status</h3>
            <p className="status-pill">{onboarding.verificationStatus ? verificationStatus[onboarding.verificationStatus] : "Documents required"}</p>
            <p>Your files are stored privately for verification.</p>
          </div>
        </div>
        {verificationDocuments.map(([field, label]) => <div className="workspace-settings-callout" key={field}>
          <Icon name={onboarding.verificationId ? "check" : "upload"} business /><div>
            <h3>{label}</h3><p>{onboarding.verificationId ? "Uploaded" : "Awaiting document"}</p>
          </div>
        </div>)}
        <Link className="secondary-button" href="/business/onboarding/verification">{onboarding.verificationId ? "Manage documents" : "Add documents"}</Link>
      </>}
      {section === "team" && user && <div className="workspace-settings-callout"><Icon name="people" business /><div>
        <h3>{user.name}</h3><p>{user.email} · Owner</p>
      </div></div>}
      {section === "security" && <div className="demo-row-card"><div><h3>Active session</h3><p>This browser</p></div>
        <button className="secondary-button" onClick={async () => {
          try { await signOut(); router.replace("/sign-in"); router.refresh(); }
          catch { setStatus("Could not end session."); }
        }}>End session</button></div>}
      {status && <p role="status">{status}</p>}
    </Panel>
  </div>;
}

function BusinessHoursFields({ schedule }: { schedule: ReturnType<typeof businessHours> }) {
  const [open, setOpen] = useState(() => Object.fromEntries(businessWeekdays.map(([day]) => [day, schedule[day].open])));
  return <fieldset className="workspace-hours">
    <legend>Weekly hours <small>· Philippine time</small></legend>
    {businessWeekdays.map(([day, label]) => <div className="workspace-hours-row" key={day}>
      <label className="workspace-settings-switch">
        <span>{label}</span><input name={"open-" + day} type="checkbox" role="switch" aria-label={label + " open"}
          checked={open[day]} onChange={(event) => setOpen({ ...open, [day]: event.target.checked })} />
      </label>
      <div className="workspace-hours-times" hidden={!open[day]}>
        <input name={"start-" + day} type="time" aria-label={label + " opening time"} disabled={!open[day]} required defaultValue={schedule[day].start} />
        <span aria-hidden="true">–</span>
        <input name={"end-" + day} type="time" aria-label={label + " closing time"} disabled={!open[day]} required defaultValue={schedule[day].end} />
      </div>
      {!open[day] && <p>Closed</p>}
    </div>)}
  </fieldset>;
}

