type Lookup = (url: URL, init: RequestInit) => Promise<Response>;

// Ask Zarebin for the redirect without following it or forwarding session IDs.
export async function resolveLink(raw: string, signal: AbortSignal, lookup: Lookup = fetch) {
  const link = URL.parse(raw);
  if (!link || !["www.zarebin.ir", "zarebin.ir"].includes(link.hostname) ||
      link.pathname !== "/goto") return raw;
  const token = link.searchParams.get("url");
  if (!token) return raw;
  const endpoint = new URL("https://zarebin.ir/goto");
  endpoint.searchParams.set("url", token);
  try {
    const response = await lookup(endpoint, {
      method: "HEAD",
      redirect: "manual",
      signal: AbortSignal.any([signal, AbortSignal.timeout(3500)]),
    });
    if (![301, 302, 303, 307, 308].includes(response.status)) return raw;
    const target = URL.parse(response.headers.get("location") ?? "");
    if (target && ["https://google.com", "https://www.google.com"].includes(target.origin) &&
        !target.username && !target.password && target.pathname === "/goto" &&
        target.searchParams.get("url")) return target.href;
  } catch {
    signal.throwIfAborted();
  }
  return raw;
}
