import { cookies } from "next/headers";
import { stagingSupabase } from "./supabase-client";
import { cloudError, cloudUser } from "./cloud-runtime";
import { email, phone, text } from "./input";
import { RequestError } from "./db";
import { authCallbackUrl, enabledSocialProviders, type SocialProvider } from "./oauth-config";

type AuthFailure = { code?: string; status?: number };
type AuthAction = "sign-up" | "sign-in" | "forgot-password" | "reset";

function authFailure(action: AuthAction, error: AuthFailure): never {
  const code = error.code ?? "unknown";
  // Keep diagnostics in server logs without exposing email addresses, passwords, or links.
  console.warn("GoYan auth", { action, code: /^[a-z0-9_]{1,64}$/.test(code) ? code : "unknown", status: error.status });
  if (error.status === 429 || ["over_email_send_rate_limit", "over_request_rate_limit"].includes(code)) {
    throw new RequestError("Too many requests. Wait a few minutes and try again.", 429);
  }
  if (action === "sign-up") {
    if (code === "weak_password") throw new RequestError("Choose a stronger password and try again.");
    if (code === "email_address_invalid") throw new RequestError("Enter a valid email address.");
    if (code === "signup_disabled") throw new RequestError("New GoYan signups are currently closed.", 503);
    if (code === "email_address_not_authorized" || code === "email_provider_disabled" || (error.status ?? 0) >= 500)
      throw new RequestError("Signup is temporarily unavailable. Try again later.", 503);
    throw new RequestError("Could not create an account. Check your details or try signing in.", 409);
  }
  if (action === "sign-in") {
    if (code === "email_not_confirmed") throw new RequestError("Confirm your email using the signup link, then sign in.", 401);
    if ((error.status ?? 0) >= 500) throw new RequestError("Sign-in is temporarily unavailable. Try again later.", 503);
    throw new RequestError("The email or password is incorrect.", 401);
  }
  if (action === "reset" && ["weak_password", "same_password"].includes(code)) {
    throw new RequestError("Choose a new, stronger password.");
  }
  throw new RequestError(action === "reset" ? "Could not update your password. Request a new reset link and try again." :
    "Could not send a reset link right now. Try again later.", action === "reset" ? 409 : 503);
}

function existingPassword(value: unknown) {
  if (typeof value !== "string" || !value.length || value.length > 128) throw new RequestError("Enter your password.");
  return value;
}

function password(value: unknown) {
  if (typeof value !== "string" || value.length < 8 || value.length > 128) throw new RequestError("Use a password with 8–128 characters.");
  return value;
}
export async function cloudAuth(fields: Record<string, unknown>, request: Request) {
  const cloud = await stagingSupabase();
  if (fields.action === "oauth") {
    const provider = fields.provider;
    if (provider !== "google" && provider !== "facebook") throw new RequestError("Choose a supported sign-in provider.");
    if (!enabledSocialProviders()[provider as SocialProvider]) throw new RequestError("This sign-in provider is unavailable.", 404);
    const result = await cloud.auth.signInWithOAuth({
      provider,
      options: { redirectTo: authCallbackUrl(request.url, "oauth"), skipBrowserRedirect: true },
    });
    if (result.error || !result.data.url) throw new RequestError("Could not start social sign-in. Try again.", 503);
    return { url: result.data.url };
  }
  if (fields.action === "sign-out") {
    const result = await cloud.auth.signOut({ scope: "local" });
    if (result.error) throw new RequestError("Sign-out failed.", 503);
    (await cookies()).delete("goyan-recovery");
    return { user: null };
  }
  if (fields.action === "sign-in") {
    const result = await cloud.auth.signInWithPassword({ email: email(fields.email), password: existingPassword(fields.password) });
    if (result.error) authFailure("sign-in", result.error);
    return { user: await cloudUser() };
  }
  if (fields.action === "sign-up") {
    if (!["personal","business"].includes(String(fields.role)) || fields.consent !== true) throw new RequestError("Choose an account type and accept the terms.");
    const category = fields.role === "business" ? text(fields.category,20) : "default";
    if (!["default","flights","stays","cars","salons","restaurants","workplaces"].includes(category)) throw new RequestError("Choose a business category.");
    const custom = fields.role === "business" && category === "default" ? text(fields.customCategory,80).toLowerCase().replace(/\p{L}/u, c => c.toUpperCase()) : "";
    const result = await cloud.auth.signUp({ email: email(fields.email), password: password(fields.password), options: {
      emailRedirectTo: authCallbackUrl(request.url, "signup"), data: { name: text(fields.name,80), phone: phone(fields.mobile), role: fields.role,
        business: fields.role === "business" ? text(fields.business,80) : "", category, customCategory: custom },
    } });
    if (result.error) authFailure("sign-up", result.error);
    return { user: result.data.session ? await cloudUser() : null, mailEnabled: true };
  }
  if (fields.action === "forgot-password") {
    const result = await cloud.auth.resetPasswordForEmail(email(fields.email), { redirectTo: authCallbackUrl(request.url, "recovery") });
    if (result.error) {
      if (["email_address_not_authorized", "user_not_found"].includes(result.error.code ?? "")) {
        console.warn("GoYan recovery mail unavailable", { code: result.error.code, status: result.error.status });
      } else authFailure("forgot-password", result.error);
    }
    return { ok: true };
  }
  if (fields.action === "reset" || fields.action === "change-password") {
    const user = await cloudUser();
    if (!user) throw new RequestError("Open a new recovery link or sign in.",401);
    if (fields.action === "change-password") {
      const check = await cloud.auth.signInWithPassword({ email:user.email,password:existingPassword(fields.currentPassword) });
      if (check.error) throw new RequestError("The current password is incorrect.",401);
    } else if ((await cookies()).get("goyan-recovery")?.value !== user.id) throw new RequestError("Open a new recovery email link.",401);
    const result = await cloud.auth.updateUser({password:password(fields.password)});
    if (result.error) authFailure("reset", result.error);
    (await cookies()).delete("goyan-recovery");
    return { ok:true };
  }
  if (fields.action === "delete-account") {
    const user = await cloudUser();
    if (!user || user.role !== "personal") throw new RequestError("Sign in with your personal account.",403);
    const check = await cloud.auth.signInWithPassword({email:user.email,password:text(fields.password,128)});
    if (check.error) throw new RequestError("The password is incorrect.",401);
    const result = await cloud.rpc("release_close_account");
    if (result.error) cloudError(result.error);
    await cloud.auth.signOut({scope:"local"});
    (await cookies()).delete("goyan-recovery");
    return {user:null};
  }
  throw new RequestError("Unknown account action.",400);
}
