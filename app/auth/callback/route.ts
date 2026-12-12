import { connection } from "next/server";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { stagingSupabase } from "../../data/supabase-client";

export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const cloud = await stagingSupabase();
  const hash = url.searchParams.get("token_hash"), type = url.searchParams.get("type");
  const code = url.searchParams.get("code");
  if (code) {
    const result = await cloud.auth.exchangeCodeForSession(code);
    if (!result.error && result.data.user) {
      if (url.searchParams.get("flow") === "recovery") {
        (await cookies()).set("goyan-recovery",result.data.user.id,{httpOnly:true,sameSite:"lax",secure:url.protocol==="https:",path:"/",maxAge:900});
        return NextResponse.redirect(new URL("/forgot-password?token=recovery",url));
      }
      return NextResponse.redirect(new URL("/sign-in?confirmed=1",url));
    }
  }
  // Explicit token-hash templates work on another device, without relying on a PKCE verifier cookie.
  if (hash && (type === "recovery" || type === "email")) {
    const result = await cloud.auth.verifyOtp({token_hash:hash,type});
    if (!result.error && result.data.user) {
      if (type === "recovery") {
        (await cookies()).set("goyan-recovery",result.data.user.id,{httpOnly:true,sameSite:"lax",secure:url.protocol==="https:",path:"/",maxAge:900});
        return NextResponse.redirect(new URL("/forgot-password?token=recovery",url));
      }
      return NextResponse.redirect(new URL("/sign-in?confirmed=1",url));
    }
  }
  return NextResponse.redirect(new URL("/sign-in?link=expired",url));
}
