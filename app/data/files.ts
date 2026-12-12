import { RequestError } from "./db";

export async function documentFile(value: FormDataEntryValue | null) {
  if (!(value instanceof File) || !value.size) throw new RequestError("Choose a nonempty file.");
  if (value.size > 5 * 1024 * 1024) throw new RequestError("Choose a file that is 5 MB or smaller.");
  const bytes = Buffer.from(await value.arrayBuffer());
  const header = bytes.subarray(0, 8).toString("latin1");
  const mime = header.startsWith("%PDF-") ? "application/pdf" : header === "\x89PNG\r\n\x1a\n" ? "image/png" :
    header.startsWith("\xff\xd8\xff") ? "image/jpeg" : "";
  if (!mime) throw new RequestError("Choose a PDF, JPG, or PNG file.");
  return { name: value.name.slice(0, 160), mime, bytes };
}
