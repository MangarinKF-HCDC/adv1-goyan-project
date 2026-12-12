import { cookies } from "next/headers";
import { stagingSupabase } from "./supabase-client";
import { cloudError, cloudUser } from "./cloud-runtime";
import { email, phone, text } from "./input";
import { RequestError } from "./db";

function password(value: unknown) {
  if (typeof value !== "string" || value.length < 8 || value.length > 128) throw new RequestError("Use a password with 8–128 characters.");
  return value;
}
export async function cloudAuth(fields: Record<string, unknown>, request: Request) {
  const cloud = await stagingSupabase();
  const callback = new URL("/auth/callback", request.url).href;
  if (fields.action === "sign-out") {
    const result = await cloud.auth.signOut({ scope: "local" });
    if (result.error) throw new RequestError("Sign-out failed.", 503);
    (await cookies()).delete("goyan-recovery");
    return { user: null };
  }
  if (fields.action === "sign-in") {
    const result = await cloud.auth.signInWithPassword({ email: email(fields.email), password: text(fields.password,128) });
    if (result.error) throw new RequestError("The email or password is incorrect, or the email needs confirmation.", 401);
    return { user: await cloudUser() };
  }
  if (fields.action === "sign-up") {
    if (!["personal","business"].includes(String(fields.role)) || fields.consent !== true) throw new RequestError("Choose an account type and accept the terms.");
    const category = fields.role === "business" ? text(fields.category,20) : "default";
    if (!["default","flights","stays","cars","salons","restaurants","workplaces"].includes(category)) throw new RequestError("Choose a business category.");
    const custom = fields.role === "business" && category === "default" ? text(fields.customCategory,80).toLowerCase().replace(/\p{L}/u, c => c.toUpperCase()) : "";
    const result = await cloud.auth.signUp({ email: email(fields.email), password: password(fields.password), options: {
      emailRedirectTo: callback + "?flow=signup", data: { name: text(fields.name,80), phone: phone(fields.mobile), role: fields.role,
        business: fields.role === "business" ? text(fields.business,80) : "", category, customCategory: custom },
    } });
    if (result.error) throw new RequestError("Account creation failed. Check the details or try signing in.", 409);
    return { user: result.data.session ? await cloudUser() : null, mailEnabled: true };
  }
  if (fields.action === "forgot-password") {
    const result = await cloud.auth.resetPasswordForEmail(email(fields.email), { redirectTo: callback + "?flow=recovery" });
    if (result.error) throw new RequestError("Recovery email could not be sent. Try again later.",503);
    return { ok: true };
  }
  if (fields.action === "reset" || fields.action === "change-password") {
    const user = await cloudUser();
    if (!user) throw new RequestError("Open a new recovery link or sign in.",401);
    if (fields.action === "change-password") {
      const check = await cloud.auth.signInWithPassword({ email:user.email,password:text(fields.currentPassword,128) });
      if (check.error) throw new RequestError("The current password is incorrect.",401);
    } else if ((await cookies()).get("goyan-recovery")?.value !== user.id) throw new RequestError("Open a new recovery email link.",401);
    const result = await cloud.auth.updateUser({password:password(fields.password)});
    if (result.error) throw new RequestError("Password update failed. Try a different password or a new recovery link.",409);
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
