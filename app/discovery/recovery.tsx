"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import "./recovery-frames.css";

const copyBySurface = {
  Home: ["Home", "We couldn’t load the homepage", "This looks temporary. Check your internet connection and try again."],
  Search: ["Search results", "We couldn’t load your results", "Try again to reload results with the same search and filters."],
  "Service details": ["Service details", "We couldn’t load this listing", "Try again to reload this listing and check its latest availability."],
  "Not found": ["Page not found", "What you can do", "Check the address, or return to the GoYan homepage to keep browsing."],
} as const;

export function Recovery({ surface, retry, target }: {
  surface: keyof typeof copyBySurface;
  retry?: () => void;
  target?: string;
}) {
  const router = useRouter();
  const missing = surface === "Not found";
  const [heading, title, detail] = copyBySurface[surface];

  return <div className="goyan-recovery-layout">
    <header className="goyan-recovery-heading">
      <p className="goyan-recovery-eyebrow">{missing ? "Error 404" : "Discover"}</p>
      <h1>{heading}</h1>
      {missing && <p className="goyan-recovery-details">This page or listing may have moved or been removed.</p>}
    </header>
    <section className="goyan-recovery-panel" aria-labelledby="discovery-recovery-title">
      <span className="goyan-recovery-badge" aria-hidden="true">!</span>
      <h2 id="discovery-recovery-title">{title}</h2>
      <p className="goyan-recovery-details">{detail}</p>
      {missing
        ? <Link className="goyan-recovery-action" href="/">Go to Home</Link>
        : <button className="goyan-recovery-action" type="button"
            onClick={retry ?? (() => target ? router.replace(target) : router.refresh())}>Try again</button>}
    </section>
  </div>;
}
