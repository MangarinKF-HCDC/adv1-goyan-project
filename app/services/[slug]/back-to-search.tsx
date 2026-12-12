"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { parseSearchContext, searchHref } from "../../discovery/catalog";

export function BackToSearch() {
  const search = parseSearchContext(useSearchParams().get("search") ?? "");
  return <Link href={searchHref(search)} className="primary-button">Back to search</Link>;
}
