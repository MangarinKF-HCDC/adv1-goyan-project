"use client";

import Image from "next/image";
import { useRef, useState, type ChangeEvent } from "react";
import { Icon } from "./ui";

export type ListingPhoto = { src: string; alt: string };
const limit = 8;
const types = ["image/jpeg", "image/png"];

async function previewPhoto(file: File): Promise<ListingPhoto> {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 800 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Photo preview is unavailable.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const src = canvas.toDataURL("image/webp", 0.68);
    if (src.length > 240_000) throw new Error("Select a smaller photo.");
    return { src, alt: "Listing photo" };
  } finally {
    bitmap.close();
  }
}

export async function readProfilePhoto(form: FormData, field: string) {
  const file = form.get(field);
  if (!(file instanceof File) || !file.size) {
    return form.has("remove-" + field) ? "" : undefined;
  }
  if (![...types, "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
    throw new Error("Choose a JPG, PNG or WebP image up to 5 MB.");
  }
  return (await previewPhoto(file)).src;
}

export function ListingPhotos({ photos, onChange }: { photos: ListingPhoto[]; onChange: (photos: ListingPhoto[]) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const upload = useRef<HTMLInputElement>(null);

  async function addPhotos(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])];
    event.target.value = "";
    if (!files.length || busy) return;
    if (files.length + photos.length > limit || files.some((file) => !types.includes(file.type) || file.size > 5 * 1024 * 1024)) {
      setError("Choose up to eight JPG or PNG photos, each 5 MB or smaller.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const added = await Promise.all(files.map(previewPhoto));
      onChange([...photos, ...added]);
    } catch {
      setError("A photo could not be added. Try a smaller JPG or PNG.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="workspace-photo-editor" aria-busy={busy}>
    <p>Add up to eight photos. The first photo is the cover.</p>
    <input className="sr-only" type="file" ref={upload} accept={types.join(",")} multiple onChange={addPhotos} tabIndex={-1}
      aria-label="Upload listing photos" disabled={busy || photos.length >= limit} />
    <button className="secondary-button workspace-photo-upload" type="button" disabled={busy || photos.length >= limit}
      onClick={() => upload.current?.click()}><Icon name="upload" business />{busy ? "Preparing photos…" : "Upload listing photos"}</button>
    {error && <p className="demo-error" role="alert">{error}</p>}
    <ol className="workspace-photo-slots">
      {photos.map((photo, index) => <li key={index}>
        <Image src={photo.src} alt={photo.alt} width={176} height={120} unoptimized />
        {index === 0 && <span className="status-pill">Cover</span>}
        <div>
          {index > 0 && <button className="text-button" type="button" disabled={busy} onClick={() => {
            const next = [...photos];
            [next[index - 1], next[index]] = [next[index], next[index - 1]];
            onChange(next);
          }} aria-label={`Move photo ${index + 1} earlier`}>Move earlier</button>}
          <button className="text-button" type="button" disabled={busy} aria-label={`Remove photo ${index + 1}`}
            onClick={() => onChange(photos.filter((_, position) => position !== index))}>Remove</button>
        </div>
      </li>)}
      {Array.from({ length: limit - photos.length }, (_, index) => <li className="workspace-photo-empty" aria-hidden="true" key={`empty-${index}`}><Icon name="image" business /></li>)}
    </ol>
  </div>;
}
