import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cloudState } from "../../data/cloud-runtime";
import { queryValue } from "../../discovery/catalog";
import { Shell } from "../../discovery/shell";
import { ProviderExperience } from "../../features/public-experience";

export default function Page(props: PageProps<"/businesses/[slug]">) {
  return <Shell experience variant="contained"><Suspense fallback={<p role="status">Loading business profile…</p>}><ProviderPage {...props} /></Suspense></Shell>;
}

async function ProviderPage({ params, searchParams }: PageProps<"/businesses/[slug]">) {
  await connection();
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  {
    const state = await cloudState();
    const id = state.listings.find((row) => row.entry.id === slug)?.businessId ?? slug;
    if (!state.profiles[id]) notFound();
    return <ProviderExperience slug={id} tab={queryValue(query, "tab")} />;
  }
}
