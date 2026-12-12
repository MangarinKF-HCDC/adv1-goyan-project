import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "../features/ui";
import { FloatingChat, SiteControls } from "../features/site-controls";
import "./discovery.css";
import "./site-chrome.css";

export function Shell({ children, mainId = "main-content", experience = false, variant }: {
  children: ReactNode; mainId?: string; experience?: boolean; variant?: "compare" | "booking" | "contained";
}) {
  const header = variant ? "contained" : experience ? "compact" : "browse";
  return <div className={["browse-shell", experience && "experience-shell", variant && `${variant}-shell`].filter(Boolean).join(" ")}>
    <a className="skip-link" href={"#" + mainId}>Skip to main content</a>
    <SiteHeader variant={header} />
    <main id={mainId} className="browse-container" tabIndex={-1}>{children}</main>
    <SiteFooter variant={variant ? "contained" : experience ? "full" : "browse"} />
    {!experience && <FloatingChat />}
  </div>;
}

export function SiteHeader({ variant }: { variant: "landing" | "browse" | "compact" | "contained" }) {
  const compact = variant === "compact" || variant === "contained";
  return <header className={`site-header ${compact ? "frame-header" : "discovery-header"}${variant === "contained" ? " contained-header" : ""}`}>
    <Brand />
    <SiteControls landing={variant === "landing"} />
  </header>;
}

export function SiteFooter({ variant = "full" }: { variant?: "browse" | "contained" | "full" } = {}) {
  return <footer className={`site-footer${variant === "contained" ? " contained-footer" : ""}`}>
    <div className="footer-inner">
      <p>© 2026 GoYan! All rights reserved.</p>
      <nav aria-label="Help and contact">
        <Link href="/help/contact">Contact us</Link><Link href="/help">Support</Link>
        {variant !== "browse" && <Link href="/privacy">Privacy</Link>}
        {variant === "full" && <Link href="/terms">Terms</Link>}
      </nav>
    </div>
  </footer>;
}

