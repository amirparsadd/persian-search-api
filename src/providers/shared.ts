export interface Hit {
  title: string;
  url: string;
  snippet: string;
  date?: string;
  domain?: string;
}

export type Provider = (query: string, signal: AbortSignal) => Promise<Hit[]>;

export async function get(endpoint: string, params: Record<string, string>, signal: AbortSignal, headers?: HeadersInit) {
  const url = new URL(endpoint);
  url.search = new URLSearchParams(params).toString();
  const response = await fetch(url, { signal, redirect: "error", headers });
  if (!response.ok) throw new Error("Provider request failed");
  return response;
}

export function clean(value: string = "") {
  return value.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

interface Web {
  title: string;
  web_link: string;
  full_domain?: string;
  description?: string;
  published_at?: string;
}

export async function webResults(response: Response): Promise<Hit[]> {
  const body = await response.json() as {result: {all: {results: {webs: Web[]}}}};
  return body.result.all.results.webs.map(item => ({
    title: clean(item.title),
    url: item.web_link,
    domain: item.full_domain,
    snippet: clean(item.description ?? ""),
    date: item.published_at?.match(/^\d{4}-\d{2}-\d{2}/)?.[0],
  }));
}
