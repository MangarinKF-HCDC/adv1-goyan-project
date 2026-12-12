"use client";

import { useSyncExternalStore } from "react";
import { collections, emptyState, type Change, type Collection, type PrivateData, type State, type StateMutation } from "../data/types";
import { bookingTermsVersion, todayInManila, type Booking, type Contact, type Selection } from "./booking-model";
export type { Review, Message, WorkspaceListing, Announcement, State as DemoData } from "../data/types";

const events = new Set<() => void>();
let authoritative = emptyState;
let visible = emptyState;
let ready = false;
let error = "";
let loadError = "";
let stateTag = "";
let epoch = 0;
let revision = 0;
let loading: Promise<void> | undefined;
let writes: Promise<unknown> = Promise.resolve();
let poll: ReturnType<typeof setInterval> | undefined;
const pending: StateMutation[] = [];

function idOf(kind: Collection, item: State[Collection][number]) {
  return kind === "listings" && "entry" in item ? item.entry.id : "id" in item ? item.id : "";
}

function publish() {
  const next = { ...authoritative };
  for (const mutation of pending) {
    Object.assign(next, mutation.private);
    for (const change of mutation.records ?? []) {
      const rows = next[change.kind];
      const updated = rows.filter((item) => idOf(change.kind, item) !== change.id);
      Object.assign(next, { [change.kind]: change.value === null ? updated : [...updated, change.value] });
    }
  }
  visible = next;
  for (const listener of events) listener();
}

async function requestState<T>(init?: RequestInit): Promise<T> {
  const response = await fetch("/api/state", { cache: "no-store", ...init });
  const value = await response.json();
  if (!response.ok) throw new Error(value.error || "Could not save changes.");
  return value;
}

export async function refreshState(reset = false, force = false) {
  if (reset) {
    epoch++;
    loading = undefined;
    pending.splice(0);
    authoritative = emptyState;
    ready = false;
    error = "";
    loadError = "";
    stateTag = "";
    publish();
  }
  if (force) {
    await writes;
    await loading;
  }
  if (loading || pending.length) return loading;
  const current = epoch;
  const version = revision;
  loading = (async () => {
    try {
      const response = await fetch("/api/state", { cache: "no-store", headers: stateTag ? { "If-None-Match": stateTag } : undefined });
      const result = response.status === 304 ? null : await response.json();
      if (current !== epoch || version !== revision || pending.length) return;
      if (!response.ok && response.status !== 304) throw new Error(result?.error || "Could not load GoYan.");
      if (result) {
        authoritative = result as State;
        stateTag = response.headers.get("ETag") ?? "";
      } else if (!loadError) return;
      ready = true;
      loadError = "";
      publish();
    } catch (cause) {
      if (current !== epoch || version !== revision) return;
      ready = true;
      loadError = cause instanceof Error ? cause.message : "Could not load GoYan.";
      publish();
    } finally {
      if (current === epoch) loading = undefined;
    }
  })();
  return loading;
}

function subscribe(callback: () => void) {
  events.add(callback);
  if (!poll) {
    void refreshState();
    poll = setInterval(() => { if (document.visibilityState === "visible") void refreshState(); }, 5000);
    window.addEventListener("focus", onFocus);
  }
  return () => {
    events.delete(callback);
    if (!events.size) {
      clearInterval(poll);
      poll = undefined;
      window.removeEventListener("focus", onFocus);
    }
  };
}

function onFocus() { void refreshState(); }

export const getDemoData = () => visible;
export const bookingContact = (id: string) => getDemoData().bookingContacts[id];
export const useDemoReady = () => useSyncExternalStore(subscribe, () => ready, () => false);
export const useDemoData = () => useSyncExternalStore(subscribe, getDemoData, () => emptyState);
export const useDataError = () => useSyncExternalStore(subscribe, () => error, () => "");
export const useDataLoadError = () => useSyncExternalStore(subscribe, () => loadError, () => "");
export function clearDataError() { error = ""; publish(); }

export function workspaceBookings(data: State) {
  const owned = new Set(data.listings.filter((item) => item.businessId === data.user?.id).map((item) => item.entry.id));
  return data.bookings.filter((item) => owned.has(item.listingId));
}

