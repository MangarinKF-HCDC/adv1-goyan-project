import { connection } from "next/server";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { stagingSupabase } from "../../data/supabase-client";
import { cloudState, cloudUser } from "../../data/cloud-runtime";
import { businessSetupPath } from "../../data/business-setup";

export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const flow = url.searchParams.get("flow");
  const destination = (path: string) => NextResponse.redirect(new URL(path,
    process.env.VERCEL_ENV === "production" ? "https://adv1-goyan.vercel.app" : url.origin));
  const afterConfirmation = async (verifiedId: string) => {
    try {
      const state = await cloudState();
      if (state.user?.id === verifiedId && state.user.role === "business") {
        return destination(businessSetupPath(state));
      }
    } catch {
      // A confirmed user can still sign in and resume setup if the state request fails.
    }
    return destination("/sign-in?confirmed=1");
  };
  if (flow === "oauth" && url.searchParams.has("error")) {
    return destination(url.searchParams.get("error") === "access_denied" ? "/sign-in?oauth=cancelled" : "/sign-in?oauth=error");
  }
  if (flow === "oauth" && !url.searchParams.get("code")) return destination("/sign-in?oauth=error");
  const cloud = await stagingSupabase();
  const hash = url.searchParams.get("token_hash"), type = url.searchParams.get("type");
  const code = url.searchParams.get("code");
  if (code) {
    const result = await cloud.auth.exchangeCodeForSession(code);
    if (!result.error && result.data.user) {
      if (flow === "oauth") {
        try {
          const user = await cloudUser();
          if (!user) return destination("/sign-in?oauth=error");
          return destination(user.role === "business" ? "/business" : "/account/bookings");
        } catch { return destination("/sign-in?oauth=error"); }
      }
      if (flow === "recovery") {
        (await cookies()).set("goyan-recovery",result.data.user.id,{httpOnly:true,sameSite:"lax",secure:url.protocol==="https:",path:"/",maxAge:900});
        return destination("/forgot-password?token=recovery");
      }
      return flow === "signup" ? afterConfirmation(result.data.user.id) : destination("/sign-in?confirmed=1");
    }
    if (flow === "oauth") return destination("/sign-in?oauth=error");
  }
  // Explicit token-hash templates work on another device, without relying on a PKCE verifier cookie.
  if (hash && (type === "recovery" || type === "email")) {
    const result = await cloud.auth.verifyOtp({token_hash:hash,type});
    if (!result.error && result.data.user) {
      if (type === "recovery") {
        (await cookies()).set("goyan-recovery",result.data.user.id,{httpOnly:true,sameSite:"lax",secure:url.protocol==="https:",path:"/",maxAge:900});
        return destination("/forgot-password?token=recovery");
      }
      return afterConfirmation(result.data.user.id);
    }
  }
  const recovery = url.searchParams.get("flow") === "recovery" || type === "recovery";
  return destination(recovery ? "/forgot-password?link=expired" : "/sign-in?link=expired");
}
