import Image from "next/image";
import Link from "next/link";
import { listingImage, type Listing } from "./catalog";

export function ResultCard({ listing, href, compare, save }: {
  listing: Listing; href: string; compare?: { checked: boolean; disabled: boolean; onChange: () => void };
  save?: { active: boolean; onChange: () => void } | { signInHref: string };
}) {
  return (
    <article className="browse-card">
      <Link href={href} className="browse-card-photo" aria-label={listing.name + " details"}>
        <Image src={listingImage(listing)} alt={listing.imageAlt} fill sizes="(max-width: 520px) 90vw, (max-width: 780px) 45vw, 28vw" unoptimized />
      </Link>
      <div className="browse-card-body">
        <h2><Link href={href}>{listing.name}</Link></h2>
        <p className="browse-card-rating">{listing.rating > 0 ? <><span aria-label="Rated">★</span> {listing.rating.toFixed(1)}</> : "New"} · {listing.category}</p>
        <p className="browse-card-price">{listing.priceLabel.replace(/\s+per guest$/i, "")}</p>
        <div className="browse-card-actions">
          <Link href={href} aria-label={"View " + listing.name}>View</Link>
          {save && ("signInHref" in save ? <Link href={save.signInHref} aria-label={"Sign in to save " + listing.name}>Save</Link> :
            <button type="button" aria-pressed={save.active} aria-label={(save.active ? "Remove " : "Save ") + listing.name} onClick={save.onChange}>{save.active ? "Saved" : "Save"}</button>)}
        </div>
        {compare && <button type="button" className="browse-compare" aria-pressed={compare.checked} disabled={compare.disabled}
          onClick={compare.onChange} aria-label={"Compare " + listing.name}>{compare.checked ? "Compared" : "Compare"}</button>}
      </div>
    </article>
  );
}
