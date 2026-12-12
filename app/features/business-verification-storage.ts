export const verificationDocuments = [
  ["permit", "Business permit"],
  ["governmentId", "Valid government ID"],
] as const;

export type VerificationDocument = typeof verificationDocuments[number][0];

async function request<T>(init?: RequestInit): Promise<T> {
  const response = await fetch("/api/verification", { cache: "no-store", ...init });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Could not update documents.");
  return result;
}

export function readVerificationDocuments() {
  return request<Partial<Record<VerificationDocument, { name: string }>>>();
}

export function saveVerificationDocuments(files: Record<VerificationDocument, File>) {
  const form = new FormData();
  for (const [field] of verificationDocuments) form.set(field, files[field]);
  return request<{ id: string }>({ method: "POST", body: form });
}

export function removeVerificationDocuments() { return request({ method: "DELETE" }); }
