import { Brand } from "./ui";
import { AuthExperience, type AuthMode } from "./auth-experience";
import "./auth-frames.css";

type Query = Promise<Record<string, string | string[] | undefined>>;

export async function AuthPage({ mode, searchParams }: { mode: AuthMode; searchParams: Query }) {
  const query = await searchParams;
  return <div className="auth-frame"><header><Brand /></header><main>
    <AuthExperience mode={mode} initialRole={query.type === "business" ? "business" : "personal"}
      returnTo={typeof query.returnTo === "string" ? query.returnTo : ""} token={typeof query.token === "string" ? query.token : ""}
      mailEnabled={true} />
  </main></div>;
}
