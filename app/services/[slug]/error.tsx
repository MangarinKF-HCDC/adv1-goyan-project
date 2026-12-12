"use client";
import { Shell } from "../../discovery/shell";
import { Recovery } from "../../discovery/recovery";

export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return <Shell experience><Recovery surface="Service details" retry={retry} /></Shell>;
}

