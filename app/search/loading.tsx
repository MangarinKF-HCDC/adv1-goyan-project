import { Shell } from "../discovery/shell";
import "./quick-filters.css";

export default function Loading() {
  return <Shell mainId="search-loading-main">
    <div className="browse-search" aria-busy="true">
      <div className="browse-skeleton browse-search-skeleton" aria-hidden="true" />
      <div className="browse-skeleton browse-filter-skeleton" aria-hidden="true" />
      <section className="browse-results">
        <p className="browse-count" role="status">Loading results</p>
        <div className="browse-grid" aria-hidden="true">
          {[1, 2, 3].map((index) => <div key={index} className="browse-skeleton browse-card-skeleton" />)}
        </div>
      </section>
    </div>
  </Shell>;
}
