"use client";

import { useRef, useState, type FormEvent } from "react";
import { dateLabel, slotLabel } from "../features/booking-model";
import { Modal } from "../features/ui";
import { filterConfig, parseSearch, type SearchState } from "../discovery/catalog";

export function SearchFilters({ state, navigate }: { state: SearchState; navigate: (next: SearchState) => void }) {
  const [draft, setDraft] = useState(state.filters);
  const { title, fields } = filterConfig(state.category);
  const moreFields = fields.filter(([key]) => key !== "date" && key !== "time");
  const activeCount = moreFields.filter(([key]) => Boolean(state.filters[key])).length;

  function update(key: string, value: string) {
    setDraft({ ...draft, [key]: value });
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { filters } = parseSearch({ ...draft, category: state.category, q: state.q });
    navigate({ ...state, filters });
  }

  return (
    <form className="goyan-quick-filter-card" aria-labelledby="browse-quick-filters-title" onSubmit={applyFilters}>
      <div className="goyan-quick-filter-title">
        <h2 id="browse-quick-filters-title">{title}</h2>
        <button type="button" onClick={() => {
          setDraft({});
          navigate({ ...state, filters: {} });
        }}>Clear all</button>
      </div>
      <ScheduleFilter type="date" value={draft.date ?? ""} update={(value) => update("date", value)} />
      <ScheduleFilter type="time" value={draft.time ?? ""} update={(value) => update("time", value)} />
      {moreFields.length > 0 && <details className="quick-filter-more">
        <summary>More filters{activeCount ? ` (${activeCount})` : ""}</summary>
        <div>
          {moreFields.map(([key, label, control]) => <label className="quick-filter-field" key={key}>
            <span>{label}</span>
            {typeof control === "string" ? <input type={control} value={draft[key] ?? ""}
              min={control === "number" ? 1 : undefined}
              max={control === "number" ? (key === "maxPrice" ? 99_999_999 : 99) : undefined}
              onChange={(event) => update(key, event.target.value)} /> :
              <select value={draft[key] ?? ""} onChange={(event) => update(key, event.target.value)}>
                <option value="">Any</option>
                {control.map((option) => <option key={option} value={option.toLowerCase()}>{option}</option>)}
              </select>}
          </label>)}
        </div>
      </details>}
      <button className="primary-button" type="submit">Done</button>
    </form>
  );
}

function ScheduleFilter({ type, value, update }: { type: "date" | "time"; value: string; update: (value: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const isDate = type === "date";
  const label = isDate ? "Booking date" : "Time";
  const displayValue = value ? (isDate ? dateLabel(value) : slotLabel(value)) : "Any";

  function select(close: () => void) {
    if (input.current?.value) {
      update(input.current.value);
      close();
    } else {
      input.current?.focus();
    }
  }

  return <div className="quick-filter-picker">
    <Modal title={isDate ? "Choose a booking date" : "Choose a time"} label={`${label}: ${displayValue}`}
      className="quick-filter-pick" dialogClassName="quick-filter-dialog">
      {(close) => <div className="demo-stack">
        <label>{label}<input ref={input} key={value} type={type} defaultValue={value} onKeyDown={(event) => {
          if (event.key === "Enter") { event.preventDefault(); select(close); }
        }} /></label>
        <div className="demo-actions">
          <button type="button" className="secondary-button" onClick={() => { update(""); close(); }}>Any {type}</button>
          <button type="button" className="primary-button" onClick={() => select(close)}>Use this {type}</button>
        </div>
      </div>}
    </Modal>
  </div>;
}
