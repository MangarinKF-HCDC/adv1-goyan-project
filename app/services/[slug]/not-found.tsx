import Link from "next/link";
import { Suspense } from "react";
import { Shell } from "../../discovery/shell";
import { BackToSearch } from "./back-to-search";

export default function ServiceNotFound() {
  return <Shell mainId="service-missing-main"><div className="browse-empty browse-missing">
    <h1>Service not found</h1>
    <p>This service is unavailable. Explore the other listings in search.</p>
    <Suspense fallback={<Link href="/search" className="primary-button">Back to search</Link>}>
      <BackToSearch />
    </Suspense>
  </div></Shell>;
}
