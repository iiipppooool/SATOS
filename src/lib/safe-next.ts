/**
 * Where to send someone after they sign in. Only same-site paths are allowed,
 * so ?next= cannot be used to bounce a user to another domain.
 */
export function safeNext(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}
