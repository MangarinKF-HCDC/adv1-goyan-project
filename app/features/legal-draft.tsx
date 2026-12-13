import Link from "next/link";
import { Shell } from "../discovery/shell";
import { Heading, Panel } from "./ui";

const terms = [
  ["using-goyan", "Using GoYan!", "GoYan helps customers find services and request bookings from businesses. Keep your account details up to date."],
  ["payment", "Bookings and payments", "Review the service, schedule, and total before you request a booking. Pay the business directly at the venue."],
  ["cancellation", "Changes and cancellations", "Read the listing’s booking policy. My Bookings shows the changes available for each reservation."],
  ["community", "Community standards", "Keep reviews relevant to the booking and communicate respectfully in messages."],
  ["contact", "Contact", "Visit the Help Center if you have questions about your reservation or workspace."],
];
const privacy = [
  ["information", "Information you provide", "GoYan stores account details and information you provide for bookings, support requests, and business verification. Google is GoYan's only social sign-in option. If you use it, GoYan uses the account identifier and available profile details, such as your name and email, to sign you in."],
  ["use", "How information is used", "When you book, your contact details and booking note are shared with the business. Business verification documents are kept private for review."],
  ["choices", "Your choices", "Use Account settings to manage your profile. Follow the Data Deletion Instructions to request deletion even if you cannot sign in or do not have a GoYan password."],
  ["storage", "Storage and access", "The GoYan server stores account and booking records. Account access requires a signed-in session."],
  ["contact", "Contact", "Use the Help Center to ask about your account data and privacy settings."],
];

export function LegalDraft({ type }: { type: "privacy" | "terms" }) {
  const isPrivacy = type === "privacy";
  const sections = isPrivacy ? privacy : terms;
  return <Shell experience variant="contained"><div className="legal-frame">
    <p className="public-kicker">Legal</p>
    <Heading title={isPrivacy ? "Privacy Policy" : "Terms of use"} />
    <div className="legal-columns">
      <Panel className="legal-nav">
        <h2>On this page</h2>
        <nav aria-label="On this page"><ol>{sections.map(([id, label], index) => <li key={id}>
          <a href={"#" + id}><span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>{label}</a>
        </li>)}</ol></nav>
      </Panel>
      <Panel className="legal-content">
        {sections.map(([id, label, body]) => <section id={id} key={id}><h2>{label}</h2><p>{body}</p></section>)}
        {isPrivacy && <p><Link href="/data-deletion">Data Deletion Instructions</Link></p>}
        <Link className="secondary-button" href={isPrivacy ? "/terms" : "/privacy"}>
          {isPrivacy ? "Read terms of use" : "Read privacy policy"}
        </Link>
      </Panel>
    </div>
  </div></Shell>;
}

