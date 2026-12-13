"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { Listing } from "../../data/listing-types";
import { initialSearch, searchHref, serviceHref, type SearchState } from "../../discovery/catalog";
import { useCompare } from "../../discovery/compare";
import { ResultCard } from "../../discovery/result-card";
import { Recovery } from "../../discovery/recovery";
import { amount, available, bookingHref, dateOpen, fee, slotLabel, todayInManila } from "../../features/booking-model";
import { ListingHours } from "../../features/listing-hours";
import { publicAnnouncements, publicListings, refreshState, togglePreference, useDataLoadError, useDemoData, useDemoReady } from "../../features/store";
import { Icon, Modal } from "../../features/ui";
import { ProfileAvatar } from "../../features/profile-identity";

type InitialSelection = { date: string; time: string; serviceId: string; preference: string; guests: number; draftId: string };
const sections = ["Overview", "Details", "Reviews", "Policies"];

export function ServiceExperience({ slug, search, selected }: { slug: string; search: SearchState; selected: InitialSelection }) {
  const data = useDemoData();
  const catalogue = publicListings(data);
  const listing = catalogue.find((item) => item.id === slug);
  const { selected: compared, toggle } = useCompare(catalogue);
  const [hint, setHint] = useState("");
  const [sort, setSort] = useState("newest");
  const ready = useDemoReady();
  const loadError = useDataLoadError();
  if (loadError && !listing) return <Recovery surface="Service details" retry={() => void refreshState()} />;
  if (!ready) return <p className="demo-loading" role="status">Loading service details</p>;
  if (!listing) return <Recovery surface="Not found" />;

  const saved = data.saved.includes(slug);
  const providerId = listing.businessId ?? slug;
  const profile = data.profiles[providerId];
  const following = data.following.includes(providerId);
  const reviews = data.reviews.filter((entry) => entry.listingId === slug)
    .sort((a, b) => sort === "highest" ? b.rating - a.rating : sort === "lowest" ? a.rating - b.rating : 0);
  const similar = catalogue.filter((item) => item.categoryId === listing.categoryId && item.id !== slug).slice(0, 3);
  const category = searchHref({ ...initialSearch, category: listing.categoryId, q: listing.category });
  const announcements = publicAnnouncements(data, providerId);
  const isBusiness = data.user?.role === "business";
  const isOwner = isBusiness && data.user?.id === providerId;
  const returnTo = serviceHref(slug, search);
  const signInHref = "/sign-in?returnTo=" + encodeURIComponent(returnTo);
  const messagePath = "/account/messages?thread=" + encodeURIComponent(slug);
  const messageHref = isBusiness ? "" : data.user ? messagePath : "/sign-in?returnTo=" + encodeURIComponent(messagePath);
  const rating = listing.rating > 0 ? listing.rating.toFixed(1) + " stars" : "";

  return <div className="service-page">
    <nav className="service-breadcrumbs" aria-label="Breadcrumb"><ol>
      <li><Link href="/">Home</Link></li><li><Link href={searchHref(search)}>Search</Link></li>
      <li><Link href={category}>{listing.category}</Link></li><li aria-current="page">{listing.name}</li>
    </ol></nav>
    <div className="service-hero">
      <section className="service-panel" aria-labelledby="service-title">
        <div className="service-kicker"><span>{listing.category}</span></div>
        <h1 id="service-title">{listing.name}</h1>
        <div className="service-meta">
          <span>{rating ? <><span className="service-star" aria-hidden="true">★</span> {rating}</> : "New"} · <a href="#reviews">{reviews.length} {reviews.length === 1 ? "review" : "reviews"}</a></span>
          <span className="service-location"><Icon name="pin" /> {listing.city}</span>
        </div>
        <p className="service-price"><strong>{listing.priceLabel}</strong></p>
        {(listing.summary || listing.description) && <p className="service-description">{listing.summary || listing.description}</p>}
        {isBusiness ? <div className="service-reservation">
          {isOwner ? <Link href={"/business/listings/edit/" + encodeURIComponent(slug)} className="primary-button">Manage listing</Link> :
            <p>Sign in with a personal account to request an appointment. <Link href={signInHref} className="text-button">Switch account</Link></p>}
        </div> : <Reservation key={slug + JSON.stringify(selected)} listing={listing} selected={selected} />}
        <div className="service-actions">
          {messageHref && <Link href={messageHref} className="service-secondary"><Icon name="chat" /> Message business</Link>}
          <button type="button" className="service-secondary" aria-pressed={compared.includes(slug)} onClick={() => {
            setHint(toggle(slug) ? "" : compared.length === 3 ? "You can compare up to three services." : "Compare services in the same category.");
          }}>{compared.includes(slug) ? "Remove from compare" : "Add to compare"}</button>
          {compared.length > 1 && <Link href={"/compare?services=" + compared.join(",")} className="service-secondary">Compare ({compared.length})</Link>}
        </div>
        {hint && <p role="status" className="demo-error">{hint}</p>}
      </section>
      <div className="service-media">
        <Gallery listing={listing} saved={saved} signInHref={data.user ? undefined : signInHref} />
        <aside className="service-business" aria-label="Business profile">
          <Link href={"/businesses/" + providerId} aria-label={"View " + (profile?.name ?? listing.name) + " business profile"}>
            <ProfileAvatar name={profile?.name ?? listing.name} photo={String(profile?.settings.logo || "")} className="business-avatar" />
          </Link>
          <div className="business-copy">
            <h2><Link href={"/businesses/" + providerId}>{profile?.name ?? listing.name}</Link></h2>
            <p>{rating ? <><span className="service-star" aria-hidden="true">★</span> {rating}</> : "New"} · {listing.city}</p>
          </div>
          <div className="business-actions">
            {profile?.verified && <span>Verified</span>}
            {messageHref && <Link href={messageHref} className="service-secondary">Message</Link>}
            {!isOwner && (data.user ? <button type="button" className="service-secondary" aria-pressed={following} onClick={() => void togglePreference("following", providerId)}>
              {following ? "Following" : "Follow"}</button> : <Link href={signInHref} className="service-secondary">Sign in to follow</Link>)}
          </div>
        </aside>
      </div>
    </div>
    <nav className="service-section-nav" aria-label="Service sections">
      {sections.map((section) => <a key={section} href={"#" + section.toLowerCase()}>{section}</a>)}
    </nav>
    <div className="service-content">
      <section id="overview" className="service-section service-overview">
        <div><h2>About this service</h2><p>{listing.description}</p><p className="overview-location">{listing.city}</p></div>
        <ListingHours listing={listing} />
      </section>
      <section id="details" className="service-section"><h2>{listing.categoryId === "salons" ? "Salon services" : "Services"}</h2>
        <ul className="service-menu">{listing.services.map(({ id, name, price }) => <li key={id}><strong>{name}</strong><span>{amount(price * 100)}</span></li>)}</ul>
      </section>
      <section id="reviews" className="service-section service-reviews">
        <aside className="service-rating-summary" aria-label="Rating summary">
          <strong>{listing.rating > 0 ? listing.rating.toFixed(1) : "New"}</strong>
          <p>{reviews.length} {reviews.length === 1 ? "review" : "reviews"}</p>
          <h3>Rating distribution</h3>
          <ul>{[5, 4, 3, 2, 1].map((rating) => {
            const count = reviews.filter((review) => review.rating === rating).length;
            return <li key={rating}><span>{rating} {rating === 1 ? "star" : "stars"}</span>
              <span className="service-rating-track" aria-hidden="true"><span style={{ width: (count / Math.max(reviews.length, 1)) * 100 + "%" }} /></span>
              <span className="sr-only">{count} {count === 1 ? "review" : "reviews"}</span></li>;
          })}</ul>
        </aside>
        <div className="demo-stack">
          <div className="review-heading">
            <h2>Customer reviews</h2>
            <label>Sort <select value={sort} onChange={(event) => setSort(event.target.value)}><option value="newest">Newest</option><option value="highest">Highest rated</option><option value="lowest">Lowest rated</option></select></label>
          </div>
          <ul className="review-list">{reviews.map((review) => <li key={review.id}><p><strong>{review.author}</strong> · {review.rating} stars</p>
            <p>{review.body}</p>{review.reply && <p className="review-reply">Business reply · {review.reply}</p>}</li>)}</ul>
          {!reviews.length && <p>No reviews yet.</p>}
          {!isBusiness && <Link className="text-button" href={data.user ? "/account/bookings?tab=past" : "/sign-in?returnTo=%2Faccount%2Fbookings%3Ftab%3Dpast"}>Review a completed booking</Link>}
        </div>
      </section>
      <section className="service-section service-announcements"><h2>Announcements</h2>
        {announcements.length ? announcements.map((entry) => <article key={entry.id}><h3>{entry.title}</h3><p>{entry.body}</p></article>) : <p>No announcements yet.</p>}</section>
      <section id="policies" className="service-section service-policies"><h2>Policies</h2>
        <dl>
          <div><dt>Cancellation</dt><dd>{listing.policies?.cancellation || "Review your cancellation deadline before confirming."}</dd></div>
          <div><dt>Payment</dt><dd>Pay at the venue. Review your total at checkout.</dd></div>
          <div><dt>House rules</dt><dd>{listing.policies?.instructions || "Check with the business before your visit."}</dd></div>
        </dl>
        {listing.offer && <p>{listing.offer}</p>}
      </section>
      {similar.length > 0 && <section className="similar-services" aria-label="Similar services"><h2>Similar services nearby</h2><div className="browse-grid">{similar.map((item) => <ResultCard key={item.id} listing={item} href={serviceHref(item.id, search)} />)}</div></section>}
    </div>
  </div>;
}

