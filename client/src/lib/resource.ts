export function resourceHref(url?: string, startSeconds?: number): string {
  if (!url) return "";
  if (!startSeconds || startSeconds <= 0) return url;
  try {
    const u = new URL(url);
    u.searchParams.set("t", String(Math.floor(startSeconds)));
    return u.toString();
  } catch {
    const join = url.includes("?") ? "&" : "?";
    return `${url}${join}t=${Math.floor(startSeconds)}`;
  }
}
