import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cloudState } from "../../data/cloud-runtime";
import { parseSearchContext, queryValue } from "../../discovery/catalog";
import { Shell } from "../../discovery/shell";
import { parseBookingDraftId } from "../../features/booking-model";
import { ServiceExperience } from "./service-controls";

export const metadata = { title: "Service details | GoYan!" };

export default function Page(props: PageProps<"/services/[slug]">) {
  return <Shell><Suspense fallback={<p role="status">Loading service details…</p>}><ServiceDetails {...props} /></Suspense></Shell>;
}

async function ServiceDetails({ params, searchParams }: PageProps<"/services/[slug]">) {
  await connection();
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const found = (await cloudState()).listings.some((row) => row.entry.id === slug && row.status === "Published");
  if (!found) notFound();
  const search = parseSearchContext(queryValue(query, "search"));
  return <ServiceExperience slug={slug} search={search} selected={{
    date: queryValue(query, "date") || search.filters.date || "",
    time: queryValue(query, "time") || search.filters.time || "",
    serviceId: queryValue(query, "service"), preference: queryValue(query, "preference"),
    guests: Number(queryValue(query, "guests") || search.filters.guests || 1),
    draftId: parseBookingDraftId(queryValue(query, "draft")),
  }} />;
}
