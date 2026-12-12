import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Shell } from "../../discovery/shell";
import { getUser } from "../../data/auth";
import { AccountExperience } from "../../features/account-experience";
import { accountSections } from "../../features/account-routes";
import { SignInBoundary } from "../../features/sign-in-boundary";

export default function Page(props: PageProps<"/account/[[...section]]">) {
  return <Shell experience variant="contained"><Suspense fallback={<p className="demo-loading">Loading your account…</p>}><AccountPage {...props} /></Suspense></Shell>;
}

async function AccountPage({ params, searchParams }: PageProps<"/account/[[...section]]">) {
  const [path, query, user] = await Promise.all([params, searchParams, getUser()]);
  const [section = "bookings", child, ...extra] = path.section ?? [];
  if (!accountSections.includes(section) || extra.length || child && section !== "messages" && section !== "settings") notFound();
  const values = Object.fromEntries(Object.entries(query).flatMap(([key, value]) => typeof value === "string" ? [[key, value]] : []));
  const href = "/account/" + section + (child ? "/" + encodeURIComponent(child) : "");
  const requested = new URLSearchParams(values).toString();
  return user && (user.role === "personal" || section === "saved") ? <AccountExperience section={section} query={values} child={child} /> :
    <SignInBoundary role="Personal" href={href + (requested ? "?" + requested : "")} />;
}