function Gallery({ listing, saved, signInHref }: { listing: Listing; saved: boolean; signInHref?: string }) {
  const photos = [{ src: listing.image, alt: listing.imageAlt }, ...(listing.gallery ?? [])];
  const [index, setIndex] = useState(0);
  const photo = photos[index] ?? photos[0];
  return <>
    <div className="service-gallery">
      <Image src={photo.src} alt={photo.alt} width={628} height={420} loading="eager" unoptimized />
      <span className="gallery-category">{listing.category}</span>
      {signInHref ? <Link className="gallery-save" href={signInHref}><Icon name="heart" /> Sign in to save</Link> :
        <button className="gallery-save" type="button" aria-pressed={saved} onClick={() => togglePreference("saved", listing.id)}>
          <Icon name="heart" /> {saved ? "Saved" : "Save"}</button>}
      {photos.length > 1 && <>
        <button className="gallery-direction gallery-previous" type="button" aria-label="Previous photo"
          onClick={() => setIndex((index + photos.length - 1) % photos.length)}>‹</button>
        <button className="gallery-direction gallery-next" type="button" aria-label="Next photo"
          onClick={() => setIndex((index + 1) % photos.length)}>›</button>
      </>}
      <span className="gallery-count" aria-live="polite">{index + 1} / {photos.length}</span>
    </div>
    {photos.length > 1 && <div className="gallery-thumbnails">
      {photos.map((item, n) => <button key={item.src} type="button" aria-pressed={index === n}
        aria-label={"Show photo " + (n + 1) + ": " + item.alt} onClick={() => setIndex(n)}>
        <Image src={item.src} alt="" width={148} height={100} unoptimized /></button>)}
    </div>}
    <Modal label="View gallery" title={listing.name + " photos"} className="text-button">
      {() => <div className="demo-stack">
        <Image src={photo.src} alt={photo.alt} width={560} height={375} unoptimized />
        {photos.length > 1 && <div className="demo-actions">
          <button className="secondary-button" type="button" onClick={() => setIndex((index + photos.length - 1) % photos.length)}>Previous photo</button>
          <span role="status">{index + 1} / {photos.length}</span>
          <button className="secondary-button" type="button" onClick={() => setIndex((index + 1) % photos.length)}>Next photo</button>
        </div>}
      </div>}
    </Modal>
  </>;
}

