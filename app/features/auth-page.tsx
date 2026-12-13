import { cookies } from "next/headers";
import { Brand } from "./ui";
import { AuthExperience, type AuthMode } from "./auth-experience";
import { enabledSocialProviders } from "../data/oauth-config";
import "./auth-frames.css";

type Query = Promise<Record<string, string | string[] | undefined>>;

export async function AuthPage({ mode, searchParams }: { mode: AuthMode; searchParams: Query }) {
  const query = await searchParams;
  const recovery = mode === "forgot-password" && query.token === "recovery";
  const hasRecovery = recovery && Boolean((await cookies()).get("goyan-recovery")?.value);
  const notice = query.link === "expired" || (recovery && !hasRecovery) ? "expired" :
    mode === "sign-in" && query.oauth === "cancelled" ? "oauth-cancelled" :
    mode === "sign-in" && query.oauth === "error" ? "oauth-error" :
    mode === "sign-in" && query.confirmed === "1" ? "confirmed" : "";
  return <div className="auth-frame"><header><Brand /></header><main>
    <AuthExperience mode={mode} initialRole={query.type === "business" ? "business" : "personal"}
      returnTo={typeof query.returnTo === "string" ? query.returnTo : ""} token={hasRecovery ? "recovery" : mode === "verify" && typeof query.token === "string" ? query.token : ""} notice={notice}
      mailEnabled={true} socialProviders={enabledSocialProviders()} />
  </main></div>;
}
