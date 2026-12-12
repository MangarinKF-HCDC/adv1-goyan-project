import { Suspense } from "react";
import { Shell } from "../../discovery/shell";
import { BookingExperience } from "../../features/booking-experience";
import { getUser } from "../../data/auth";
import { queryValue } from "../../discovery/catalog";
import "./booking.css";

export const metadata = { title: "Booking | GoYan!" };

export default function Page(props: PageProps<"/booking/[slug]">) {
  return <Shell experience variant="booking"><Suspense fallback={<p className="demo-loading" role="status">Loading your booking…</p>}><BookingPage {...props} /></Suspense></Shell>;
}

async function BookingPage({ params, searchParams }: PageProps<"/booking/[slug]">) {
  const [{ slug }, query, user] = await Promise.all([params, searchParams, getUser()]);
  const selection = {
    listingId: slug, serviceId: queryValue(query, "service"), date: queryValue(query, "date"), time: queryValue(query, "time"),
    guests: Number(queryValue(query, "guests") || "1"), preference: queryValue(query, "preference").slice(0, 60),
  };
  return <BookingExperience key={JSON.stringify(selection)} selection={selection} user={user?.role === "personal" ? user : null} />;
}

