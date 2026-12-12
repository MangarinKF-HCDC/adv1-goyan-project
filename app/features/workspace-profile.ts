import { isTime } from "./booking-model";
import { categories } from "../home-data";
import type { Onboarding, Preferences } from "../data/types";
import type { Listing } from "../data/listing-types";

export function businessListingProfile(settings: Preferences, onboarding: Onboarding, existing?: Pick<Listing, "city">) {
  const configured = categories.find(({ id }) => id === (settings.category || onboarding.category));
  return {
    categoryId: configured?.id ?? "default" as const,
    category: configured?.name ?? (String(settings.customCategory || onboarding.customCategory || "").trim() || "Default"),
    city: String(settings.city || existing?.city || "").trim(),
  };
}

export function defaultListingPolicy(settings: Preferences) {
  return { cancellation: String(settings.defaultCancellation || ""), instructions: String(settings.defaultInstructions || ""),
    cancellationHours: parseCancellationHours(settings.defaultCancellationHours) };
}

export function parseCancellationHours(value: unknown) {
  if (typeof value !== "number" && (typeof value !== "string" || !/^\d{1,3}$/.test(value.trim()))) return undefined;
  const hours = Number(value);
  return Number.isInteger(hours) && hours >= 0 && hours <= 720 ? hours : undefined;
}

const pesoPrice = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
export function listingPriceLabel(price: number) {
  return "From " + pesoPrice.format(price).replace(/\.00$/, "") + " per guest";
}

export const businessWeekdays = [
  [1, "Monday"], [2, "Tuesday"], [3, "Wednesday"], [4, "Thursday"],
  [5, "Friday"], [6, "Saturday"], [0, "Sunday"],
] as const;

type WorkingDay = { open: boolean; start: string; end: string };

export function businessHours(value: unknown) {
  let stored: Record<string, WorkingDay> = {};
  if (typeof value === "string") {
    try { stored = JSON.parse(value) ?? {}; } catch { /* Use the default hours when saved hours are invalid. */ }
  }
  return Object.fromEntries(businessWeekdays.map(([day]) => {
    const entry = stored[day];
    const open = typeof entry?.open === "boolean" ? entry.open : day !== 0;
    const valid = isTime(entry?.start ?? "") && isTime(entry?.end ?? "") && entry.start < entry.end;
    return [day, { open, start: valid ? entry.start : "09:00", end: valid ? entry.end : "19:00" }];
  }));
}