function Reservation({ listing, selected }: { listing: Listing; selected: InitialSelection }) {
  const router = useRouter();
  const { availability, blocks } = useDemoData();
  const [serviceId, setService] = useState(listing.services.find((option) => option.id === selected.serviceId)?.id ?? listing.services[0].id);
  const [date, setDate] = useState(selected.date);
  const [time, setTime] = useState(selected.time);
  const [guests, setGuests] = useState(Math.min(listing.capacity, Math.max(1, selected.guests || 1)));
  const [preference, setPreference] = useState(selected.preference);
  const service = listing.services.find((option) => option.id === serviceId) ?? listing.services[0];
  const chosen = listing.times.filter((slot) => !date || available(listing, date, slot, availability, blocks, undefined, service.duration));
  const label = listing.categoryId === "salons" ? "Reserve a salon appointment" : "Reserve your service";
  const canReserve = dateOpen(listing, date) && chosen.includes(time) &&
    Number.isInteger(guests) && guests > 0 && guests <= listing.capacity;
  function reserve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canReserve) return;
    router.push(bookingHref({ listingId: listing.id, serviceId, date, time, guests, preference }, selected.draftId || crypto.randomUUID()));
  }
  return <form id="reservation" className="service-reservation" onSubmit={reserve}>
    <h2>{label}</h2>
    <div className="reservation-fields">
      <label>Service<select value={serviceId} onChange={(event) => setService(event.target.value)}>
        {listing.services.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}</select></label>
      <label>Duration<output>{service.duration} min</output></label>
      <label>Booking date<input type="date" required min={todayInManila()} value={date} onChange={(event) => setDate(event.target.value)} /></label>
      <label>Guests<input type="number" value={guests}
        min={1} max={listing.capacity} required onChange={(event) => setGuests(Number(event.target.value))} /></label>
      {listing.attributes.stylist && <label>Stylist<select value={preference} onChange={(event) => setPreference(event.target.value)}>
        <option value="">Any stylist</option>{listing.attributes.stylist.split(",").map((name) => name.trim()).filter((name) => name !== "Any stylist")
          .map((name) => <option key={name}>{name}</option>)}</select></label>}
    </div>
    <fieldset className="reservation-slots">
      <legend>Time slots <span>· Philippine time</span></legend>
      {date && !chosen.length ? <p role="status">No slots on this date. Try another date.</p> : <div className="slot-options">
        {listing.times.map((slot) => <label className="slot-option" key={slot}>
          <input className="sr-only" type="radio" name="time" value={slot} checked={slot === time && chosen.includes(slot)}
            disabled={!chosen.includes(slot)} onChange={() => setTime(slot)} />
          <span>{slotLabel(slot)}{!chosen.includes(slot) && <small>Full</small>}</span></label>)}
      </div>}
    </fieldset>
    <dl className="reservation-price">
      <div><dt>Service subtotal</dt><dd>{amount(Math.round(service.price * 100) * guests)}</dd></div><div><dt>Service fee</dt><dd>{amount(fee)}</dd></div>
      <div><dt>Estimated total</dt><dd>{amount(Math.round(service.price * 100) * guests + fee)}</dd></div>
    </dl>
    <button type="submit" className="primary-button reserve-button" disabled={!canReserve}>Review booking</button>
  </form>;
}

