"use client";

import { useSyncExternalStore } from "react";
import type { Contact } from "./booking-model";

const storageKey = "goyan-booking-drafts";
const changed = "goyan-booking-draft-change";
const emptyContact: Contact = { name: "", mobile: "", email: "", note: "" };
let memory: Record<string, Contact> = {};

function readDrafts(): Record<string, Contact> {
  try {
    const stored = window.sessionStorage.getItem(storageKey);
    return stored ? JSON.parse(stored) ?? {} : memory;
  } catch {
    return memory;
  }
}

function writeDrafts(drafts: Record<string, Contact>) {
  memory = drafts;
  try {
    if (Object.keys(drafts).length) window.sessionStorage.setItem(storageKey, JSON.stringify(drafts));
    else window.sessionStorage.removeItem(storageKey);
  } catch { /* The open visit retains the draft in memory. */ }
  window.dispatchEvent(new Event(changed));
}

function subscribe(callback: () => void) {
  window.addEventListener(changed, callback);
  return () => window.removeEventListener(changed, callback);
}

function draftKey(ownerId: string, listingId: string, draftId: string) {
  return `${ownerId}/${listingId}/${draftId}`;
}

export function useBookingDraft(ownerId: string | undefined, listingId: string, draftId: string, defaults = emptyContact) {
  const key = ownerId && draftId ? draftKey(ownerId, listingId, draftId) : "";
  const saved = useSyncExternalStore(subscribe, () => key ? JSON.stringify(readDrafts()[key] ?? null) : "null", () => "null");
  return (JSON.parse(saved) as Contact | null) ?? defaults;
}

export function updateBookingDraft(ownerId: string, listingId: string, draftId: string, contact: Contact | null) {
  const drafts = { ...readDrafts() };
  const key = draftKey(ownerId, listingId, draftId);
  if (contact) drafts[key] = contact;
  else delete drafts[key];
  writeDrafts(drafts);
}

export function resetBookingDrafts() {
  writeDrafts({});
}
