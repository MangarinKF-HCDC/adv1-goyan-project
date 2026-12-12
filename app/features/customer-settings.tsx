"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authRequest } from "./auth-experience";
import { todayInManila } from "./booking-model";
import { resetBookingDrafts } from "./booking-draft";
import { changeDemo, getDemoData, refreshState, useDemoData, type DemoData } from "./store";
import { signOut } from "./site-controls";
import { Icon, Modal, Panel, Tabs } from "./ui";

const sections = [
  ["profile", "Personal details", "Keep your contact details up to date for booking confirmations."],
  ["security", "Password and security", "Manage your password and current session."],
  ["privacy", "Privacy", "Manage what people can see and how we use your information."],
  ["notifications", "Notification preferences", "Choose which updates appear in GoYan."],
  ["payment", "Payment methods", "Pay the business directly at the venue."],
  ["delete", "Delete account", ""],
] as const;

const topics = [["Bookings", "Booking updates"], ["Messages", "Messages"], ["Announcements", "Announcements"]];
const profileFields = ["displayName", "city", "contactEmail", "mobile", "birthday", "address"];

function saveSettings(fields: DemoData["settings"]) {
  return changeDemo((data) => ({ ...data, settings: { ...data.settings, ...fields } }));
}

export function CustomerSettings({ section }: { section?: string }) {
  const [current, title, subtitle] = sections.find(([value]) => value === section) ?? sections[0];
  const [savedAt, setSavedAt] = useState(0);
  function saved() { setSavedAt((previous) => previous + 1); }

  return <div className="demo-settings-layout account-settings">
    <Panel className="account-settings-navigation"><h2>Preferences</h2><Tabs current={current} label="Settings sections"
      items={sections.map(([value, label]) => ({ value, label, href: "/account/settings/" + value }))} /></Panel>
    <Panel className="account-settings-content">
      <h2>{title}</h2>{subtitle && <p className="account-settings-intro">{subtitle}</p>}
      {current === "profile" && <PersonalDetails saved={saved} />}
      {current === "security" && <Security />}
      {current === "privacy" && <Privacy saved={saved} />}
      {current === "notifications" && <Channels saved={saved} />}
      {current === "payment" && <p>Pay at venue</p>}
      {current === "delete" && <div className="demo-stack account-delete-warning">
        <h3>Deleting your account is permanent</h3><p>Your contact details, reviews, and messages will be removed. Future bookings will be cancelled. Businesses keep booking and payment records with your personal details removed.</p>
        <Modal label="Delete my account" title="Delete your account?" className="danger-button" dialogClassName="account-booking-dialog">
          {(close) => <DeleteAccount close={close} />}
        </Modal>
      </div>}
      {savedAt > 0 && <div className="account-saved-feedback" key={savedAt}>
        <Modal label="Show save confirmation" title="Changes saved" initiallyOpen dialogClassName="account-booking-dialog">
          {(close) => <div className="demo-stack"><p>Your account preferences are up to date.</p>
            <div className="demo-actions"><button className="primary-button" type="button" onClick={close}>Done</button></div></div>}
        </Modal>
      </div>}
    </Panel>
  </div>;
}

function PersonalDetails({ saved }: { saved: () => void }) {
  const { settings, user } = useDemoData();
  const [photo, setPhoto] = useState(String(settings.profilePhoto ?? ""));
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const name = String(settings.displayName ?? user?.name ?? "");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = Object.fromEntries(profileFields.map((key) => [key, String(form.get(key) ?? "").trim()]));
    if (!values.displayName) { setError("Enter a full name."); return; }
    setError("");
    if (await saveSettings({ ...values, profilePhoto: photo })) saved();
  }

  return <form className="demo-form account-details-form" onSubmit={save}>
    <div className="account-photo-row">
      {photo ? <Image className="inbox-avatar" src={photo} alt="Profile photo" width={72} height={72} unoptimized /> :
        <span className="inbox-avatar" aria-hidden="true">{name[0]}</span>}
      <label className="account-photo-input"><span className="secondary-button">Upload photo</span>
        <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 1_000_000) {
            setError("Choose a JPEG, PNG or WebP image under 1 MB."); return;
          }
          setError("");
          setReading(true);
          const reader = new FileReader();
          reader.onload = () => { setPhoto(String(reader.result)); setReading(false); };
          reader.onerror = () => { setError("Could not open this photo."); setReading(false); };
          reader.readAsDataURL(file);
        }} /></label>
    </div>
    <div className="demo-fields">
      <label>Full name<input name="displayName" defaultValue={name} maxLength={80} required /></label>
      <label>Contact email<input name="contactEmail" type="email" defaultValue={String(settings.contactEmail ?? user?.email ?? "")} maxLength={180} required /></label>
      <label>Mobile number<input name="mobile" type="tel" defaultValue={String(settings.mobile ?? user?.phone ?? "")} maxLength={32} /></label>
      <label>Birthday<input name="birthday" type="date" max={todayInManila()} defaultValue={String(settings.birthday ?? "")} /></label>
      <label className="account-details-address">Address<input name="address" defaultValue={String(settings.address ?? "")} maxLength={240} placeholder="Enter your address" /></label>
      <label>Public city<input name="city" defaultValue={String(settings.city ?? "")} maxLength={80} /></label>
    </div>
    {error && <p className="demo-error" role="alert">{error}</p>}
    <button className="primary-button" disabled={reading}>Save changes</button>
  </form>;
}