export function changeDemo(update: (data: State) => State) {
  if (!visible.user) { error = "Sign in to save your changes."; publish(); return Promise.resolve(false); }
  const account = visible.user.id;
  const current = epoch;
  const before = visible;
  const after = update(before);
  const privatePatch: Partial<PrivateData> = {};
  const records: Change[] = [];
  const privateFields = ["saved", "following", "read", "settings", "workspaceSettings", "onboarding"] as const;
  for (const key of privateFields) {
    if (before[key] !== after[key] && JSON.stringify(before[key]) !== JSON.stringify(after[key])) Object.assign(privatePatch, { [key]: after[key] });
  }
  for (const kind of collections) {
    if (before[kind] === after[kind]) continue;
    const first = new Map(before[kind].map((item) => [idOf(kind, item), item]));
    const next = new Map(after[kind].map((item) => [idOf(kind, item), item]));
    for (const [id, value] of next) {
      if (first.get(id) !== value && JSON.stringify(first.get(id)) !== JSON.stringify(value)) records.push({ kind, id, value });
    }
    for (const id of first.keys()) if (!next.has(id)) records.push({ kind, id, value: null });
  }
  if (!Object.keys(privatePatch).length && !records.length) return Promise.resolve(true);
  const patch: StateMutation = { private: privatePatch, records };
  const wirePrivate: Record<string, unknown> = { ...privatePatch };
  for (const key of ["settings", "workspaceSettings"] as const) {
    if (!privatePatch[key]) continue;
    wirePrivate[key + "Changes"] = Object.fromEntries(Object.entries(privatePatch[key]).filter(([field, value]) => before[key][field] !== value));
    delete wirePrivate[key];
  }
  const preferenceChanges: Record<string, { add: string[]; remove: string[] }> = {};
  for (const key of ["saved", "following"] as const) {
    const next = privatePatch[key];
    if (!next) continue;
    preferenceChanges[key] = {
      add: next.filter((id) => !before[key].includes(id)),
      remove: before[key].filter((id) => !next.includes(id)),
    };
    delete wirePrivate[key];
  }
  if (Object.keys(preferenceChanges).length) wirePrivate.preferenceChanges = preferenceChanges;
  revision++;
  pending.push(patch);
  error = "";
  publish();
  const save = writes.then(async () => {
    if (current !== epoch) return false;
    try {
      const saved = await requestState<State>({
        method: "PATCH", headers: { "Content-Type": "application/json", "X-GoYan-Account": account }, body: JSON.stringify({ ...patch, private: wirePrivate }),
      });
      if (current === epoch) { stateTag = ""; authoritative = saved; }
      return current === epoch;
    } catch (cause) {
      if (current === epoch) error = cause instanceof Error ? cause.message : "Could not save changes.";
      return false;
    } finally {
      if (current === epoch) {
        pending.splice(pending.indexOf(patch), 1);
        publish();
      }
    }
  });
  writes = save;
  return save;
}

export function togglePreference(key: "saved" | "following", id: string) {
  return changeDemo((data) => ({
    ...data, [key]: data[key].includes(id) ? data[key].filter((item) => item !== id) : [...data[key], id],
  }));
}

export function bookingListing(data: State, id: string) { return data.listings.find((item) => item.entry.id === id)?.entry; }
export function publicListings(data: State) { return data.listings.filter((item) => item.status === "Published").map(({ entry }) => entry); }

export function publicAnnouncements(data: State, businessId: string) {
  const today = todayInManila();
  return data.announcements.filter((item) => item.businessId === businessId &&
    (item.status === "Published" || item.status === "Scheduled" && item.date <= today));
}

export async function confirmBooking(selection: Selection, requestId: string, contact: Contact, expectedTotal: number, acceptedTerms: boolean) {
  await writes;
  const current = epoch;
  const account = visible.user?.id ?? "";
  const { state, ...result } = await requestState<{ state: State; booking?: Booking; error?: "expired" | "slot" | "price" }>({
    method: "POST", headers: { "Content-Type": "application/json", "X-GoYan-Account": account },
    body: JSON.stringify({ selection, requestId, contact, expectedTotal, acceptedTerms, termsVersion: bookingTermsVersion }),
  });
  if (current === epoch) { revision++; stateTag = ""; authoritative = state; publish(); }
  return result;
}
