"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import type { CategoryId, Listing, ServiceOption } from "../data/listing-types";
import { initialSearch, searchHref } from "../discovery/catalog";
import { isTime } from "./booking-model";
import { listingSteps } from "./business-routes";
import { businessListingProfile, defaultListingPolicy, listingPriceLabel } from "./workspace-profile";
import { changeDemo, getDemoData, useDemoData, type WorkspaceListing } from "./store";
import { Empty, Heading, Icon, Modal, Panel } from "./ui";
import { ListingPhotos, type ListingPhoto } from "./listing-photos";
import "./workspace-listing-glass.css";

type Query = Record<string, string>;
type Draft = {
  name: string; category: CategoryId; description: string; summary?: string; city: string; services: ServiceOption[];
  capacity: number; times: string; closedDays: number[]; attributes: Record<string, string>;
  photos?: ListingPhoto[]; stage?: typeof listingSteps[number];
  showAsFilter: boolean; cancellation: string; cancellationHours?: number; instructions: string; offer?: string; custom: { name: string; type: string }[]; step: number;
};
export type ListingDraft = { id: string; businessId: string; draft: Draft };

const statuses = ["all", "Published", "Draft", "Paused"] as const;

function blankDraft(category: CategoryId, city = ""): Draft {
  return { name: "", category, description: "", city, services: [{ id: "option-1", name: "", price: 0, duration: 45 }],
    capacity: 1, times: "09:00, 10:30, 13:00, 14:30", closedDays: [0], attributes: {}, showAsFilter: true,
    cancellation: "", instructions: "", custom: [], step: 0 };
}

function fromEntry(entry: Listing): Draft {
  return { ...blankDraft(entry.categoryId), name: entry.name, description: entry.description, summary: entry.summary, city: entry.city,
    services: entry.services, capacity: entry.capacity, times: entry.times.join(", "), attributes: entry.attributes,
    photos: [{ src: entry.image, alt: entry.imageAlt }, ...(entry.gallery ?? [])],
    closedDays: entry.closedDays, showAsFilter: entry.filterable !== false, custom: entry.customFields ?? [],
    cancellation: entry.policies?.cancellation ?? "", cancellationHours: entry.policies?.cancellationHours,
    instructions: entry.policies?.instructions ?? "", offer: entry.offer };
}

