type Lookup = (url: URL, init: RequestInit) => Promise<Response>;

// Zarebin's /goto redirects through Google. Send only the opaque URL token,
// never the session ID, and never fetch a provider-controlled destination.
export async function resolveLink(raw: string, signal: AbortSignal, lookup: Lookup = fetch) {
  const link = URL.parse(raw);
  if (!link || !["www.zarebin.ir", "zarebin.ir"].includes(link.hostname) ||
      link.pathname !== "/goto") return raw;
  const token = link.searchParams.get("url");
  if (!token) return raw;
  const endpoint = new URL("https://www.google.com/goto");
  endpoint.searchParams.set("url", token);
  try {
    const response = await lookup(endpoint, {
      redirect: "manual",
      signal: AbortSignal.any([signal, AbortSignal.timeout(3500)]),
    });
    void response.body?.cancel().catch(() => {});
    const destination = URL.parse(response.headers.get("location") ?? "");
    if (response.status >= 300 && response.status < 400 && destination &&
        ["http:", "https:"].includes(destination.protocol) &&
        !destination.username && !destination.password &&
        !/(^|\.)(google\.com|zarebin\.ir)$/.test(destination.hostname)) return destination.href;
  } catch {
    signal.throwIfAborted();
  }
  return raw;
}
