import { categories } from "../home-data";
import type { Listing } from "../data/listing-types";
import type { Availability } from "../data/types";
import { available, isDate, isTime, type Block } from "../features/booking-model";
export { isDate, isTime };
export type { Listing };

const filterTitles = {
  default: "Filters", flights: "Flight filters", stays: "Stay filters", cars: "Car filters",
  salons: "Salon filters", restaurants: "Dining filters", workplaces: "Space filters",
} as const;

type Category = keyof typeof filterTitles;
type Filters = Record<string, string>;
export type SearchState = {
  category: Category;
  q: string;
  filters: Filters;
  sort: "recommended" | "price-asc" | "rating";
  view: "grid" | "list";
  page?: number;
  offer?: boolean;
};

const commonFields = [["date", "Booking date", "date"], ["time", "Time", "time"]] as const;
const catalogueFields = [
  ["guests", "Guests", "number"],
  ["minRating", "Minimum rating", ["4.5", "4.8"]],
  ["maxPrice", "Max price per guest (₱)", "number"],
] as const;
export const initialSearch: SearchState = { category: "default", q: "", filters: {}, sort: "recommended", view: "grid" };

export function categoryForLabel(label: string): Category {
  return categories.find(({ name }) => name.toLowerCase() === label.trim().toLowerCase())?.id ?? "default";
}

export function filterConfig(category: Category) {
  return { title: filterTitles[category], fields: [...commonFields, ...catalogueFields] };
}

type Query = Record<string, string | string[] | undefined>;
export function queryValue(query: Query, key: string) {
  const value = query[key];
  return typeof value === "string" ? value : "";
}

export function parseSearch(query: Query): SearchState {
  const requested = queryValue(query, "category");
  const category = Object.hasOwn(filterTitles, requested) ? requested as Category : "default";
  const q = Object.hasOwn(query, "q") ? queryValue(query, "q").trim().slice(0, 100) :
    categories.find(({ id }) => id === category)?.name ?? "";
  const filters: Filters = {};
  for (const [key, , control] of filterConfig(category).fields) {
    const value = queryValue(query, key).trim().slice(0, 80);
    if (!value) continue;
    if (control === "date" && !isDate(value)) continue;
    if (control === "time" && !isTime(value)) continue;
    const numericLimit = key === "maxPrice" ? /^[1-9]\d{0,7}$/ : /^[1-9]\d?$/;
    if (control === "number" && !numericLimit.test(value)) continue;
    if (typeof control !== "string" && !control.some((option) => option.toLowerCase() === value.toLowerCase())) continue;
    filters[key] = typeof control === "string" ? value : value.toLowerCase();
  }
  const sort = queryValue(query, "sort");
  return {
    category, q, filters,
    sort: sort === "price-asc" || sort === "rating" ? sort : "recommended",
    view: queryValue(query, "view") === "list" ? "list" : "grid",
    page: /^[1-9]\d{0,2}$/.test(queryValue(query, "page")) ? Number(queryValue(query, "page")) : 1,
    offer: queryValue(query, "offer") === "1",
  };
}

function searchParams(state: SearchState) {
  const params = new URLSearchParams();
  if (state.category !== "default") params.set("category", state.category);
  if (state.q || state.category !== "default") params.set("q", state.q);
  if (state.sort !== "recommended") params.set("sort", state.sort);
  if (state.view !== "grid") params.set("view", state.view);
  if (state.page && state.page > 1) params.set("page", String(state.page));
  if (state.offer) params.set("offer", "1");
  for (const [key] of filterConfig(state.category).fields) {
    if (state.filters[key]) params.set(key, state.filters[key]);
  }
  return params;
}

export function searchHref(state: SearchState = initialSearch) {
  const query = searchParams(state).toString();
  return query ? "/search?" + query : "/search";
}

export function parseSearchContext(value: string) {
  return parseSearch(Object.fromEntries(new URLSearchParams(value.slice(0, 4096))));
}

export function serviceHref(slug: string, search?: SearchState) {
  const params = new URLSearchParams();
  if (search) params.set("search", searchParams(search).toString());
  const query = params.toString();
  return "/services/" + slug + (query ? "?" + query : "");
}

export function findListings(search: SearchState, catalogue: Listing[] = [], bookings: Availability[] = [], blocks: Block[] = []) {
  const term = search.category !== "default" && categoryForLabel(search.q) === search.category ? "" : search.q.toLowerCase();
  return catalogue.filter((listing) => {
    if (search.offer && !listing.offer) return false;
    if (search.category !== "default" && listing.categoryId !== search.category) return false;
    if (!term.split(/\s+/).every((word) => (listing.name + " " + listing.category + " " + listing.city + " " + listing.services.map((option) => option.name).join(" ")).toLowerCase().includes(word))) return false;
    const { date, time, guests, minRating, maxPrice } = search.filters;
    if (guests && listing.capacity < Number(guests) || minRating && listing.rating < Number(minRating)) return false;
    const times = time ? [time] : listing.times;
    if (!date && time && !listing.times.includes(time)) return false;
    return listing.services.some((service) => (!maxPrice || service.price <= Number(maxPrice)) &&
      (!date || times.some((start) => available(listing, date, start, bookings, blocks, undefined, service.duration))));
  }).sort((a, b) => search.sort === "price-asc" ? a.price - b.price : search.sort === "rating" ? b.rating - a.rating : 0);
}

export function listingImage(listing: Listing) {
  return listing.image;
}

const pesos = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 });
export function formatPrice(amount: number) {
  return pesos.format(amount);
}
