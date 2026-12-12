import { Suspense } from "react";
import { AuthPage } from "../features/auth-page";

export default function Page({ searchParams }: PageProps<"/sign-in">) {
  return <Suspense fallback={<main className="demo-loading">Loading account…</main>}><AuthPage mode="sign-in" searchParams={searchParams} /></Suspense>;
}

