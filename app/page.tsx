"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { categoryForLabel, initialSearch, searchHref, serviceHref, type SearchState } from "./discovery/catalog";
import { categories } from "./home-data";
import { publicListings, useDemoData, useDemoReady } from "./features/store";
import { FloatingChat } from "./features/site-controls";
import { SiteFooter, SiteHeader } from "./discovery/shell";

type Filters = { minRating: string; maxPrice: string; sort: SearchState["sort"] };
const defaultFilters: Filters = { minRating: "", maxPrice: "", sort: "recommended" };

export default function Home() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [draftFilters, setDraftFilters] = useState<Filters>(defaultFilters);
  const filterDetails = useRef<HTMLDetailsElement>(null);

  const featured = publicListings(useDemoData()).slice(-4).reverse();
  const ready = useDemoReady();
  const { minRating, maxPrice, sort } = draftFilters;
  const filterCount = Number(Boolean(minRating)) + Number(Boolean(maxPrice)) + Number(sort !== "recommended");

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = query.trim().slice(0, 100);
    if (filterDetails.current) filterDetails.current.open = false;
    router.push(searchHref({ ...initialSearch, q, category: categoryForLabel(q), filters: { minRating, maxPrice }, sort }));
  }

  return (
    <div id="goyan-homepage" className="homepage">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <SiteHeader variant="landing" />

      <main id="main-content" tabIndex={-1}>
        <section id="service-discovery" className="hero" aria-labelledby="service-search-heading">
          <div id="service-search-panel" className="search-panel">
            <h1 id="service-search-heading">Find and book what you need.</h1>
            <div id="service-categories" className="categories" role="group" aria-label="Service categories">
              {categories.map((category) => (
                <Link id={`select-${category.id}-category`} className="category" key={category.id}
                  href={searchHref({ ...initialSearch, category: category.id, q: category.name, filters: { minRating, maxPrice }, sort })}>
                  <span className="category-tile">
                    <Image src={`/home/${category.icon}`} alt="" width={category.width} height={category.height} unoptimized />
                  </span>
                  <span className="category-label">{category.name}</span>
                </Link>
              ))}
            </div>

            <form id="service-search-form" className="search-bar" onSubmit={search} role="search" aria-label="Find a service">
              <label className="sr-only" htmlFor="service-search-query">Search services or businesses</label>
              <input id="service-search-query" name="query" type="search" placeholder="Search"
                autoComplete="off" value={query}
                onChange={(event) => setQuery(event.target.value)} />
              <details id="service-filters" className="filter-dropdown" ref={filterDetails}
                onKeyDown={(event) => {
                  if (event.key === "Escape" && filterDetails.current) {
                    filterDetails.current.open = false;
                    filterDetails.current.querySelector("summary")?.focus();
                  }
                }}>
                <summary id="service-filters-toggle" className="filter-button" aria-controls="service-filter-options">
                  <Image src="/home/Arrow/chevron-down-large.svg" alt="" width={24} height={24} unoptimized />
                  <span>Filter{filterCount > 0 ? ` (${filterCount})` : ""}</span>
                </summary>
                <div id="service-filter-options" className="filter-popover" role="group" aria-labelledby="service-filter-options-heading">
                  <h2 id="service-filter-options-heading">Find your fit</h2>
                  <label htmlFor="minimum-service-rating">Minimum rating</label>
                  <select id="minimum-service-rating" value={draftFilters.minRating}
                    onChange={(event) => setDraftFilters({ ...draftFilters, minRating: event.target.value })}>
                    <option value="">Any rating</option>
                    <option value="4.5">4.5 and above</option>
                    <option value="4.8">4.8 and above</option>
                  </select>
                  <label htmlFor="maximum-service-starting-price">Maximum starting price</label>
                  <select id="maximum-service-starting-price" value={draftFilters.maxPrice}
                    onChange={(event) => setDraftFilters({ ...draftFilters, maxPrice: event.target.value })}>
                    <option value="">Any price</option>
                    <option value="500">₱500</option>
                    <option value="2000">₱2,000</option>
                    <option value="5000">₱5,000</option>
                  </select>
                  <label htmlFor="service-listings-sort-order">Sort by</label>
                  <select id="service-listings-sort-order" value={draftFilters.sort}
                    onChange={(event) => setDraftFilters({ ...draftFilters, sort: event.target.value as SearchState["sort"] })}>
                    <option value="recommended">Recommended</option>
                    <option value="rating">Highest rated</option>
                    <option value="price-asc">Lowest starting price</option>
                  </select>
                  <p>Starting prices use the listed rate for each service.</p>
                  <div className="filter-actions">
                    <button id="reset-service-filters" className="text-button" type="button" onClick={() => setDraftFilters(defaultFilters)}>Reset</button>
                    <button id="apply-service-filters" className="primary-button" type="submit">Apply filters</button>
                  </div>
                </div>
              </details>
              <button id="search-services-button" className="search-button" type="submit" aria-label="Search services">
                <Image src="/home/System/search.svg" alt="" width={38} height={38} unoptimized />
              </button>
            </form>
          </div>

          <div id="service-preview-collage" className="hero-collage" aria-hidden="true">
            <Image className="collage-restaurant" src="/home/Hero - Restaurant.png" alt="" width={219} height={224} preload unoptimized />
            <Image className="collage-salon" src="/home/Hero - Salon.png" alt="" width={219} height={224} preload unoptimized />
            <div className="collage-gym">
              <Image src="/home/Rectangle 10.png" alt="" width={211} height={216} unoptimized />
            </div>
            <div className="collage-resort">
              <Image src="/home/Rectangle 9.png" alt="" width={211} height={300} loading="eager" unoptimized />
            </div>
          </div>
        </section>

        <section id="service-listings" className="popular-section" aria-labelledby="service-listings-heading">
          <div className="section-heading">
            <h2 id="service-listings-heading">Recently listed</h2>
          </div>
          {ready && !featured.length && <p>Published services will appear here.</p>}
          <div id="service-listings-grid" className="listing-grid">
            {featured.map((listing) => (
              <article id={`listing-${listing.id}`} className="listing-card" key={listing.id} aria-labelledby={`listing-${listing.id}-title`}>
                <Link className="home-listing-photo" href={serviceHref(listing.id)} aria-label={listing.name + " details"}>
                  <Image className="listing-photo" src={listing.image} alt={listing.imageAlt} width={302} height={176} unoptimized />
                </Link>
                <div className="listing-content">
                  <h3 id={`listing-${listing.id}-title`}><Link href={serviceHref(listing.id)}>{listing.name}</Link></h3>
                  <p className="listing-rating">
                    {listing.rating > 0 ? "★ " + listing.rating.toFixed(1) : "New"} · {listing.category}
                  </p>
                  <p className="listing-price">{listing.priceLabel.split("₱")[0]}<span className="currency">₱</span>{listing.priceLabel.split("₱")[1]}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter variant="browse" />
      <FloatingChat />
    </div>
  );
}
