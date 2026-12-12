"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { BusinessCategoryFields, readBusinessCategory } from "./business-category-fields";
import { BusinessVerification } from "./business-verification";
import { amount, bookingPaymentDate, bookingStatusAt, dateLabel, isInactiveBooking, slotInstant, slotLabel, todayInManila } from "./booking-model";
import { workspaceNavigation } from "./business-routes";
import { Inbox } from "./inbox";
import { SiteControls, signOut } from "./site-controls";
import { ownProfile, ProfileAvatar } from "./profile-identity";
import { bookingContact, bookingListing, changeDemo, refreshState, useDemoData, useDemoReady, workspaceBookings } from "./store";
import { Brand, Heading, Icon, Panel } from "./ui";
import { ListingEditor, WorkspaceListings } from "./workspace-listings";
import { readProfilePhoto } from "./listing-photos";
import { BusinessCalendar, useWorkspaceClock } from "./workspace-calendar";
import { Announcements, BusinessReviews, BusinessSettings, BusinessTransactions } from "./workspace-operations";

type Query = Record<string, string>;

export function WorkspaceExperience({ path, query }: { path: string[]; query: Query }) {
  const [section = "overview", child, id] = path;
  const data = useDemoData();
  const { workspaceSettings } = data;
  const ready = useDemoReady();
  const now = useWorkspaceClock();
  const identity = ownProfile(data);
  const businessName = identity.name || "Business workspace";
  const current = workspaceNavigation.find(([value]) => value === section);
  if (section === "onboarding") return <div className="workspace workspace-onboarding">
    <a className="skip-link" href="#workspace-main">Skip to main content</a>
    <header className="workspace-identity"><Brand /><span>For business</span></header>
    <main id="workspace-main" tabIndex={-1}>
      {ready ? <Onboarding key={child} step={child} /> : <p className="demo-loading" role="status">Loading workspace data…</p>}
    </main>
  </div>;
  return <div className="workspace">
    <a className="skip-link" href="#workspace-main">Skip to main content</a>
    <WorkspaceHeader businessName={businessName} />
    <div className="workspace-layout">
      <WorkspaceSidebar section={section} businessName={businessName} photo={identity.photo} city={String(workspaceSettings.city || "")}
        pending={workspaceBookings(data).filter((item) => bookingStatusAt(item, now) === "Booked").length} />
      <main id="workspace-main" tabIndex={-1} className="workspace-main">
        {current && section !== "overview" && section !== "listings" && section !== "transactions" && <div className="workspace-section-heading">
          <Heading title={section === "calendar" && query.block === "1" ? "Block dates" : current[1]} />
          {section === "calendar" && <p>{query.block === "1" ? "Close dates to new reservations." : "Manage appointments, booking requests, and availability."}</p>}
          {section === "settings" && <p>Manage your business profile, verification, and account.</p>}
        </div>}
        {!ready ? <p className="demo-loading" role="status">Loading workspace data…</p> : <>
        {section === "overview" && <Overview now={now} />}
        {section === "listings" && !child && <WorkspaceListings key={query.q} query={query} />}
        {section === "listings" && child && <ListingEditor key={id ?? "new"} id={id} query={query} />}
        {section === "calendar" && <BusinessCalendar query={query} now={now} />}
        {section === "messages" && <Inbox role="business" thread={query.thread} bookingId={query.booking} />}
        {section === "reviews" && <BusinessReviews />}
        {section === "announcements" && <Announcements />}
        {section === "transactions" && <BusinessTransactions now={now} />}
        {section === "settings" && <BusinessSettings key={child} section={child} listingDraft={query.listingDraft} />}
        </>}
      </main>
    </div>
  </div>;
}

function WorkspaceHeader({ businessName }: { businessName: string }) {
  return <header className="workspace-header">
    <form action="/business/listings" method="get" role="search" className="workspace-search">
      <Icon name="search" business /><label className="sr-only" htmlFor="workspace-search">Search business listings</label>
      <input id="workspace-search" name="q" type="search" placeholder="Search listings" />
    </form>
    <div className="demo-actions workspace-account">
      <span>{businessName}</span><SiteControls workspace />
    </div>
  </header>;
}

