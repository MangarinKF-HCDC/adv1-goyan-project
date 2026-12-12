import type { Listing } from "../data/listing-types";
import { slotLabel } from "./booking-model";

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function ListingHours({ listing }: { listing: Listing }) {
  const firstSlot = listing.times[0];
  const lastSlot = listing.times.at(-1);
  return <div className="listing-hours">
    <h3>Booking hours</h3>
    <dl>{[1, 2, 3, 4, 5, 6, 0].map((day) => <div key={day}>
      <dt>{weekdays[day]}</dt>
      <dd>{listing.closedDays.includes(day) || !firstSlot || !lastSlot ? "Closed" :
        slotLabel(firstSlot) + " to " + slotLabel(lastSlot)}</dd>
    </div>)}</dl>
    <p>First and last booking times in Philippine time.</p>
  </div>;
}

