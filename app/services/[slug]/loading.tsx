import { Shell } from "../../discovery/shell";

export default function Loading() {
  return <Shell mainId="service-loading-main"><div className="service-page" aria-busy="true">
    <p className="service-breadcrumbs" role="status">Loading service details</p>
    <div className="service-hero" aria-hidden="true">
      <div className="browse-skeleton service-photo-skeleton" />
      <div className="browse-skeleton service-panel-skeleton" />
    </div>
  </div></Shell>;
}
