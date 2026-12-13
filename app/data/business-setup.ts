import type { State } from "./types";

type Setup = Pick<State, "user" | "onboarding" | "workspaceSettings">;

export function businessSetupPath(state: Setup) {
  const { onboarding, workspaceSettings, user } = state;
  if (onboarding.complete === true) return "/business";
  const phone = String(workspaceSettings.phone || user?.phone || "").trim();
  const address = String(workspaceSettings.address ?? "").trim();
  const city = String(workspaceSettings.city ?? "").trim();
  if (onboarding.step < 1 || !phone || !address) return "/business/onboarding";
  if (onboarding.step >= 2 && onboarding.verificationId) {
    return city ? "/business/onboarding/first-listing" : "/business/onboarding";
  }
  return "/business/onboarding/verification";
}
