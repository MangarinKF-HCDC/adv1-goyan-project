"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { readVerificationDocuments, removeVerificationDocuments, saveVerificationDocuments, verificationDocuments,
  type VerificationDocument } from "./business-verification-storage";
import { Icon } from "./ui";

const maxDocumentSize = 5 * 1024 * 1024;
const verificationFormats = [/^%PDF-/, /^\x89PNG\x0d\x0a\x1a\x0a/, /^\xff\xd8\xff/];
type DocumentErrors = Partial<Record<VerificationDocument, string>>;

async function validateDocument(file: FormDataEntryValue | null) {
  if (!(file instanceof File) || !file.size) throw new Error("Choose a nonempty file.");
  if (file.size > maxDocumentSize) throw new Error("Choose a file that is 5 MB or smaller.");
  const header = String.fromCharCode(...new Uint8Array(await file.slice(0, 8).arrayBuffer()));
  if (!verificationFormats.some((format) => format.test(header))) throw new Error("Choose a PDF, JPG, or PNG file.");
  return file;
}

export function BusinessVerification({ submissionId, onSave, onRemove, onContinue }: {
  submissionId?: string;
  onSave: () => Promise<void>;
  onRemove: () => Promise<void>;
  onContinue: () => Promise<void>;
}) {
  const [savedNames, setSavedNames] = useState<Partial<Record<VerificationDocument, string>>>({});
  const [editing, setEditing] = useState(!submissionId);
  const [loading, setLoading] = useState(Boolean(submissionId));
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<DocumentErrors>({});
  const [status, setStatus] = useState("");
  const lock = useRef(false);
  const hasDocuments = Boolean(savedNames.permit && savedNames.governmentId);

  useEffect(() => {
    if (!submissionId) return;
    let active = true;
    readVerificationDocuments().then((files) => {
      if (!active) return;
      if (files.permit && files.governmentId) setSavedNames({ permit: files.permit.name, governmentId: files.governmentId.name });
      else setEditing(true);
    }).catch(() => { if (active) setStatus("Saved documents could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [submissionId]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    lock.current = true;
    setBusy(true);
    setStatus("");
    setErrors({});
    try {
      const [permit, governmentId] = await Promise.allSettled([
        validateDocument(fields.get("permit")),
        validateDocument(fields.get("governmentId")),
      ]);
      if (permit.status === "rejected" || governmentId.status === "rejected") {
        const message = (reason: unknown) => reason instanceof Error ? reason.message : "Choose a readable file.";
        setErrors({
          ...(permit.status === "rejected" && { permit: message(permit.reason) }),
          ...(governmentId.status === "rejected" && { governmentId: message(governmentId.reason) }),
        });
        const firstInvalid = form.elements.namedItem(permit.status === "rejected" ? "permit" : "governmentId");
        if (firstInvalid instanceof HTMLInputElement) firstInvalid.focus();
        return;
      }
      await saveVerificationDocuments({ permit: permit.value, governmentId: governmentId.value });
      await onSave();
      setSavedNames({ permit: permit.value.name, governmentId: governmentId.value.name });
      form.reset();
      setEditing(false);
      setStatus("Documents submitted for review.");
    } catch {
      setStatus("The documents could not be saved. Your selections are still here. Try again.");
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  async function remove() {
    if (!submissionId || lock.current) return;
    lock.current = true;
    setBusy(true);
    setStatus("");
    try {
      await removeVerificationDocuments();
      setSavedNames({});
      setEditing(true);
      setStatus("Documents removed.");
      await onRemove();
    } catch {
      setStatus("The documents could not be removed. Try again.");
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  return <div className="demo-stack">
    <p>Choose a PDF, JPG, or PNG up to 5 MB for each document. These files are visible only to you and authorized reviewers.</p>
    {loading ? <p role="status">Loading documents…</p> : <>
      {editing ? <form className="demo-form" onSubmit={save} aria-busy={busy}>
        {verificationDocuments.map(([field, label]) => <div key={field} className="workspace-onboarding-option workspace-verification-document">
          <span className="inbox-avatar"><Icon name="upload" business /></span>
          <div>
            <label htmlFor={field}>{label}</label>
            <input id={field} name={field} type="file" accept=".pdf,.jpg,.jpeg,.png" required
              aria-invalid={Boolean(errors[field]) || undefined} aria-describedby={errors[field] ? field + "-error" : undefined}
              onChange={() => setErrors((previous) => ({ ...previous, [field]: undefined }))} />
            {errors[field] && <p id={field + "-error"} className="demo-error" role="alert">{errors[field]}</p>}
          </div>
        </div>)}
        <div className="workspace-onboarding-actions">
          <Link href="/business/onboarding" className="secondary-button">Back</Link>
          {hasDocuments && <button type="button" className="text-button" disabled={busy} onClick={() => setEditing(false)}>Keep saved documents</button>}
          <button type="submit" className="primary-button" disabled={busy}>{busy ? "Saving…" : "Save documents"}</button>
        </div>
      </form> : hasDocuments ? <>
        {verificationDocuments.map(([field, label]) => <div key={field} className="workspace-onboarding-option workspace-verification-document">
          <span className="inbox-avatar"><Icon name="check" business /></span>
          <div><strong>{label}</strong><p><a href={"/api/verification?document=" + field} download>{savedNames[field]}</a></p></div>
        </div>)}
        <div className="workspace-onboarding-actions">
          <Link href="/business/onboarding" className="secondary-button">Back</Link>
          <button type="button" className="text-button" disabled={busy} onClick={() => setEditing(true)}>Replace documents</button>
          <button type="button" className="text-button" disabled={busy} onClick={() => void remove()}>Remove documents</button>
          <button type="button" className="primary-button" disabled={busy} onClick={onContinue}>Continue</button>
        </div>
      </> : <button type="button" className="secondary-button" onClick={() => setEditing(true)}>Choose documents</button>}
    </>}
    {status && <p role="status">{status}</p>}
  </div>;
}
