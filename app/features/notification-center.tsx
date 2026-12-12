"use client";

import Link from "next/link";
import { useEffect } from "react";
import { isUnread, markNotificationsRead, notificationsFor, type Notification } from "./notifications";
import { useDemoData } from "./store";
import { Empty, Icon, Panel, Tabs } from "./ui";
import "./notification-center.css";

export function NotificationList({ items, onOpen }: { items: readonly Notification[]; onOpen?: () => void }) {
  const { read } = useDemoData();
  return <ul className="notification-list">{items.map((item) => {
    const unread = isUnread(item, read);
    return <li key={item.id}><Link className="notification-row" href={item.href} data-unread={unread || undefined}
      onClick={() => { if (unread) markNotificationsRead([item.id]); onOpen?.(); }}>
      <span className={"inbox-avatar notification-" + item.kind}><Icon name={item.icon} business={item.kind === "payments"} /></span>
      <span className="notification-copy"><strong>{item.title}</strong><small>{item.body}</small></span>
      <small className="notification-when">{item.when}</small>
      {unread && <span className="inbox-unread" aria-label="Unread" />}
    </Link></li>;
  })}</ul>;
}

export function MarkAllNotifications() {
  const data = useDemoData();
  const { read } = data;
  const notifications = notificationsFor(data);
  return <button className="secondary-button" type="button" disabled={!notifications.some((item) => isUnread(item, read))}
    onClick={() => markNotificationsRead(notifications.map(({ id }) => id))}>Mark all read</button>;
}

export function Notifications({ query }: { query: Record<string, string> }) {
  const data = useDemoData();
  const { read } = data;
  const notifications = notificationsFor(data);
  const requested = query.tab || query.filter;
  const filter = ["unread", "bookings", "messages"].includes(requested) ? requested : "all";
  const shown = notifications.filter((entry) => filter === "all" || filter === entry.kind || filter === "unread" && isUnread(entry, read));
  const open = query.open && notifications.some(({ id }) => id === query.open) ? query.open : "";
  const reply = data.reviewReplies.find((item) => open === "review-reply-" + item.id);
  useEffect(() => {
    if (open) void markNotificationsRead([open]);
  }, [open]);

  return <>
    <p className="notification-intro">Stay current on your bookings, messages, and followed businesses.</p>
    <div className="account-notifications">
      <div className="account-state-toolbar">
        <Tabs current={filter} label="Notification filters" items={["all", "unread", "bookings", "messages"].map((value) => ({
          value, label: value[0].toUpperCase() + value.slice(1), href: "/account/notifications?tab=" + value,
        }))} />
        <MarkAllNotifications />
      </div>
      {reply && <Panel className="review-reply"><h2>{reply.businessName} replied to your review</h2><p>{reply.reply}</p></Panel>}
      <Panel className="notification-feed">
        {shown.length ? <NotificationList items={shown} /> : <Empty title="You’re all caught up">
          <p>New activity will appear here.</p>
          <Link className="primary-button" href="/account/notifications">See all notifications</Link>
        </Empty>}
      </Panel>
    </div>
  </>;
}
