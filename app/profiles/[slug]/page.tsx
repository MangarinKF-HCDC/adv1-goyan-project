import { stagingSupabase } from "../../data/supabase-client";
import { cloudError } from "../../data/cloud-runtime";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Shell } from "../../discovery/shell";
import { CustomerProfile } from "../../features/customer-profile";
import { getUser } from "../../data/auth";

export default function Page(props: PageProps<"/profiles/[slug]">) {
  return <Shell experience variant="contained"><Suspense fallback={<p role="status">Loading profile…</p>}>
    <Profile {...props} />
  </Suspense></Shell>;
}

async function Profile({ params, searchParams }: PageProps<"/profiles/[slug]">) {
  const [{ slug }, query, user] = await Promise.all([params, searchParams, getUser()]);
  {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(slug)) notFound();
    const cloud = await stagingSupabase(), result = await cloud.rpc("release_profile", { p_id: slug });
    if (result.error) cloudError(result.error);
    const profile = result.data;
    if (!profile) notFound();
    return <CustomerProfile slug={slug} tab={query.tab === "about" ? "about" : "reviews"} owner={user?.id === slug}
      name={profile.name} city={profile.city} photo={profile.photo} visible={profile.visible} reviews={profile.reviews} />;
  }
}
