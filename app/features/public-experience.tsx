"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { categories } from "../home-data";
import { ResultCard } from "../discovery/result-card";
import { Recovery } from "../discovery/recovery";
import { publicAnnouncements, publicListings, refreshState, togglePreference, useDataLoadError, useDemoData, useDemoReady } from "./store";
import { Empty, Icon, Panel, Tabs } from "./ui";
import { businessHours, businessWeekdays } from "./workspace-profile";
import { dateLabel, slotLabel } from "./booking-model";

export function ProviderExperience({ slug, tab }: { slug: string; tab: string }) {
  const data = useDemoData();
  const ready = useDemoReady();
  const loadError = useDataLoadError();
  const [feedback, setFeedback] = useState("");
  const profile = data.profiles[slug];
  if (loadError && !profile) return <Recovery surface="Service details" retry={() => void refreshState()} />;
  if (!ready) return <p role="status">Loading business profile…</p>;
  if (!profile || profile.role !== "business") return <Recovery surface="Not found" />;
  const listings = publicListings(data).filter((item) => item.businessId === slug);
  const listingIds = new Set(listings.map((item) => item.id));
  const reviews = data.reviews.filter((item) => listingIds.has(item.listingId));
  const rating = reviews.length ? reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length : 0;
  const { name, settings } = profile;
  const description = String(settings.description || "");
  const city = String(settings.city || listings[0]?.city || "");
  const category = settings.category === "default" ? String(settings.customCategory || "Default") :
    categories.find(({ id }) => id === settings.category)?.name ?? listings[0]?.category ?? "";
  const cover = String(settings.cover || listings[0]?.image || "");
  const logo = String(settings.logo || "");
  const tabs = ["services", "reviews", "announcements", "about"];
  const shown = tabs.includes(tab) ? tab : "services";
  const following = data.following.includes(slug);
  const announcements = publicAnnouncements(data, slug);
  const postedHours = typeof settings.publicHours === "string" ? businessHours(settings.publicHours) : null;
  const isBusiness = data.user?.role === "business";
  const isOwner = isBusiness && data.user?.id === slug;
  const messagePath = listings[0] ? "/account/messages?thread=" + encodeURIComponent(listings[0].id) : "";
  const messageHref = isBusiness || !messagePath ? "" : data.user ? messagePath : "/sign-in?returnTo=" + encodeURIComponent(messagePath);
  return <div className="demo-stack provider-frame">
    <div className="provider-cover">{cover ? <Image src={cover} alt="" width={1280} height={240} unoptimized /> : <div className="provider-cover-placeholder" />}</div>
    <section className="provider-identity" aria-labelledby="provider-name">
      <span className="provider-initials" aria-hidden="true">{logo ? <Image src={logo} alt="" width={104} height={104} unoptimized /> :
        name.split(" ").slice(0, 2).map((word) => word[0]).join("")}</span>
      <div>
        <div className="provider-name-line"><h1 id="provider-name">{name}</h1>
          <p className="provider-badges">{profile.verified && <span className="status-pill" data-status="Published">Verified</span>}
            {category && <span className="status-pill">{category}</span>}</p></div>
        <p className="provider-meta">{rating ? "★ " + rating.toFixed(1) : "New"} · {reviews.length} {reviews.length === 1 ? "review" : "reviews"}{city && " · " + city}</p>
      </div>
      <div className="demo-actions">
        {isOwner ? <Link href="/business/settings/profile" className="primary-button">Edit business profile</Link> :
          data.user ? <button className="primary-button" type="button" aria-pressed={following}
          onClick={() => void togglePreference("following", slug)}>{following ? "Following" : "Follow"}</button> :
          <Link className="primary-button" href={"/sign-in?returnTo=" + encodeURIComponent("/businesses/" + slug)}>Sign in to follow</Link>}
        {messageHref && <Link href={messageHref} className="secondary-button"><Icon name="chat" />Message</Link>}
        <button type="button" className="secondary-button" onClick={async () => {
          try { await navigator.clipboard.writeText(new URL("/businesses/" + slug, window.location.origin).href); setFeedback("Profile link copied."); }
          catch { setFeedback("Copy the profile link from your address bar."); }
        }}>Share <span aria-hidden="true">↗</span></button>
      </div>
      {feedback && <p className="provider-feedback" role="status">{feedback}</p>}
    </section>
    <Tabs current={shown} label="Business profile sections" items={tabs.map((value) => ({ value,
      label: value[0].toUpperCase() + value.slice(1), href: "/businesses/" + slug + "?tab=" + value }))} />
    {shown === "services" && <section className="provider-services"><h2>Services</h2>
      {listings.length ? <div className="account-saved-grid">{listings.map((item) => <ResultCard key={item.id} listing={item} href={"/services/" + item.id} />)}</div> :
        <Panel><Empty title="No services listed yet" /></Panel>}
    </section>}
    {shown === "reviews" && <div className="provider-reviews">
      <Panel className="service-rating-summary"><h2>Ratings</h2><strong>{rating ? rating.toFixed(1) : "New"}</strong>
        <p>{reviews.length} {reviews.length === 1 ? "review" : "reviews"}</p>
        <ul className="ratings-distribution">{[5, 4, 3, 2, 1].map((stars) => <li key={stars}><span>{stars} stars</span>
          <meter min={0} max={Math.max(1, reviews.length)} aria-label={stars + "-star reviews"} value={reviews.filter((item) => item.rating === stars).length} /></li>)}</ul>
      </Panel>
      <div className="demo-stack">{reviews.length ? reviews.map((item) => <Panel key={item.id} className="provider-review">
        <span className="inbox-avatar" aria-hidden="true">{item.author[0]}</span><div><h3>{item.author}</h3><p>{item.rating} stars</p></div>
        <p>{item.body}</p>{item.reply && <p>Business reply · {item.reply}</p>}
      </Panel>) : <Panel><Empty title="No reviews yet" /></Panel>}</div>
    </div>}
    {shown === "announcements" && <div className="demo-stack provider-announcements">
      {announcements.length ? announcements.map((item) => <Panel key={item.id}>
        {item.date && <time dateTime={item.date}>{dateLabel(item.date)}</time>}<h3>{item.title}</h3><p>{item.body}</p>
      </Panel>) : <Panel><Empty title="No announcements yet" /></Panel>}
    </div>}
    {shown === "about" && <div className="provider-about">
      <Panel className="demo-stack"><h2>About {name}</h2>
        <p>{description || "The business has not added a description yet."}</p>
        {postedHours && <div className="listing-hours"><h3>Business contact hours</h3>
          <dl>{businessWeekdays.map(([day, label]) => <div key={day}><dt>{label}</dt>
            <dd>{postedHours[day].open ? slotLabel(postedHours[day].start) + " to " + slotLabel(postedHours[day].end) : "Closed"}</dd>
          </div>)}</dl></div>}
        {settings.phone && <p>Contact number · {String(settings.phone)}</p>}
        {settings.businessEmail && <p>Email · {String(settings.businessEmail)}</p>}
      </Panel>
      <Panel className="demo-stack"><h2>Location</h2><p>{[settings.address, city].filter(Boolean).join(", ") || "Location has not been added."}</p></Panel>
    </div>}
  </div>;
}
