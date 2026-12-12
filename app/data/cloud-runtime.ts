import { stagingSupabase } from "./supabase-client";
import { RequestError } from "./db";
import { emptyState, type State, type User } from "./types";
import { listingPriceLabel } from "../features/workspace-profile";

export function cloudError(error: { code?: string; message?: string }): never {
  const safe = ["22023", "42501", "40001", "P0001", "P0002"].includes(error.code ?? "");
  throw new RequestError(safe ? error.message || "This action is unavailable." : "This feature needs the release database setup.",
    error.code === "42501" ? 403 : safe ? 409 : 503);
}
export async function cloudUser(): Promise<User | null> {
  const cloud = await stagingSupabase();
  const { data, error } = await cloud.auth.getUser();
  if (!data.user) {
    if (error && error.name !== "AuthSessionMissingError") throw new RequestError("Sign in again.", 401);
    return null;
  }
  const account = await cloud.rpc("release_account");
  if (account.error) cloudError(account.error);
  return account.data as User;
}
export async function cloudState(): Promise<State> {
  const cloud = await stagingSupabase();
  const result = await cloud.rpc("release_state");
  if (result.error) cloudError(result.error);
  const state: State = { ...emptyState, ...result.data };
  state.listings = state.listings.map((row) => ({ ...row, entry: { ...row.entry,
    priceLabel: listingPriceLabel(row.entry.price), closedDays: row.entry.closedDays ?? [], city: row.entry.city ?? "" } }));
  return state;
}
export async function cloudApply(fields: Record<string, unknown>) {
  const cloud = await stagingSupabase();
  const result = await cloud.rpc("release_apply", { p_patch: fields });
  if (result.error) cloudError(result.error);
  return cloudState();
}
export async function cloudReserve(fields: Record<string, unknown>) {
  const cloud = await stagingSupabase();
  const { data, error } = await cloud.rpc("release_request", { p_fields: fields });
  if (error?.code === "P0002") return { error: "price" };
  if (error?.code === "P0001") return { error: "slot" };
  if (error) cloudError(error);
  const state = await cloudState();
  return { booking: state.bookings.find((booking) => booking.id === data), state };
}