function WorkspaceSidebar({ section, businessName, photo, city, pending }: {
  section: string; businessName: string; photo: string; city: string; pending: number;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);
  const menu = useId();
  const menuButton = useRef<HTMLButtonElement>(null);
  return <aside className="workspace-sidebar" data-menu-open={expanded || undefined} onKeyDown={(event) => {
    if (event.key === "Escape" && expanded) {
      setExpanded(false);
      menuButton.current?.focus();
    }
  }}>
    <div className="workspace-sidebar-heading">
      <div className="workspace-identity"><Brand /><span>For business</span></div>
      <button ref={menuButton} className="secondary-button workspace-menu-toggle" type="button" aria-expanded={expanded}
        aria-controls={menu} onClick={() => setExpanded(!expanded)}>Workspace menu</button>
    </div>
    <div className="workspace-sidebar-content" id={menu}>
      <div className="workspace-business-card">
        <ProfileAvatar name={businessName} photo={photo} className="workspace-business-avatar" />
        <div><strong>{businessName}</strong><small>{city}</small></div>
      </div>
      <nav aria-label="Business navigation">{workspaceNavigation.map(([value, label, glyph]) => <Link key={value}
        href={value === "overview" ? "/business" : "/business/" + value} aria-current={value === section ? "page" : undefined}
        onClick={() => setExpanded(false)}>
        <Icon name={glyph} business />{label}
        {value === "calendar" && pending > 0 && <span className="workspace-pending-count" aria-label={pending + " pending bookings"}>{pending}</span>}
      </Link>)}</nav>
      <button type="button" className="workspace-switch" onClick={async () => {
        try { await signOut(); router.replace("/sign-in?returnTo=/account/bookings"); router.refresh(); }
        catch { setError("Could not switch accounts. Try again."); }
      }}><Icon name="log-out" business />Switch account</button>
      {error && <p className="demo-error" role="alert">{error}</p>}
    </div>
  </aside>;
}

