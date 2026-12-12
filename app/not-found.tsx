import { Shell } from "./discovery/shell";
import { Recovery } from "./discovery/recovery";

export default function NotFound() {
  return <Shell experience><Recovery surface="Not found" /></Shell>;
}

