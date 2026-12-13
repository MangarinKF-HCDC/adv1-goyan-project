"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { categories } from "../home-data";
import { publicListings, refreshState, togglePreference, useDataLoadError, useDemoData, useDemoReady } from "../features/store";
import {
  categoryForLabel, filterConfig, findListings, searchHref, serviceHref,
  type SearchState,
} from "../discovery/catalog";
import { useCompare } from "../discovery/compare";
import { ResultCard } from "../discovery/result-card";
import { SearchFilters } from "./search-filters";
import "./quick-filters.css";

const sharedFields = new Set<string>(filterConfig("default").fields.map(([key]) => key));

function sharedFilters(filters: SearchState["filters"]) {
  return Object.fromEntries(Object.entries(filters).filter(([key]) => sharedFields.has(key)));
}

export function SearchExperience({ state }: { state: SearchState }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const data = useDemoData();
  const ready = useDemoReady();
  const loadError = useDataLoadError();
  const [retrying, retrySearch] = useTransition();
  const listings = publicListings(data);
  const { selected, toggle } = useCompare(listings);
  const [mismatch, setMismatch] = useState(false);
  const results = findListings(state, listings, data.availability, data.blocks);
  const pages = Math.max(1, Math.ceil(results.length / 8));
  const page = Math.min(state.page ?? 1, pages);
  const compared = listings.filter(({ id }) => selected.includes(id));
  const category = state.category === "default" ? "service" : ({
    salons: "salon", cars: "car", stays: "stay", restaurants: "dining", flights: "flight", workplaces: "workplace",
  })[state.category];
  const loading = (!ready && !loadError) || retrying;

  function navigate(next: SearchState, keepPage = false) {
    startTransition(() => router.push(searchHref(keepPage ? next : { ...next, page: 1 }), { scroll: false }));
  }

  return (
    <div className="browse-search">
      <h1 className="sr-only">Search services</h1>
      <SearchBar state={state} navigate={navigate} />
      <aside className="goyan-quick-filter-sidebar" aria-label="Search filters">
        <SearchFilters key={state.category + JSON.stringify(state.filters)} state={state} navigate={navigate} />
      </aside>
      <section className="browse-results" aria-label="Search results" aria-busy={pending}>
        <div className="browse-results-toolbar">
          {ready && !loading && (!loadError || results.length > 0) &&
            <p className="browse-count" role="status">{results.length} {category} {results.length === 1 ? "result" : "results"}</p>}
          <div className="browse-result-controls">
            <label>Sort: <select aria-label="Sort results" value={state.sort} onChange={(event) => navigate({ ...state, sort: event.target.value as SearchState["sort"] })}>
              <option value="recommended">Recommended</option>
              <option value="price-asc">Lowest price</option>
              <option value="rating">Highest rated</option>
            </select></label>
            <div role="group" aria-label="Results layout" className="browse-views">
              <button type="button" aria-pressed={state.view === "grid"} onClick={() => navigate({ ...state, view: "grid" })}>Grid</button>
              <span aria-hidden="true">/</span>
              <button type="button" aria-pressed={state.view === "list"} onClick={() => navigate({ ...state, view: "list" })}>List</button>
            </div>
          </div>
        </div>
        {loading ? <div className="browse-empty"><p role="status">Loading search results…</p></div> :
          loadError && !results.length ? (
            <div className="browse-empty">
              <h2>Search results unavailable</h2>
              <p role="alert">We couldn’t load services. Try again with your current filters.</p>
              <button className="primary-button" type="button" onClick={() => retrySearch(async () => { await refreshState(); })}>Try again</button>
            </div>
          ) : results.length ? (
          <>
            {mismatch && <p role="status" className="search-compare-warning">Compare services in the same category.</p>}
            <div className={state.view === "list" ? "browse-list" : "browse-grid"}>
              {results.slice((page - 1) * 8, page * 8).map((listing) => (
                <ResultCard key={listing.id} listing={listing} href={serviceHref(listing.id, state)} save={data.user ? {
                  active: data.saved.includes(listing.id), onChange: () => void togglePreference("saved", listing.id),
                } : { signInHref: "/sign-in?returnTo=" + encodeURIComponent(searchHref(state)) }} compare={{
                  checked: selected.includes(listing.id),
                  disabled: selected.length === 3 && !selected.includes(listing.id),
                  onChange: () => setMismatch(!toggle(listing.id)),
                }} />
              ))}
            </div>
            <nav className="browse-pagination search-pages" aria-label="Result pages">
              {pages > 1 && <button className="secondary-button" disabled={page === 1} onClick={() => navigate({ ...state, page: page - 1 }, true)}>Previous</button>}
              <span>Page {page} of {pages}</span>
              {pages > 1 && <button className="secondary-button" disabled={page === pages} onClick={() => navigate({ ...state, page: page + 1 }, true)}>Next</button>}
            </nav>
          </>
        ) : (
          <div className="browse-empty">
            <h2>No results found</h2>
            <p>Try changing your filters or search terms.</p>
            <button className="primary-button" type="button" onClick={() => navigate({ ...state, q: "", category: "default", filters: {}, offer: false })}>Clear filters</button>
          </div>
        )}
      </section>
      {compared.length > 0 && (
        <aside className="compare-tray" aria-label="Compare selections">
          <div>
            <strong>Compare selections</strong> <span>{compared.length} of 3 selected</span>
            <ul>{compared.map(({ id, name }) => (
              <li key={id}><button type="button" aria-label={"Remove " + name} onClick={() => toggle(id)}>{name} ×</button></li>
            ))}</ul>
          </div>
          {compared.length > 1 ? <Link href={"/compare?services=" + selected.join(",")} className="primary-button">Compare ({compared.length})</Link>
            : <button type="button" className="primary-button" disabled>Compare (1)</button>}
        </aside>
      )}
    </div>
  );
}

function SearchBar({ state, navigate }: { state: SearchState; navigate: (next: SearchState) => void }) {
  const query = state.q || (categories.find(({ id }) => id === state.category)?.name ?? "");
  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = String(new FormData(event.currentTarget).get("q") ?? "").trim().slice(0, 100);
    const exactCategory = categoryForLabel(q);
    const category = !q ? "default" : exactCategory === "default" ? state.category : exactCategory;
    const filters = category === state.category ? state.filters : sharedFilters(state.filters);
    navigate({ ...state, q, category, filters });
  }

  return (
    <form className="browse-searchbar" role="search" onSubmit={submitSearch}>
      <label className="sr-only" htmlFor="browse-query">Search services or businesses</label>
      <input className="browse-query" id="browse-query" name="q" key={query} type="search"
        maxLength={100} defaultValue={query} placeholder="Search services" />
      <button type="submit" className="browse-submit" aria-label="Search">
        <Image src="/search/search.svg" alt="" width={38} height={38} unoptimized />
      </button>
    </form>
  );
}
