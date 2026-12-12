"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { available, dateLabel, todayInManila } from "../features/booking-model";
import { publicListings, useDemoData, useDemoReady, type DemoData } from "../features/store";
import { Empty, Panel } from "../features/ui";
import { filterConfig, initialSearch, searchHref, serviceHref, type Listing } from "../discovery/catalog";
import { comparison, replaceCompareSelection, useCompare } from "../discovery/compare";

function availabilityLabel(entry: Listing, data: DemoData) {
  const today = new Date(todayInManila() + "T00:00:00Z");
  const duration = Math.min(...entry.services.map((service) => service.duration));
  for (let offset = 0; offset < 7; offset += 1) {
    const date = new Date(today.getTime() + offset * 86400000).toISOString().slice(0, 10);
    if (entry.times.some((time) => available(entry, date, time, data.availability, data.blocks, undefined, duration))) {
      if (offset === 0) return "Today";
      if (offset === 1) return "Tomorrow";
      return dateLabel(date);
    }
  }
  return "Check booking dates";
}

export function CompareExperience({ services }: { services: string }) {
  const data = useDemoData();
  const ready = useDemoReady();
  const catalogue = publicListings(data);
  const { selected } = useCompare(catalogue);
  const [sort, setSort] = useState("");
  const router = useRouter();
  const { valid, mismatch, limited } = comparison(services || selected.join(","), catalogue);
  const selection = valid.map(({ id }) => id).join(",");
  const entries = valid.slice().sort((a, b) => sort === "price" ? a.price - b.price : sort === "rating" ? b.rating - a.rating : 0);
  const category = valid[0]?.categoryId ?? "default";
  const dining = category === "restaurants";
  const addHref = searchHref({ ...initialSearch, category });
  const lowestPrice = Math.min(...entries.map(({ price }) => price));
  const attributes: { key: string; label: string }[] = filterConfig(category).fields
    .filter(([key, , control]) => control !== "date" && control !== "time" && key !== "minRating" && key !== "maxPrice")
    .map(([key, label]) => ({ key, label }));
  if (dining) attributes.push({ key: "seating", label: "Seating" });

  useEffect(() => {
    if (ready && services) replaceCompareSelection(selection);
  }, [ready, services, selection]);

  function remove(id: string) {
    const remaining = valid.filter((entry) => entry.id !== id).map((entry) => entry.id).join(",");
    replaceCompareSelection(remaining);
    if (services) router.replace(remaining ? "/compare?services=" + remaining : "/compare", { scroll: false });
  }

  const criteria = [
    { label: dining ? "Starting price / guest" : "Starting price", value: (entry: Listing) => entry.priceLabel },
    { label: "Rating", value: (entry: Listing) => `${entry.rating.toFixed(1)} stars` },
    { label: "Location", value: (entry: Listing) => entry.city },
    { label: "Availability", value: (entry: Listing) => ready ? availabilityLabel(entry, data) : "Check booking dates" },
    ...attributes.map(({ key, label }) => ({ label, value: (entry: Listing) => entry.attributes[key] || "Not listed" })),
  ];

  return <div className="comparison">
    <p className="public-kicker">Explore</p>
    <h1>Compare services</h1>
    <div className="comparison-toolbar">
      {valid[0] && <p className="status-pill">{valid[0].category}</p>}
      {entries.length > 0 && <label className="comparison-sort">Sort by
        <select value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="">Selection order</option>
          <option value="price">Lowest price</option>
          <option value="rating">Highest rated</option>
        </select>
      </label>}
      {entries.length > 0 && entries.length < 3 && <Link className="secondary-button" href={addHref}>+ Add a service</Link>}
    </div>
    <p className="comparison-rules">Compare up to three services in the same category.</p>
    {mismatch && <p role="status" className="comparison-warning">Only services in the same category can be compared.</p>}
    {limited && <p role="status" className="comparison-warning">Your first three services are shown.</p>}
    {entries.length === 0 ? <Panel className="comparison-empty">
      <Empty title="No services selected"><Link className="secondary-button" href={addHref}>Browse services</Link></Empty>
    </Panel> : <div className="comparison-scroll" role="region" tabIndex={0} aria-label="Scrollable side-by-side comparison">
      <table className="comparison-table">
        <caption className="sr-only">Compare {valid[0].category.toLowerCase()}</caption>
        <colgroup>
          <col className="comparison-label-column" />
          <col span={3} />
        </colgroup>
        <tbody>
          <tr className="comparison-table-heading">
            <th className="comparison-label comparison-label-heading" scope="col">Compare by</th>
            {entries.map((entry) => {
              const lowest = entries.length > 1 && entry.price === lowestPrice;
              return <th className="comparison-product" data-lowest={lowest || undefined} scope="col" key={entry.id}>
                <div className="comparison-badges">{lowest && <span className="status-pill">Lowest price</span>}</div>
                <Image src={entry.image} alt={entry.imageAlt} width={300} height={130} unoptimized />
                <div className="comparison-book">
                  <strong>{entry.name}</strong>
                  <Link className="secondary-button" href={serviceHref(entry.id) + "#reservation"} aria-label={"Book " + entry.name}>Book</Link>
                </div>
              </th>;
            })}
            {Array.from({ length: 3 - entries.length }, (_, index) => {
              const slot = entries.length + index + 1;
              return <td className="comparison-open-slot" key={slot} rowSpan={criteria.length + 2}>
                <p className="public-kicker">Slot {slot}</p>
                <h2>Add a service</h2>
                <p>Choose another service in this category.</p>
                <Link className="primary-button" href={addHref} aria-label={`Add a service to slot ${slot}`}>Add a service</Link>
              </td>;
            })}
          </tr>
          {criteria.map(({ label, value }) => <tr className="comparison-criterion" key={label}>
            <th className="comparison-label" scope="row">{label}</th>
            {entries.map((entry) => <td key={entry.id}><div>{value(entry)}</div></td>)}
          </tr>)}
          <tr className="comparison-row-actions">
            <th className="comparison-label" scope="row"><span className="sr-only">Actions</span></th>
            {entries.map((entry) => <td key={entry.id}>
              <button className="secondary-button comparison-remove" aria-label={"Remove " + entry.name} type="button" onClick={() => remove(entry.id)}>Remove</button>
            </td>)}
          </tr>
        </tbody>
      </table>
    </div>}
  </div>;
}