function Overview({ now }: { now: number }) {
  const data = useDemoData();
  const ownedBookings = workspaceBookings(data);
  const active = ownedBookings.filter((item) => !isInactiveBooking(bookingStatusAt(item, now)));
  const today = todayInManila(new Date(now));
  const paidThisMonth = ownedBookings.filter((item) => item.payment === "paid" && bookingPaymentDate(item).startsWith(today.slice(0, 7)));
  const monthlyRevenue = paidThisMonth.reduce((sum, item) => sum + item.base + item.fee, 0);
  const upcoming = active.filter((item) => (item.status === "Confirmed" || item.status === "Booked") && slotInstant(item.date, item.time).getTime() >= now)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 5);
  const listingIds = new Set(data.listings.filter((entry) => entry.businessId === data.user?.id).map(({ entry }) => entry.id));
  const reviews = data.reviews.filter((item) => listingIds.has(item.listingId));
  const latest = reviews.at(-1);
  const rating = reviews.length ? (reviews.reduce((total, item) => total + item.rating, 0) / reviews.length).toFixed(1) : "—";
  const [days, setDays] = useState(7);
  const base = new Date(today + "T12:00:00Z").getTime();
  const buckets = days === 7 ? 7 : days === 30 ? 6 : 12;
  const period = Math.ceil(days / buckets);
  const dateAt = (offset: number) => new Date(base + offset * 86400000).toISOString().slice(0, 10);
  const values = Array.from({length: buckets}, (_, i) => {
    const end = -period * (buckets - 1 - i);
    const from = dateAt(end - period + 1);
    const to = dateAt(end);
    return { label: dateLabel(to), count: active.filter((item) => item.date >= from && item.date <= to).length };
  });
  const maximum = Math.max(4, ...values.map(({ count }) => count));
  const points = values.map(({count}, i) => [36 + i * 532 / (values.length - 1), 148 - 116 * count / maximum]);
  const coordinates = points.map(([x, y]) => x + "," + y).join(" ");
  const metrics = [
    ["Bookings today", String(active.filter((item) => item.date === today).length), "calendar"],
    ["Revenue this month", amount(monthlyRevenue), "receipt"],
    ["Average rating", rating, "star"],
  ];
  return <div className="workspace-overview">
    <div className="workspace-overview-heading"><div><Heading title="Overview" /><p>See your bookings and business activity.</p></div>
      <Link href="/business/listings/new" className="primary-button">Create listing</Link></div>
    <div className="workspace-metrics">{metrics.map(([label, value, icon]) =>
      <Panel key={label}><div><span><Icon name={icon} business /></span>{label}</div><strong>{value}</strong>
        {icon === "receipt" && paidThisMonth.some((item) => !item.paymentRecordedAt) &&
          <small>Uses the appointment date for older payments.</small>}
      </Panel>)}</div>
    <div className="workspace-overview-grid">
      <Panel className="workspace-chart-panel">
        <div className="workspace-panel-heading"><div><h2>Bookings</h2><p>Reservations by appointment date</p></div>
          <div className="workspace-range" role="group" aria-label="Chart date range">
            {[[7, "7 days"], [30, "30 days"], [360, "12 months"]].map(([range, label]) =>
              <button type="button" key={range} aria-pressed={days === range} onClick={() => setDays(Number(range))}>{label}</button>)}
          </div></div>
        <figure className="workspace-trend">
          <svg viewBox="0 0 590 180" role="img" aria-label="Booking activity; values are listed in the chart details">
            {[0, 1, 2, 3, 4].map((i) => <line key={i} x1="36" x2="568" y1={32 + i*29} y2={32 + i*29} stroke="#e0e9f1" />)}
            <polygon points={"36,148 " + coordinates + " 568,148"} fill="#deedfc" />
            <polyline points={coordinates} fill="none" stroke="#1475ea" strokeWidth="3" strokeLinejoin="round" />
            {points.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3" fill="#fff" stroke="#1475ea" strokeWidth="2" />)}
            <text x="14" y="38" fill="#435c79" fontSize="13">{maximum}</text><text x="18" y="154" fill="#435c79" fontSize="13">0</text>
            <text x="36" y="175" fill="#435c79" fontSize="12">{values[0].label}</text>
            <text x="568" y="175" fill="#435c79" textAnchor="end" fontSize="12">{values[values.length - 1].label}</text>
          </svg>
          <details><summary>Chart details</summary><ol>{values.map(({label,count}) => <li key={label}>{label}: {count}</li>)}</ol></details>
        </figure>
      </Panel>
      <Panel className="workspace-queue">
        <h2>Upcoming bookings</h2><p>{dateLabel(today)}</p>
        {upcoming.length ? <ol>{upcoming.map((item) => <li key={item.id}><time dateTime={item.date + "T" + item.time}>{slotLabel(item.time)}</time>
          <div><Link className="demo-title-link" href={"/business/calendar?" + new URLSearchParams({ date: item.date, open: item.id })}>
            {bookingContact(item.id)?.name || data.profiles[item.ownerId]?.name || "Customer"}</Link>
            <small>{item.serviceName || bookingListing(data, item.listingId)?.services.find(({ id }) => id === item.serviceId)?.name || "Service"}</small>
            {item.date !== today && <small>{dateLabel(item.date)}</small>}</div>
          <span className="status-pill" data-status={item.status}>{item.status === "Booked" ? "Pending" : item.status}</span></li>)}</ol> : <p>No upcoming appointments.</p>}
        <Link href="/business/calendar" className="demo-title-link">View calendar</Link>
      </Panel>
      <Panel className="workspace-latest"><h2>Latest review</h2>
        {latest ? <><strong>{latest.author}</strong><p>{latest.body}</p><span>★ {latest.rating.toFixed(1)}</span></> : <p>No reviews yet.</p>}
        <Link href={latest ? "/business/reviews#review-" + latest.id : "/business/reviews"} className="secondary-button">{latest ? "Reply" : "View reviews"}</Link>
      </Panel>
      <Panel className="workspace-quick"><h2>Quick actions</h2>
        <Link href="/business/listings/new" className="secondary-button">Create listing</Link>
        <Link href="/business/announcements" className="secondary-button">Post announcement</Link>
        <Link href="/business/calendar?block=1" className="secondary-button">Block dates</Link>
        {(!data.onboarding.complete || !data.onboarding.verificationId) && <Link href="/business/onboarding" className="secondary-button">Business setup</Link>}
      </Panel>
    </div>
  </div>;
}

