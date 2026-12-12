"use client";

import { clearDataError, refreshState, useDataError } from "./store";

export function DataStatus() {
  const error = useDataError();
  if (!error) return null;
  return <div className="data-status" role="alert">
    <span>{error}</span>
    <button type="button" onClick={() => { clearDataError(); void refreshState(); }}>Dismiss</button>
  </div>;
}
