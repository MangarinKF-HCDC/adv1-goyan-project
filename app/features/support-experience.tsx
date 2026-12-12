"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { supportTopics } from "../data/support-topics";
import { Empty, Heading, Icon, Panel } from "./ui";
import { useSession } from "./site-controls";
import "./support-frames.css";

const helpTopics = [
  { question: "How do I change a booking?", answer: "Open My Bookings and select your reservation. Confirmed upcoming bookings show rescheduling options. You can also message the business." },
  { question: "How does payment work?", answer: "Pay your business at the venue. Your receipt appears in History once the business records the payment." },
  { question: "How do I update my account?", answer: "Go to Account settings to edit contact details, adjust profile visibility, or change your password." },
  { question: "How do I publish a business listing?", answer: "Complete business setup, upload your permit and ID, and add your first listing with services and availability." },
  { question: "How do I report a safety concern?", answer: "Use the contact form and choose Safety. Include the booking reference and describe the concern." },
];

const helpCards = [
  ["Bookings", "Manage an existing booking", "booking", "calendar"],
  ["Payments", "Charges and refunds", "payment", "check"],
  ["Account", "Profile and sign-in", "account", "user"],
  ["Business", "Listings and verification", "business", "pin"],
  ["Safety", "Report a concern", "safety", "lock"],
] as const;

function SupportChatLink({ className }: { className: string }) {
  const session = useSession();
  const href = session?.user?.role === "business" ? "/business/messages?thread=workspace-support" : "/account/messages?thread=support";
  return <Link href={href} className={className}>Chat with support</Link>;
}

export function HelpExperience() {
  const [query, setQuery] = useState("");
  const topics = helpTopics.filter(({ question, answer }) => (question + " " + answer).toLowerCase().includes(query.trim().toLowerCase()));
  return <div className="help-page support-frame">
    <Panel className="support-hero">
      <p className="support-kicker">GoYan support</p>
      <Heading title="How can we help?" />
      <p>Find answers about bookings, payments, and your account.</p>
      <form className="support-search" role="search" onSubmit={(event) => { event.preventDefault(); document.getElementById("faq")?.focus(); }}>
        <label className="sr-only" htmlFor="support-query">Search help articles</label>
        <input id="support-query" type="search" placeholder="Search for a question or topic" value={query} onChange={(event) => setQuery(event.target.value)} />
        <button className="primary-button" type="submit">Search <span aria-hidden="true">↗</span></button>
      </form>
    </Panel>
    <section aria-labelledby="support-topics-heading">
      <h2 id="support-topics-heading">Browse help topics</h2>
      <nav className="support-topics" aria-label="Help topics">
        {helpCards.map(([name, description, term, icon]) => <a key={name} href="#faq" onClick={() => setQuery(term)}>
          <Icon name={icon} /><strong>{name}</strong><small>{description}</small></a>)}
        <Link href="/help/contact"><Icon name="mail" /><strong>Other</strong><small>Find more support</small></Link>
      </nav>
    </section>
    <section aria-labelledby="faq" className="support-faq">
      <h2 id="faq" tabIndex={-1}>Frequently asked questions</h2>
      {topics.length ? topics.map((item) => <details className="faq-item" key={item.question} name="help-faq">
        <summary>{item.question}</summary><p>{item.answer}</p>
      </details>) : <Panel><Empty title="No matching articles"><p>Try a different keyword or contact support.</p></Empty></Panel>}
    </section>
    <Panel>
      <h2>Still need a hand?</h2>
      <div className="demo-actions support-actions"><SupportChatLink className="primary-button" />
        <Link href="/help/contact" className="secondary-button">Contact us</Link></div>
    </Panel>
  </div>;
}

export function ContactExperience() {
  const [sent, setSent] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const fields = new FormData(event.currentTarget);
    if (!String(fields.get("name") ?? "").trim() || !message.trim()) {
      setError("Enter your name and a message.");
      return;
    }
    setError("");
    setSending(true);
    try {
      const response = await fetch("/api/support", { method: "POST", body: fields });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not submit your request.");
      setSent(result.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not submit your request.");
    } finally {
      setSending(false);
    }
  }

  return <div className="support-frame support-contact">
    <header><p className="support-kicker">Support</p><Heading title="Contact us" />
      <p>Send a request to GoYan support.</p></header>
    {sent ? <Panel className="demo-stack support-contact-success">
        <span className="inbox-avatar" aria-hidden="true"><Icon name="check" /></span>
        <h2 role="status">Support request submitted</h2>
        <p>Reference <strong>{sent}</strong></p>
        <Link href="/help" className="primary-button">Back to help</Link>
      </Panel> : <div className="support-contact-columns">
      <Panel className="demo-stack">
        <h2>Tell us what happened</h2>
        <form className="demo-form" onSubmit={send}>
          <div className="demo-fields">
            <label>Full name<input name="name" placeholder="Your name" maxLength={80} required /></label>
            <label>Email address<input name="email" type="email" placeholder="you@example.com" maxLength={120} required /></label>
          </div>
          <label>Topic<select name="topic" required defaultValue=""><option value="">Select a topic</option>
            {supportTopics.map((topic) => <option key={topic}>{topic}</option>)}
          </select></label>
          <label>Message<textarea name="message" rows={5} placeholder="Include your booking ID if you have one." maxLength={1000} required value={message} onChange={(event) => setMessage(event.target.value)} /></label>
          <small className="support-counter">{message.length} / 1,000</small>
          <label>Attachment (optional)<input name="attachment" type="file" accept=".pdf,.jpg,.jpeg,.png" /><small>PDF, JPG, or PNG, up to 5 MB.</small></label>
          {error && <p className="demo-error" role="alert">{error}</p>}
          <button className="primary-button" disabled={sending}>{sending ? "Sending…" : "Send request"}</button>
        </form>
      </Panel>
      <Panel className="demo-stack"><h2>Other ways to get help</h2>
        <Link href="/help" className="secondary-button">Visit the help center</Link>
        <SupportChatLink className="secondary-button" />
      </Panel>
    </div>}
  </div>;
}