function Onboarding({ step }: { step?: string }) {
  const router = useRouter();
  const { onboarding, workspaceSettings, user } = useDemoData();
  const [infoError, setInfoError] = useState("");
  const [saving, setSaving] = useState(false);
  const logoInput = useRef<HTMLInputElement>(null);
  const [logoName, setLogoName] = useState("");
  const savedPhone = String(workspaceSettings.phone || user?.phone || "");
  const savedAddress = String(workspaceSettings.address ?? "");
  const savedCity = String(workspaceSettings.city ?? "");
  const requestedStage = step === "verification" ? 1 : step === "first-listing" ? 2 : 0;
  const availableStage = onboarding.step > 0 && savedPhone && savedAddress ? (onboarding.verificationId ? onboarding.step : 1) : 0;
  const stage = requestedStage === 2 && !savedCity.trim() ? 0 : Math.min(requestedStage, availableStage);
  const finish = async (href: string) => {
    if (await changeDemo((data) => ({ ...data, onboarding: { ...data.onboarding, complete: true } }))) router.push(href);
  };
  return <Panel className="workspace-onboarding-card">
    <ol className="workspace-onboarding-steps" aria-label="Onboarding progress">{["Business info", "Verification", "First listing"].map((label, index) =>
      <li key={label} aria-current={index === stage ? "step" : undefined} data-complete={index < stage}>
        <span aria-hidden="true">{index < stage ? "✓" : index + 1}</span>{label}</li>)}</ol>
    <div className="workspace-onboarding-heading">
      <p>Step {stage + 1} of 3</p>
      <Heading title={["Tell us about your business", "Verify your business", "Post your first service"][stage]} />
      <p className="workspace-onboarding-description">{["Set up the business profile customers will see.", "Provide your business permit and a valid government ID.", "Add photos, operating hours, and pricing so customers can find your service."][stage]}</p>
    </div>
      {stage === 0 && <form className="demo-form" onSubmit={async (event) => {
        event.preventDefault();
        if (saving) return;
        const fields = new FormData(event.currentTarget);
        const name = String(fields.get("name") ?? "").trim();
        const phone = String(fields.get("phone") ?? "").trim();
        const address = String(fields.get("address") ?? "").trim();
        const city = String(fields.get("city") ?? "").trim();
        const category = readBusinessCategory(fields);
        if (!name || !category || !address || !city) { setInfoError("Enter your business name, category, address, and city."); return; }
        if (!/^\+?[\d() -]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g, ""))) {
          setInfoError("Enter a valid contact number with 7 to 15 digits.");
          return;
        }
        setInfoError("");
        setSaving(true);
        try {
          const logo = await readProfilePhoto(fields, "logo");
          if (await changeDemo((data) => ({ ...data, onboarding: { ...data.onboarding, step: Math.max(1, data.onboarding.step), name, ...category },
            workspaceSettings: { ...data.workspaceSettings, name, ...category, address, city, phone, ...(logo !== undefined && { logo }) } }))) {
            router.push(onboarding.step === 2 && onboarding.verificationId ? "/business/onboarding/first-listing" : "/business/onboarding/verification");
          }
        } catch {
          setInfoError("Could not prepare the business logo. Choose a JPG, PNG or WebP image up to 5 MB.");
        } finally { setSaving(false); }
      }}>
        <label>Business name<input name="name" required maxLength={80} defaultValue={String(workspaceSettings.name || onboarding.name)} /></label>
        <div className="workspace-onboarding-fields">
          <BusinessCategoryFields initialCategory={String(workspaceSettings.category || onboarding.category)}
            initialCustomCategory={String(workspaceSettings.customCategory || onboarding.customCategory || "")} />
          <label>Contact Number<input name="phone" type="tel" autoComplete="tel" maxLength={24} defaultValue={savedPhone} required /></label>
        </div>
        <div className="workspace-onboarding-fields">
          <label>Business Address<input name="address" autoComplete="street-address" defaultValue={savedAddress} maxLength={120} required /></label>
          <label>City<input name="city" autoComplete="address-level2" defaultValue={savedCity} maxLength={80} required /></label>
        </div>
        <div className="workspace-logo-upload">
          <input className="sr-only" name="logo" type="file" ref={logoInput} tabIndex={-1} aria-label="Business logo"
            accept="image/jpeg,image/png,image/webp" onChange={(event) => setLogoName(event.target.files?.[0]?.name ?? "")} />
          <button type="button" className="secondary-button" onClick={() => logoInput.current?.click()} disabled={saving}>
            <Icon name="upload" business />Upload business logo
          </button>
          <small aria-live="polite">{logoName || (workspaceSettings.logo ? "Logo saved" : "Optional")}</small>
        </div>
        {infoError && <p className="demo-error" role="alert">{infoError}</p>}
        <div className="workspace-onboarding-actions"><button className="primary-button" disabled={saving}>{saving ? "Saving…" : "Continue"}</button></div>
      </form>}
      {stage === 1 && <BusinessVerification submissionId={onboarding.verificationId}
        onSave={() => refreshState(false, true)}
        onRemove={() => refreshState(false, true)}
        onContinue={async () => {
          await refreshState(false, true);
          if (await changeDemo((data) => ({ ...data, onboarding: { ...data.onboarding, step: 2 } }))) router.push("/business/onboarding/first-listing");
        }} />}
      {stage === 2 && <div className="demo-stack">
        <div className="workspace-onboarding-option"><Icon name="layers" business /><h2>Create a listing</h2><p>Add the services customers can find and reserve.</p></div>
        <div className="workspace-onboarding-actions">
          <button className="secondary-button" onClick={() => finish("/business")}>Skip for now</button>
          <button className="primary-button" onClick={() => finish("/business/listings/new")}>Create first listing</button>
        </div>
      </div>}
  </Panel>;
}

