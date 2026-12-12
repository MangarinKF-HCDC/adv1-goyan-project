import { Suspense } from "react";
import { AuthPage } from "../features/auth-page";

export default function Page({ searchParams }: PageProps<"/forgot-password">) {
  return <Suspense fallback={<main className="demo-loading">Loading account…</main>}><AuthPage mode="forgot-password" searchParams={searchParams} /></Suspense>;
}

