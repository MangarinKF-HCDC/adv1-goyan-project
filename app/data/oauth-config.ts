export type SocialProvider = "google" | "facebook";

export function enabledSocialProviders() {
  return {
    google: process.env.GOYAN_OAUTH_GOOGLE_ENABLED === "1",
    facebook: process.env.GOYAN_OAUTH_FACEBOOK_ENABLED === "1",
  };
}

export function authCallbackUrl(requestUrl: string, flow: "signup" | "recovery" | "oauth") {
  const base = process.env.VERCEL_ENV === "production"
    ? "https://adv1-goyan.vercel.app"
    : new URL(requestUrl).origin;
  return new URL(`/auth/callback?flow=${flow}`, base).href;
}
