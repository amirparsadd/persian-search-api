import { clean, get, type Provider } from "./shared";

interface Page {
  title: string;
  absolute_url: string;
  summary?: string;
}

export function parseRismoon(body: { data: Page[] }) {
  return body.data.map(page => ({
    title: clean(page.title),
    url: page.absolute_url,
    snippet: clean(page.summary ?? ""),
  }));
}

export const rismoon: Provider = async (search_text, signal) => {
  const response = await get("https://api.rismoon.com/v1/general/fa/search", {
    limit: "10", index_name: "", search_text, offset: "0",
  }, signal, { "X-API-Key": process.env.RISMOON_API_KEY! });
  return parseRismoon(await response.json() as { data: Page[] });
};
