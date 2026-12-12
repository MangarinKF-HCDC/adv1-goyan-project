"use client";

import { useSyncExternalStore } from "react";
import { getDemoData, publicListings } from "../features/store";
import type { Listing } from "../data/listing-types";

const key = "goyan-compared-services";
const changed = "goyan-compare-change";
let fallback = "";

function snapshot() {
  try { return window.sessionStorage.getItem(key) ?? fallback; }
  catch { return fallback; }
}

function subscribe(callback: () => void) {
  window.addEventListener(changed, callback);
  return () => window.removeEventListener(changed, callback);
}

export function resetCompare() {
  fallback = "";
  try { window.sessionStorage.removeItem(key); } catch { /* The in-memory value was cleared. */ }
  window.dispatchEvent(new Event(changed));
}

export function replaceCompareSelection(value: string) {
  if (snapshot() === value) return;
  fallback = value;
  try { window.sessionStorage.setItem(key, value); } catch { /* The in-memory selection is still available. */ }
  window.dispatchEvent(new Event(changed));
}

export function comparison(value: string, entries: Listing[] = []) {
  const requested = [...new Set(value.split(",").map((id) => id.trim()).filter(Boolean))].slice(0, 10);
  const matches = requested.flatMap((id) => entries.find((entry) => entry.id === id) ?? []);
  const compatible = matches.filter((entry) => entry.categoryId === matches[0]?.categoryId);
  return { valid: compatible.slice(0, 3), mismatch: compatible.length !== matches.length, limited: compatible.length > 3 };
}

export function useCompare(entries: Listing[] = []) {
  const { valid } = comparison(useSyncExternalStore(subscribe, snapshot, () => ""), entries);
  const selected = valid.map(({ id }) => id);
  function toggle(id: string) {
    const catalogue = publicListings(getDemoData());
    const existing = comparison(snapshot(), catalogue).valid;
    const candidate = catalogue.find((entry) => entry.id === id);
    const included = existing.some((item) => item.id === id);
    if (!included && (!candidate || existing.length === 3 || existing.some((item) => item.categoryId !== candidate.categoryId))) return false;
    const next = included ? existing.filter((item) => item.id !== id).map((item) => item.id) : [...existing.map((item) => item.id), id];
    replaceCompareSelection(next.join(","));
    return true;
  }
  return { selected, toggle };
}

