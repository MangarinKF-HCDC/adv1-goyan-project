import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Shell } from "../../discovery/shell";
import { allowedWorkspacePath } from "../../features/business-routes";
import { WorkspaceExperience } from "../../features/workspace";
import { getUser } from "../../data/auth";
import { SignInBoundary } from "../../features/sign-in-boundary";

export default function Page(props: PageProps<"/business/[[...section]]">) {
  return <Suspense fallback={<Shell experience><p className="demo-loading">Loading Business Workspace…</p></Shell>}><WorkspacePage {...props} /></Suspense>;
}

async function WorkspacePage({ params, searchParams }: PageProps<"/business/[[...section]]">) {
  const [{ section: path = [] }, raw, user] = await Promise.all([params, searchParams, getUser()]);
  if (!allowedWorkspacePath(path)) notFound();
  const query = Object.fromEntries(Object.entries(raw).flatMap(([key, value]) => typeof value === "string" ? [[key, value]] : []));
  const suffix = new URLSearchParams(query).toString();
  const href = "/business" + (path.length ? "/" + path.map(encodeURIComponent).join("/") : "") + (suffix ? "?" + suffix : "");
  if (user?.role !== "business") return <Shell experience><SignInBoundary role="Business" href={href} businessSetup={path[0] === "onboarding"} /></Shell>;
  return <WorkspaceExperience path={path} query={query} />;
}

