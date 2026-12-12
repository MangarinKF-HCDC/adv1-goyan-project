import { Suspense } from "react";
import { Shell } from "../discovery/shell";
import { queryValue } from "../discovery/catalog";
import { CompareExperience } from "./compare-experience";
import "./compare.css";

export const metadata = { title: "Compare services | GoYan!" };

export default function Page(props: PageProps<"/compare">) {
  return <Shell experience variant="compare"><Suspense fallback={<p className="demo-loading" role="status">Loading comparison…</p>}><ComparePage {...props} /></Suspense></Shell>;
}
async function ComparePage({ searchParams }: PageProps<"/compare">) {
  return <CompareExperience services={queryValue(await searchParams, "services").slice(0, 800)} />;
}

