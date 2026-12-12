export const workspaceNavigation = [
  ["overview", "Overview", "grid"], ["listings", "Listings", "layers"], ["calendar", "Calendar", "calendar"],
  ["messages", "Messages", "chat"], ["reviews", "Reviews", "star"], ["announcements", "Announcements", "megaphone"],
  ["transactions", "Transactions", "receipt"], ["settings", "Settings", "settings"],
] as const;
export const businessSettingsSections = ["profile", "hours", "policies", "verification", "team", "payout", "security"];
export const listingSteps = ["Basics", "Photos", "Pricing", "Availability", "Policies", "Publish"];

export function allowedWorkspacePath(path: string[]) {
  const [section = "overview", child, detail, ...extra] = path;
  if (extra.length) return false;
  if (section === "onboarding") return !detail && (!child || ["verification", "first-listing"].includes(child));
  if (!workspaceNavigation.some(([key]) => key === section)) return false;
  if (section === "settings") return !detail && (!child || businessSettingsSections.includes(child));
  if (section === "listings") return (!child && !detail) || (child === "new" && !detail) || (child === "edit" && Boolean(detail));
  return !child && !detail;
}

