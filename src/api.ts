import { isProvider, providers, type ProviderName } from "./providers";
import type { Hit } from "./providers/shared";

interface Config {
  token: string;
  defaultProvider: ProviderName;
  timeout: number;
}

function error(code: number, message: string, type = "invalid_request") {
  return Response.json({ error: { code, message, type } }, { status: code });
}

const fields = new Set(["query", "max_results", "display_server_time", "search_domain_filter", "search_type"]);

function parseInput(body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return error(400, "Expected a JSON object");
  const input = body as Record<string, unknown>;
  const unknown = Object.keys(input).find(key => !fields.has(key));
  if (unknown !== undefined) return error(400, "Unsupported field: " + unknown);
  if (input.search_type !== undefined && input.search_type !== "web")
    return error(400, "Only web search is supported");

  const queries = Array.isArray(input.query) ? input.query : [input.query];
  if (!queries.length || queries.length > 5 || queries.some(q =>
    typeof q !== "string" || !q.trim() || Buffer.byteLength(q) > 8192))
    return error(400, "Expected 1–5 nonempty queries of at most 8192 UTF-8 bytes each");

  const limit = input.max_results === undefined ? 10 : input.max_results;
  if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 20)
    return error(400, "max_results must be an integer from 1 to 20");
  if (input.display_server_time !== undefined && typeof input.display_server_time !== "boolean")
    return error(400, "display_server_time must be boolean");

  const filters = input.search_domain_filter === undefined ? [] : input.search_domain_filter;
  if (!Array.isArray(filters) || filters.length > 200 ||
      filters.some(f => typeof f !== "string" || f.length > 253 || !/^-?[a-z0-9]+(?:[.-][a-z0-9]+)*$/i.test(f)) ||
      filters.some(f => f.startsWith("-") !== filters[0].startsWith("-")))
    return error(400, "Use up to 200 domains, either all included or all prefixed with -");
  return {
    queries: [...new Set<string>(queries.map(q => q.trim()))],
    limit, timing: input.display_server_time,
    exclude: filters[0]?.startsWith("-"),
    domains: filters.map(f => f.toLowerCase().replace(/^-/, "")),
  };
}

function merge(groups: Hit[][], input: Exclude<ReturnType<typeof parseInput>, Response>) {
  const results = [];
  const seen = new Set<string>();
  for (let i = 0; i < Math.max(...groups.map(group => group.length)); i++) {
    for (const group of groups) {
      const hit = group[i];
      if (!hit?.title || !URL.canParse(hit.url)) continue;
      const url = new URL(hit.url);
      if (!["http:", "https:"].includes(url.protocol) || seen.has(url.href)) continue;
      const domain = (hit.domain || url.hostname).toLowerCase();
      const matched = input.domains.some(d => domain === d || domain.endsWith("." + d));
      if (input.domains.length && matched === input.exclude) continue;
      seen.add(url.href);
      results.push({ title: hit.title, url: url.href, snippet: hit.snippet, date: hit.date });
      if (results.length === input.limit) return results;
    }
  }
  return results;
}

export function createHandler(config: Config, registry = providers) {
  return async (req: Request) => {
    const start = performance.now();
    const url = new URL(req.url);
    if (url.pathname === "/health" && req.method === "GET") return Response.json({ status: "ok" });
    if (url.pathname !== "/search") return error(404, "Route not found");
    if (req.method !== "POST") return error(405, "Use POST");
    if (req.headers.get("authorization") !== "Bearer " + config.token)
      return error(401, "Invalid API key", "invalid_api_key");
    const name = url.searchParams.get("provider") ?? config.defaultProvider;
    if (!isProvider(name)) return error(400, "Unknown provider");
    if (name === "rismoon" && !process.env.RISMOON_API_KEY)
      return error(503, "Rismoon is not configured", "provider_unavailable");

    const sponsored = url.searchParams.get("include_sponsored") ?? "false";
    if (sponsored !== "true" && sponsored !== "false")
      return error(400, "include_sponsored must be true or false");

    const input = parseInput(await req.json().catch(() => null));
    if (input instanceof Response) return input;
    const timeout = AbortSignal.timeout(config.timeout);
    const signal = AbortSignal.any([timeout, req.signal]);
    try {
      const groups = await Promise.all(input.queries.map(q => registry[name](q, signal)));
      return Response.json({
        id: crypto.randomUUID(),
        results: merge(sponsored === "true" ? groups : groups.map(group => group.filter(hit => !hit.sponsored)), input),
        server_time: input.timing ? ((performance.now() - start) / 1000).toFixed(3) + "s" : undefined,
      });
    } catch {
      return timeout.aborted ? error(504, "Provider timed out", "timeout")
        : error(502, "Provider request failed", "provider_error");
    }
  };
}
