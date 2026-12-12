import { Suspense } from "react";
import { AuthPage } from "../features/auth-page";

export default function Page({ searchParams }: PageProps<"/verify">) {
  return <Suspense fallback={<main className="demo-loading">Loading account…</main>}><AuthPage mode="verify" searchParams={searchParams} /></Suspense>;
}

