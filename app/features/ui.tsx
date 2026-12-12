"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, type ReactNode } from "react";

export function Icon({ name, business = false }: { name: string; business?: boolean }) {
  return <Image src={(business ? "/business/icons/" : "/global/icons/") + name + ".svg"} width={22} height={22} alt="" unoptimized />;
}

export function Brand() {
  return <Link href="/" className="brand" aria-label="GoYan! home">
    <Image src="/shared/goyan-logo.png" width={188} height={57} alt="" loading="eager" unoptimized />
  </Link>;
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={"demo-panel " + className}>{children}</section>;
}

export function Heading({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="demo-heading"><h1>{title}</h1>{children}</div>;
}

export function Tabs({ items, current, label = "Sections" }: { items: { label: string; value: string; href: string }[]; current: string; label?: string }) {
  return <nav aria-label={label} className="demo-tabs">{items.map(({ label, href, value }) =>
    <Link key={value} href={href} aria-current={current === value ? "page" : undefined}>{label}</Link>
  )}</nav>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="demo-empty"><h2>{title}</h2>{children}</div>;
}

export function Modal({ label, title, children, className = "secondary-button", dialogClassName = "", disabled = false, initiallyOpen = false }: {
  label: string; title: string; className?: string; dialogClassName?: string; disabled?: boolean; initiallyOpen?: boolean;
  children: (close: () => void) => ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const close = () => {
    const dialog = document.getElementById(id + "-dialog");
    if (dialog instanceof HTMLDialogElement) dialog.close();
  };
  useEffect(() => {
    const dialog = ref.current;
    if (initiallyOpen && dialog && !dialog.open) dialog.showModal();
  }, [initiallyOpen]);
  return <>
    <button type="button" className={className} disabled={disabled} onClick={() => ref.current?.showModal()}>{label}</button>
    <dialog id={id + "-dialog"} className={"info-dialog demo-modal " + dialogClassName} ref={ref} aria-labelledby={id} onClick={(event) => {
      if (event.target === event.currentTarget) close();
    }}>
      <button type="button" className="dialog-close" aria-label="Close dialog" onClick={close}><Icon name="close" /></button>
      <h2 id={id}>{title}</h2>{children(close)}
    </dialog>
  </>;
}


