export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function cleanString(value: unknown, max = 500) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function validEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254;
}

export function normalizeAnswer(value: unknown) {
  if (typeof value === "string") return value.slice(0, 10000);
  if (Array.isArray(value) && value.length <= 100 && value.every((item) => typeof item === "string")) return value.map((item) => item.slice(0, 1000));
  if (isRecord(value) && typeof value.name === "string" && typeof value.url === "string") {
    const url = value.url.trim();
    if ((url.startsWith("/") && url.startsWith("//")) || (!url.startsWith("/") && !/^https?:\/\//i.test(url))) return null;
    return { name: value.name.slice(0, 255), url: url.slice(0, 2000) };
  }
  return null;
}
