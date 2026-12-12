import { RequestError } from "./db";

export function object(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new RequestError("Invalid request data.");
  return value as Record<string, unknown>;
}

export function text(value: unknown, max: number, required = true) {
  const result = typeof value === "string" ? value.trim() : "";
  if (result.length > max || (required && !result)) throw new RequestError("A required field is missing or too long.");
  return result;
}

export function email(value: unknown) {
  const result = text(value, 180).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) throw new RequestError("Enter a valid email address.");
  return result;
}

export function phone(value: unknown) {
  const result = text(value, 24);
  if (!/^\+?[\d() -]+$/.test(result) || !/^\d{7,15}$/.test(result.replace(/\D/g, ""))) {
    throw new RequestError("Enter a valid contact number.");
  }
  return result;
}

export function idValue(value: unknown) {
  const id = text(value, 128);
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) throw new RequestError("Invalid record identifier.");
  return id;
}
