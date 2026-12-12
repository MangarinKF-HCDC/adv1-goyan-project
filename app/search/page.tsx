import type { Metadata } from "next";
import { parseSearch } from "../discovery/catalog";
import { Shell } from "../discovery/shell";
import { SearchExperience } from "./search-experience";

export const metadata: Metadata = { title: "Search services | GoYan!" };

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const query = await searchParams;
  const state = parseSearch(query);
  return <Shell mainId="search-main"><SearchExperience state={state} /></Shell>;
}