function Security() {
  const { user } = useDemoData();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    setStatus("");
    setError("");
    if (form.get("new") !== form.get("confirm")) { setError("Your passwords do not match."); return; }
    try {
      await authRequest("change-password", { currentPassword: form.get("current"), password: form.get("new") });
      element.reset();
      setStatus("Password changed.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not change your password.");
    }
  }

  return <>
    <p>{user?.email} · {user?.emailVerified ? "Verified email" : "Email awaiting verification"}</p>
    <form className="demo-form" onSubmit={changePassword}>
      <label>Current password<input name="current" type="password" autoComplete="current-password" required /></label>
      <div className="demo-fields"><label>New password<input name="new" type="password" minLength={8} autoComplete="new-password" required /></label>
        <label>Confirm password<input name="confirm" type="password" minLength={8} autoComplete="new-password" required /></label></div>
      <button className="secondary-button">Change password</button>
    </form>
    <div className="demo-stack account-session"><h3>Current session</h3>
      <div className="account-session-row"><strong>This browser</strong>
        <button className="secondary-button" type="button" onClick={async () => {
          try { await signOut(); router.replace("/sign-in"); router.refresh(); }
          catch { setError("Could not end the current session. Try again."); }
        }}>Sign out</button></div>
    </div>
    {status && <p role="status" className="account-status"><Icon name="check" />{status}</p>}
    {error && <p role="alert" className="demo-error">{error}</p>}
  </>;
}

function saveSwitches(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  return saveSettings(Object.fromEntries(Array.from(event.currentTarget.elements).flatMap((element) =>
    element instanceof HTMLInputElement && element.type === "checkbox" ? [[element.name, element.checked]] : [])));
}

function Privacy({ saved }: { saved: () => void }) {
  const { settings } = useDemoData();
  return <form className="demo-form" onSubmit={async (event) => { if (await saveSwitches(event)) saved(); }}>
    {[
      ["publicProfile", "Profile visibility", "Let others view your public profile.", false],
      ["reviewName", "Show reviews under your name", "Use a shortened name on new reviews when this is off.", true],
    ].map(([key, label, help, fallback]) => <label className="account-preference" key={String(key)}>
      <span><strong>{label}</strong><small>{help}</small></span>
      <input type="checkbox" role="switch" name={String(key)} defaultChecked={Boolean(settings[String(key)] ?? fallback)} />
    </label>)}
    <div className="demo-actions">
      <button className="secondary-button" type="button" onClick={() => {
        const { user, settings, saved, following, bookings, bookingContacts, messages } = getDemoData();
        const data = { user, settings, saved, following, bookings, bookingContacts, messages };
        const href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
        const download = document.createElement("a");
        download.href = href; download.download = "goyan-account.json"; download.click();
        window.setTimeout(() => URL.revokeObjectURL(href), 1000);
      }}>Download my data</button>
      <button className="primary-button">Save changes</button>
    </div>
  </form>;
}

function Channels({ saved }: { saved: () => void }) {
  const { settings } = useDemoData();
  return <form className="demo-form" onSubmit={async (event) => { if (await saveSwitches(event)) saved(); }}>
    {topics.map(([key, title]) => <label className="account-preference" key={key}>
      <span>{title}</span><input type="checkbox" role="switch" name={key + "In app"} defaultChecked={settings[key + "In app"] !== false} />
    </label>)}
    <button className="primary-button">Save preferences</button>
  </form>;
}

function DeleteAccount({ close }: { close: () => void }) {
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  return <form className="demo-form" onSubmit={async (event) => {
    event.preventDefault();
    if (word !== "DELETE" || busy) return;
    const password = new FormData(event.currentTarget).get("password");
    setBusy(true);
    setError("");
    try {
      await authRequest("delete-account", { password });
      resetBookingDrafts();
      await refreshState(true);
      close(); router.replace("/"); router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete this account.");
      setBusy(false);
    }
  }}>
    <label>Current password<input required type="password" name="password" autoComplete="current-password" /></label>
    <label>Confirmation<input required placeholder="Type DELETE" value={word} onChange={(event) => setWord(event.target.value)} /></label>
    {error && <p role="alert" className="demo-error">{error}</p>}
    <div className="demo-actions"><button className="secondary-button" type="button" disabled={busy} onClick={close}>Keep my account</button>
      <button className="danger-button" disabled={word !== "DELETE" || busy}>Delete account</button></div>
  </form>;
}
