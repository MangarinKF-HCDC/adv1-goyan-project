"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { authRequest } from "./auth-experience";
import { resetBookingDrafts } from "./booking-draft";
import { Icon } from "./ui";
import { ownProfile, ProfileAvatar } from "./profile-identity";
import { changeDemo, refreshState, useDemoData, useDemoReady } from "./store";
import { isUnread, notificationsFor } from "./notifications";
import { MarkAllNotifications, NotificationList } from "./notification-center";

export async function signOut() {
  await authRequest("sign-out");
  resetBookingDrafts();
  await refreshState(true);
}

export function useSession() {
  const { user } = useDemoData();
  return useDemoReady() ? { user } : null;
}

export function SiteControls({ landing = false, workspace = false }: { landing?: boolean; workspace?: boolean } = {}) {
  const session = useSession();
  const user = session?.user;
  const data = useDemoData();
  const { read } = data;
  const identity = ownProfile(data);
  const notifications = notificationsFor(data);
  const router = useRouter();
  const account = useRef<HTMLDetailsElement>(null);
  const notice = useRef<HTMLDetailsElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      for (const element of [account.current, notice.current]) {
        if (element && event.target instanceof Node && !element.contains(event.target)) element.open = false;
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);
  return <div className="site-controls">
    {landing && !user && <div className="guest-landing-actions">
      <Link href="/sign-in">Sign in</Link><Link className="primary-button" href="/sign-up?type=business">List your business</Link>
    </div>}
    {landing && user?.role === "business" && <Link className="primary-button" href="/business">Business Workspace</Link>}
    {(user?.role === "personal" || workspace && user?.role === "business") && <details ref={notice} className="site-menu" onKeyDown={closeOnEscape}>
      <summary aria-label="Notifications" className="account-button"><Icon name="bell" business={workspace} />{notifications.some((item) => isUnread(item, read)) && <span className="unread-dot" />}</summary>
      <div className="site-menu-panel site-notice-panel" aria-label="Notifications preview">
        <div className="site-notice-heading"><h2>Notifications</h2><MarkAllNotifications /></div>
        {notifications.length ? <NotificationList items={notifications} onOpen={() => { if (notice.current) notice.current.open = false; }} /> :
          <p>No notifications yet.</p>}
        {user.role === "personal" && <Link className="secondary-button" href="/account/notifications" onClick={() => { if (notice.current) notice.current.open = false; }}>See all notifications</Link>}
      </div>
    </details>}
    <details ref={account} className="site-menu" onKeyDown={closeOnEscape}>
      <summary className="account-button" aria-label="Your account">
        {user ? <ProfileAvatar {...identity} className="account-profile-avatar" /> : <Icon name="user" />}
      </summary>
      <div className="site-menu-panel" onClick={(event) => {
        if (event.target instanceof Element && event.target.closest("a") && account.current) account.current.open = false;
      }}>
        {user ? <>
          <strong>{identity.name}</strong>
          <Link href={user.role === "business" ? data.onboarding.step > 0 ? "/businesses/" + user.id : "/business/onboarding" : "/profiles/" + user.id}>Profile</Link>
          <Link href={user.role === "business" ? "/business/messages" : "/account/messages"}>Messages</Link>
          <Link href={user.role === "business" ? "/business/calendar" : "/account/bookings"}>My Bookings</Link>
          <Link href="/account/saved?tab=following">Following</Link>
          <Link href="/account/saved">Saved</Link>
          <Link href={user.role === "business" ? "/business/transactions" : "/account/history"}>History</Link>
          <Link href={user.role === "business" ? "/business/settings" : "/account/settings"}>Settings</Link>
          <button className="site-sign-out" type="button" onClick={async () => {
            try {
              await signOut();
              if (account.current) account.current.open = false;
              router.replace("/");
              router.refresh();
            } catch { setError("Could not sign out. Try again."); }
          }}>Sign Out</button>
          {error && <p role="alert">{error}</p>}
        </> : <><Link href="/sign-in">Sign in</Link><Link href="/sign-up">Create an account</Link><Link href="/sign-up?type=business">List your business</Link></>}
      </div>
    </details>
  </div>;
}

function closeOnEscape(event: React.KeyboardEvent<HTMLDetailsElement>) {
  if (event.key === "Escape" && event.currentTarget.open) {
    event.currentTarget.open = false;
    event.currentTarget.querySelector("summary")?.focus();
  }
}

export function FloatingChat() {
  const launcher = useRef<HTMLDetailsElement>(null);
  const session = useSession();
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  const canSend = session?.user?.role === "personal";
  const close = () => {
    if (launcher.current) {
      launcher.current.open = false;
      launcher.current.querySelector("summary")?.focus();
    }
  };
  return <div className="floating-chat">
    <details ref={launcher} onKeyDown={closeOnEscape}>
      <summary className="chat-launcher" aria-label="Open chat">Open chat</summary>
      <section className="floating-chat-panel" aria-label="GoYan! Support">
        <header><Icon name="chat" /><div><h2>GoYan! Support</h2><p>Help with your booking</p></div>
          <button type="button" onClick={close} aria-label="Close chat"><Icon name="close" /></button></header>
        <div className="floating-chat-body">
          <p>Hi! How can we help?</p>
          <div className="demo-actions"><Link className="secondary-button" href="/help" onClick={close}>Booking help</Link>
            <Link className="secondary-button" href="/help/contact" onClick={close}>Contact us</Link></div>
          {sent && <p role="status">Message sent.</p>}
        </div>
        {canSend ? <form className="inbox-compose" onSubmit={async (event) => {
          event.preventDefault();
          if (!text.trim()) return;
          const saved = await changeDemo((data) => ({ ...data, messages: [...data.messages, {
            id: crypto.randomUUID(), thread: "support", sender: "personal", at: new Date().toISOString(), text: text.trim(),
          }] }));
          if (saved) { setText(""); setSent(true); }
        }}>
          <input placeholder="Type a message…" aria-label="Support message" maxLength={1000} value={text} onChange={(event) => { setText(event.target.value); setSent(false); }} />
          <button type="submit" className="primary-button" disabled={!text.trim()}>Send</button>
        </form> : <Link className="secondary-button" href={session?.user?.role === "business" ?
          "/business/messages?thread=workspace-support" : "/sign-in?returnTo=/account/messages%3Fthread%3Dsupport"} onClick={close}>
          {session?.user?.role === "business" ? "Open workspace support" : "Sign in to message support"}
        </Link>}
      </section>
    </details>
  </div>;
}

