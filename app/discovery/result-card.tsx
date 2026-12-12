import Image from "next/image";
import Link from "next/link";
import { listingImage, type Listing } from "./catalog";

export function ResultCard({ listing, href, compare }: {
  listing: Listing; href: string; compare?: { checked: boolean; disabled: boolean; onChange: () => void };
}) {
  return (
    <article className="browse-card">
      <Link href={href} className="browse-card-photo" aria-label={listing.name + " details"}>
        <Image src={listingImage(listing)} alt={listing.imageAlt} fill sizes="(max-width: 520px) 90vw, (max-width: 780px) 45vw, 28vw" unoptimized />
      </Link>
      <div className="browse-card-body">
        <h2><Link href={href}>{listing.name}</Link></h2>
        <p className="browse-card-rating">{listing.rating > 0 ? <><span aria-label="Rated">★</span> {listing.rating.toFixed(1)}</> : "New"} · {listing.category}</p>
        {compare && <label className="browse-compare">
          <input type="checkbox" checked={compare.checked} disabled={compare.disabled}
            onChange={compare.onChange} aria-label={"Compare " + listing.name} /> Compare
        </label>}
        <div className="browse-card-actions">
          <p>{listing.priceLabel}</p>
          <Link href={href} aria-label={"View " + listing.name}>View service</Link>
        </div>
      </div>
    </article>
  );
}
