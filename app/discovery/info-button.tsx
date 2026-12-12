"use client";

import { useId, useRef, type ReactNode } from "react";

export function InfoButton({ label, title, children, className }: {
  label: string; title: string; children: ReactNode; className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  return (
    <>
      <button className={className} type="button" onClick={() => dialog.current?.showModal()}>{label}</button>
      <dialog ref={dialog} className="info-dialog browse-info" aria-labelledby={heading} onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}>
        <form method="dialog">
          <button className="dialog-close" aria-label="Close dialog">×</button>
          <h2 id={heading}>{title}</h2>
          <div>{children}</div>
          <button className="primary-button">Done</button>
        </form>
      </dialog>
    </>
  );
}

export function SupportButton({ label = "Support", className }: { label?: string; className?: string }) {
  return (
    <InfoButton label={label} title="GoYan! support" className={className}>
      <p>Search by business name or category. Open a listing to see its services and availability.</p>
      <p>Live support is coming soon.</p>
    </InfoButton>
  );
}