export function WorkspaceListings({ query }: { query: Query }) {
  const data = useDemoData();
  const workspaceId = data.user?.id;
  const status = statuses.find((value) => value.toLowerCase() === query.status?.toLowerCase()) ?? "all";
  const [search, setSearch] = useState(query.q ?? "");
  const owned = data.listings.filter((item) => item.businessId === workspaceId && item.status !== "Removed");
  const drafts = data.listingDrafts.filter((item) => item.businessId === workspaceId);
  const published = query.published && owned.find((item) => item.entry.id === query.published && item.status === "Published");
  const updated = query.updated && owned.find((item) => item.entry.id === query.updated);
  const records = [
    ...owned.map((item) => ({ id: item.entry.id, name: item.entry.name, category: item.entry.category, state: item.status })),
    ...drafts.filter((item) => !owned.some((entry) => entry.entry.id === item.id)).map((item) => ({
      id: item.id, name: item.draft.name || "Untitled listing", category: businessListingProfile(data.workspaceSettings, data.onboarding).category, state: "Draft",
    })),
  ];
  const results = records.filter((item) =>
    (status === "all" || status === item.state) && item.name.toLowerCase().includes(search.trim().toLowerCase()));

  if (published) return <div className="workspace-published">
    <Heading title="Listing published" />
    <Panel className="demo-stack">
      <span className="workspace-publish-icon"><Icon name="check" business /></span>
      <h2>{published.entry.name} is live</h2><p>Customers can find and reserve it from Search.</p>
      <div className="demo-actions"><Link className="secondary-button" href="/business/listings">Back to listings</Link>
        <Link className="primary-button" href={searchHref({ ...initialSearch, category: published.entry.categoryId, q: published.entry.name })}>View it in Search</Link></div>
    </Panel>
  </div>;
  return <section className="workspace-listings demo-stack">
    <Heading title="Listings"><Link className="primary-button" href="/business/listings/new">Create listing</Link></Heading>
    {updated && <p className="workspace-feedback" role="status">{updated.entry.name} was updated. Status is {updated.status.toLowerCase()}.</p>}
    <div className="workspace-listing-controls">
      <nav className="workspace-status-filter" aria-label="Listing status">
        {statuses.map((value) => <Link key={value} aria-current={status === value ? "page" : undefined}
          href={"/business/listings?" + new URLSearchParams({ status: value.toLowerCase(), ...(search.trim() && { q: search.trim() }) })}>
          {value === "all" ? "All" : value}
        </Link>)}
      </nav>
      <label className="demo-field"><span className="sr-only">Search listings</span><input type="search" placeholder="Search listings"
        value={search} onChange={(event) => setSearch(event.target.value)} /></label>
    </div>
    <Panel className="workspace-listing-panel">
      {!results.length ? <Empty title={!records.length ? "Post your first service" : "No matching listings"}>
        <Icon name="layers" business /><p>Add a listing so customers can find and reserve it.</p>
        <Link className="primary-button" href="/business/listings/new">Create listing</Link></Empty> :
        <div className="demo-table-scroll"><table className="demo-table workspace-data-table">
          <thead><tr>{["Service", "Category", "Price", "Rating", "Status", "Actions"].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{results.map((item) => {
            const listing = owned.find((record) => record.entry.id === item.id);
            return <tr key={item.id}><th scope="row"><span className="workspace-listing-name">
              {listing ? <Image src={listing.entry.image} alt="" width={58} height={45} unoptimized /> : <Icon name="image" business />}
              <span><strong>{item.name}</strong><small>{listing?.entry.city ?? "Draft listing"}</small></span>
            </span></th><td>{item.category}</td><td>{listing ? listing.entry.priceLabel : "—"}</td>
              <td>{listing?.entry.rating ? "★ " + listing.entry.rating.toFixed(1) : "—"}</td>
              <td><span className="status-pill" data-status={item.state}>{item.state}</span></td>
              <td><div className="demo-actions workspace-listing-actions">
                <Link className="secondary-button" href={"/business/listings/edit/" + item.id}>{drafts.some(({ id }) => id === item.id) ? "Continue draft" : "Edit"}</Link>
                {listing && <button className="secondary-button" onClick={() => {
                  const next: WorkspaceListing & { statusOnly: true } = {
                    ...listing, status: item.state === "Published" ? "Paused" : "Published", statusOnly: true,
                  };
                  changeDemo((state) => ({ ...state, listings: [...state.listings.filter((record) => record.entry.id !== item.id), next] }));
                }}>{item.state === "Published" ? "Pause" : "Resume"}</button>}
                <Modal title="Delete listing" label="Delete" className="secondary-button listing-delete">
                  {(close) => <div className="demo-stack"><p>Remove {item.name} from Search and your listings?</p><div className="demo-actions">
                    <button className="secondary-button" onClick={close}>Keep listing</button><button className="danger-button" onClick={async () => {
                      const removed = await changeDemo((state) => ({
                        ...state, listings: state.listings.map((record) =>
                          record.businessId === workspaceId && record.entry.id === item.id ? { ...record, status: "Removed", statusOnly: true } : record),
                        listingDrafts: state.listingDrafts.filter((draft) => draft.businessId !== workspaceId || draft.id !== item.id),
                      }));
                      if (removed) close();
                    }}>Delete listing</button></div></div>}
                </Modal>
              </div></td></tr>;
          })}</tbody>
        </table></div>}
    </Panel>
  </section>;
}

export function ListingEditor({ id, query }: { id?: string; query: Query }) {
  const data = useDemoData();
  const workspaceId = data.user?.id ?? "";
  const saved = data.listingDrafts.find((item) => item.id === id && item.businessId === workspaceId);
  const record = data.listings.find((item) => item.businessId === workspaceId && item.entry.id === id && item.status !== "Removed");
  const entry = record?.entry;
  const profile = businessListingProfile(data.workspaceSettings, data.onboarding, entry ?? saved?.draft);
  return <ListingForm key={saved?.id ?? entry?.id ?? id ?? "new"} id={id} workspaceId={workspaceId}
    initial={saved?.draft ?? (entry ? fromEntry(entry) : blankDraft(profile.categoryId, profile.city))}
    profile={profile} policy={defaultListingPolicy(data.workspaceSettings)}
    existing={record} query={query} missing={Boolean(id && !saved && !entry)} />;
}

function ListingForm({ id, initial, existing, query, missing, workspaceId, profile, policy }: {
  id?: string; initial: Draft; existing?: WorkspaceListing; query: Query; missing: boolean; workspaceId: string;
  profile: ReturnType<typeof businessListingProfile>; policy: ReturnType<typeof defaultListingPolicy>;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const draftId = useRef(id || "");
  const publishing = useRef(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(query.saved === "1" ? "Draft saved." : "");
  const [saving, setSaving] = useState(false);
  const requestedStep = listingSteps.findIndex((label) => label.toLowerCase() === query.step);
  const savedStep = initial.stage ? listingSteps.indexOf(initial.stage) : initial.step >= 4 ? Math.max(4, initial.step - 1) : initial.step;
  const [step, setStep] = useState(requestedStep >= 0 ? requestedStep : Math.max(0, Math.min(savedStep, listingSteps.length - 1)));
  const stage = listingSteps[step];
  const preview = toListing(draft, id || "preview", workspaceId, profile, existing?.entry);
  const finalStepLabel = existing ? "Review changes" : "Publish";

  function patch<K extends keyof Draft>(name: K, value: Draft[K]) {
    setDraft((state) => ({ ...state, [name]: value }));
    setError("");
    setSaved("");
  }

  async function serialize(nextStep: number, { announce = false, openEditor = true } = {}) {
    const nextKey = draftId.current ||= crypto.randomUUID();
    setSaving(true);
    try {
      const stored = await changeDemo((state) => ({
        ...state, listingDrafts: [...state.listingDrafts.filter((item) => item.id !== nextKey),
          { businessId: workspaceId, id: nextKey, draft: { ...draft, category: profile.categoryId, city: profile.city, step: nextStep, stage: listingSteps[nextStep] } }],
      }));
      if (!stored) return null;
      if (openEditor && !id) router.replace("/business/listings/edit/" + nextKey + (announce ? "?saved=1" : ""), { scroll: false });
      return nextKey;
    } finally { setSaving(false); }
  }

  async function openBusinessSettings(section: "profile" | "policies") {
    const nextKey = await serialize(step, { openEditor: false });
    if (nextKey) router.push("/business/settings/" + section + "?" + new URLSearchParams({ listingDraft: nextKey }));
  }

  function validate(index: number) {
    if (index === 0 && !draft.name.trim()) return "Enter a listing name.";
    if (index === 2 && (!draft.services.length || draft.services.some((item) =>
      !item.name.trim() || !Number.isFinite(item.price) || item.price <= 0 || item.price > 1000000 ||
        Number(item.price.toFixed(2)) !== item.price || !Number.isInteger(item.duration) || item.duration < 15 || item.duration > 10080))) {
      return "Enter a name, positive price and duration for each service.";
    }
    if (index === 3 && (!Number.isInteger(draft.capacity) || draft.capacity < 1 || draft.capacity > 99 ||
        !draft.times.split(",").every((time) => isTime(time.trim())) || draft.closedDays.length === 7)) {
      return "Add at least one open day and valid 24-hour start times separated by commas.";
    }
    if (listingSteps[index] === "Policies" && draft.cancellationHours !== undefined &&
      (!Number.isInteger(draft.cancellationHours) || draft.cancellationHours < 0 || draft.cancellationHours > 720)) {
      return "Enter a whole number from 0 to 720 for the cancellation notice.";
    }
    return "";
  }

  async function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (publishing.current || saving) return;
    if (step === listingSteps.length - 1) {
      if (!profile.city) { setStep(0); setError("Set your city in Business profile before publishing."); return; }
      const issues = listingSteps.map((_, index) => validate(index));
      const invalid = issues.findIndex(Boolean);
      if (invalid !== -1) { setStep(invalid); setError(issues[invalid]); return; }
      const nextKey = draftId.current ||= crypto.randomUUID();
      const current = getDemoData().listings.find((item) => item.businessId === workspaceId && item.entry.id === nextKey);
      if (current?.status === "Removed" || existing && !current) { setError("This listing is no longer available."); return; }
      const entry = toListing(draft, nextKey, workspaceId, profile, existing?.entry);
      publishing.current = true;
      setSaving(true);
      try {
        const stored = await changeDemo((state) => ({
          ...state, listings: [...state.listings.filter((item) => item.entry.id !== nextKey), {
            businessId: workspaceId, entry, status: current?.status ?? "Published", ...(current && { preserveStatus: true }),
          }],
          listingDrafts: state.listingDrafts.filter((item) => item.id !== nextKey),
        }));
        if (stored) router.replace("/business/listings?" + new URLSearchParams({ [current ? "updated" : "published"]: nextKey }));
      } finally { publishing.current = false; setSaving(false); }
      return;
    }
    const issue = validate(step);
    if (issue) { setError(issue); return; }
    if (!await serialize(step + 1)) return;
    setStep(step + 1);
    setError("");
    setSaved("");
  }

  const updateService = (id: string, update: Partial<ServiceOption>) => patch("services",
    draft.services.map((option) => option.id === id ? { ...option, ...update } : option));
  if (missing) return <Panel><Empty title="Listing unavailable"><Link className="secondary-button" href="/business/listings">Back to listings</Link></Empty></Panel>;
  return <div className="workspace-editor demo-stack">
    <Heading title={existing ? "Edit listing" : "Create a listing"}><Link className="secondary-button" href="/business/listings">Back to listings</Link></Heading>
    <ol className="workspace-editor-steps" aria-label="Listing editor steps">{listingSteps.map((label, index) =>
      <li key={label} aria-current={index === step ? "step" : undefined} data-complete={index < step || undefined}>
        <span aria-hidden="true">{index < step ? "✓" : index + 1}</span>{label === "Publish" ? finalStepLabel : label}</li>)}</ol>
    <div className="workspace-editor-columns">
      <Panel className="workspace-editor-panel"><form className="demo-form" onSubmit={next}>
        <h2>{stage === "Publish" ? finalStepLabel : stage}</h2>
        {step === 0 && <>
          <label>Listing name<input value={draft.name} required maxLength={80} onChange={(event) => patch("name", event.target.value)} /></label>
          <dl className="listing-profile-facts"><div><dt>Category</dt><dd>{profile.category}</dd></div>
            <div><dt>City</dt><dd>{profile.city || "Set in Business profile"}</dd></div></dl>
          <button className="text-button listing-profile-link" type="button" disabled={saving}
            onClick={() => openBusinessSettings("profile")}>Save draft and edit business profile</button>
          <label>Short description (optional)<input value={draft.summary ?? ""} maxLength={140} onChange={(event) => patch("summary", event.target.value)} /></label>
          <label>Long description (optional)<textarea value={draft.description} rows={3} maxLength={600} onChange={(event) => patch("description", event.target.value)} /></label>
        </>}
        {step === 1 && <ListingPhotos photos={draft.photos ?? (existing ? [{ src: existing.entry.image, alt: existing.entry.imageAlt }, ...(existing.entry.gallery ?? [])] : [])}
          onChange={(photos) => patch("photos", photos)} />}
        {step === 2 && <>
          <p className="workspace-listing-rate">Starting price <strong>{preview.priceLabel}</strong></p>
          {draft.services.map((item, index) => <fieldset className="workspace-service-option" key={item.id}>
            <legend>Service option {index + 1}</legend>
            <label>Name<input required maxLength={80} value={item.name} onChange={(event) => updateService(item.id, { name: event.target.value })} /></label>
            <div className="demo-fields"><label>Price per guest (PHP)<input required type="number" min={1} max={1000000} step=".01" value={item.price || ""}
              onChange={(event) => updateService(item.id, { price: Number(event.target.value) })} /></label>
              <label>Duration in minutes<input required type="number" min={15} max={10080} value={item.duration || ""}
                onChange={(event) => updateService(item.id, { duration: Number(event.target.value) })} /></label></div>
            {draft.services.length > 1 && <button className="text-button" type="button" onClick={() => patch("services", draft.services.filter(({ id }) => id !== item.id))}>Remove service option</button>}
          </fieldset>)}
          {draft.services.length < 12 && <button type="button" className="secondary-button" onClick={() => patch("services", [...draft.services,
            { id: crypto.randomUUID(), name: "", price: 0, duration: 45 }])}>Add service option</button>}
        </>}
        {step === 3 && <>
          <div className="listing-availability-fields">
            <div className="listing-capacity" role="group" aria-labelledby="listing-capacity-label">
              <span id="listing-capacity-label">Guest capacity</span>
              <div className="listing-capacity-controls">
              <button type="button" className="secondary-button" aria-label="Decrease guest capacity" disabled={draft.capacity <= 1}
                onClick={() => patch("capacity", draft.capacity - 1)}>−</button>
              <output aria-live="polite">{draft.capacity}</output>
              <button type="button" className="secondary-button" aria-label="Increase guest capacity" disabled={draft.capacity >= 99}
                onClick={() => patch("capacity", draft.capacity + 1)}>+</button>
              </div>
            </div>
            <label>Start times<input required aria-describedby="listing-time-help" value={draft.times} onChange={(event) => patch("times", event.target.value)} />
              <small id="listing-time-help">Use HH:MM, separated by commas.</small></label>
          </div>
          <fieldset className="demo-segmented listing-closed-days"><legend>Closed days</legend>{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label, day) => <label key={label}>
            <input type="checkbox" checked={draft.closedDays.includes(day)} onChange={(event) => patch("closedDays", event.target.checked ?
              [...draft.closedDays, day] : draft.closedDays.filter((item) => item !== day))} />{label}
          </label>)}</fieldset>
          <Link className="demo-title-link" href="/business/calendar?block=1">Block specific dates in Calendar</Link>
        </>}
        {stage === "Policies" && <>
          {policy.cancellation || policy.instructions || policy.cancellationHours !== undefined ? <button type="button" className="secondary-button" onClick={() => {
            setDraft((current) => ({ ...current, ...policy }));
            setSaved("Default policy imported.");
          }}>Import default policy</button> : <button className="text-button listing-profile-link" type="button" disabled={saving}
            onClick={() => openBusinessSettings("policies")}>Save draft and set default policies</button>}
          <label>Cancellation notice in hours (optional)
            <input type="number" min={0} max={720} step={1} value={draft.cancellationHours ?? ""}
              aria-describedby="listing-cancellation-help" onChange={(event) => {
                patch("cancellationHours", event.target.value === "" ? undefined : Number(event.target.value));
              }} />
            <small id="listing-cancellation-help">Leave blank to allow cancellation until the appointment starts.</small>
          </label>
          <label>Cancellation details<textarea value={draft.cancellation} maxLength={300} rows={3} onChange={(event) => patch("cancellation", event.target.value)} /></label>
          <label>Payment policy<input readOnly value="Pay at venue" /></label>
          <label>Offer (optional)<input value={draft.offer ?? ""} maxLength={150} onChange={(event) => patch("offer", event.target.value)} /></label>
          <label>Customer instructions<textarea value={draft.instructions} maxLength={300} rows={3} onChange={(event) => patch("instructions", event.target.value)} /></label>
        </>}
        {stage === "Publish" && <div className="demo-stack">
          <dl className="demo-facts workspace-publish-checklist">
            <div><dt>Basics</dt><dd>{preview.name} · {preview.category}</dd></div>
            <div><dt>Photos</dt><dd>{draft.photos?.length ? `${draft.photos.length} uploaded` : "Default cover"}</dd></div>
            <div><dt>Pricing</dt><dd>{preview.priceLabel} · {draft.services.length} service {draft.services.length === 1 ? "option" : "options"}</dd></div>
            <div><dt>Availability</dt><dd>{7 - draft.closedDays.length} days open · {preview.times.length} start times</dd></div>
            <div><dt>Policies</dt><dd>Pay at venue</dd></div>
          </dl>
        </div>}
        {error && <p className="demo-error" role="alert">{error}</p>}
        {saved && <p role="status">{saved}</p>}
        <div className="demo-actions workspace-editor-actions">
          {step > 0 && <button type="button" className="secondary-button" disabled={saving} onClick={async () => { if (await serialize(step - 1)) { setStep(step - 1); setError(""); } }}>Back</button>}
          <button type="button" className="secondary-button" disabled={saving} onClick={async () => { if (await serialize(step, { announce: true })) setSaved("Draft saved."); }}>Save draft</button>
          <button className="primary-button" disabled={saving}>{stage === "Publish" ? existing ? "Save listing" : "Publish listing" : "Continue"}</button>
        </div>
      </form></Panel>
      <Panel className="demo-stack workspace-editor-preview"><h2>Live preview</h2>
        <article className="workspace-preview-card">
          <Image src={preview.image} alt={preview.imageAlt} width={360} height={175} unoptimized />
          <strong>{preview.name}</strong><p>{preview.category} · {preview.city}</p>
          <div><b>{preview.priceLabel}</b></div>
        </article>
        {(preview.summary || preview.description) && <div className="workspace-preview-details">
          <h3>Service details</h3><p>{preview.summary || preview.description}</p>
        </div>}
      </Panel>
    </div>
  </div>;
}

function toListing(draft: Draft, id: string, workspaceId: string, profile: ReturnType<typeof businessListingProfile>, existing?: Listing): Listing {
  const price = Math.min(...draft.services.map((option) => option.price));
  const photos = draft.photos ?? (existing ? [{ src: existing.image, alt: existing.imageAlt }, ...(existing.gallery ?? [])] : []);
  return {
    ...profile, id, businessId: workspaceId, name: draft.name.trim() || "Your listing",
    rating: existing?.rating ?? 0, price, priceLabel: listingPriceLabel(price),
    image: photos[0]?.src ?? "/logo.png", imageAlt: photos[0]?.alt ?? "",
    description: draft.description.trim(), summary: draft.summary?.trim() || undefined, services: draft.services, attributes: draft.category === profile.categoryId ? draft.attributes : {},
    filterable: draft.showAsFilter, capacity: draft.capacity, closedDays: draft.closedDays,
    times: [...new Set(draft.times.split(",").map((time) => time.trim()).filter(isTime))].sort(),
    policies: { cancellation: draft.cancellation, cancellationHours: draft.cancellationHours, instructions: draft.instructions }, customFields: draft.custom,
    gallery: photos.slice(1), offer: draft.offer?.trim() || undefined,
  };
}

