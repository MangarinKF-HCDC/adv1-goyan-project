import { Suspense } from "react";
import { AuthPage } from "../features/auth-page";

export default function Page({ searchParams }: PageProps<"/sign-up">) {
  return <Suspense fallback={<main className="demo-loading">Loading account…</main>}><AuthPage mode="sign-up" searchParams={searchParams} /></Suspense>;
}

