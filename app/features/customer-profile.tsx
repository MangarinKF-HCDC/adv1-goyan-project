import Image from "next/image";
import Link from "next/link";
import type { Review } from "../data/types";
import { Empty, Panel, Tabs } from "./ui";

export function CustomerProfile({ slug, tab, owner, name, city, photo, visible, reviews }: {
  slug: string; tab: "about" | "reviews"; owner: boolean; name: string; city: string; photo: string; visible: boolean;
  reviews: { review: Review; listing: string }[];
}) {
  const href = "/profiles/" + slug;
  return <div className="customer-profile">
    <div className="customer-profile-cover" aria-hidden="true" />
    <div className="customer-profile-headline">
      {photo ? <Image className="customer-profile-avatar" src={photo} width={120} height={120} alt="" unoptimized /> :
        <span className="customer-profile-avatar" aria-hidden="true">{name.split(/\s+/).slice(0, 2).map(([letter]) => letter).join("")}</span>}
      <div><h1>{name}</h1>{city && <p>{city}</p>}{owner && !visible && <p>Private profile</p>}</div>
      {owner && <Link className="secondary-button" href="/account/settings/privacy">Profile visibility</Link>}
    </div>
    <Tabs current={tab} label="Profile sections" items={[
      { value: "reviews", label: "Reviews", href }, { value: "about", label: "About", href: href + "?tab=about" },
    ]} />
    {tab === "about" ? <Panel className="customer-profile-panel"><h2>About {name}</h2>{city && <p>{city}</p>}</Panel> :
      <section className="demo-stack"><h2>{name}’s reviews</h2>
        {!reviews.length ? <Panel className="customer-profile-panel"><Empty title="No reviews yet" /></Panel> :
          reviews.map(({ review, listing }) => <article className="customer-profile-panel customer-review" key={review.id}>
            <div><h3>{listing}</h3>
              <p aria-label={String(review.rating) + " out of 5 stars"}><span aria-hidden="true">{"★".repeat(review.rating)}</span></p>
              <p>{review.body}</p></div>
          </article>)}
      </section>}
  </div>;
}
