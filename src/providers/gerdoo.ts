import { clean, get, type Hit, type Provider } from "./shared";

export async function parseGerdoo(response: Response) {
  const hits: Hit[] = [];
  let found = false;
  const html = new HTMLRewriter()
    .on('[data-component-id="result_cards"]', { element() { found = true; } })
    .on('[data-component-id^="result_cards_search_result_"] a[data-rank][href]', {
      element(el) {
        hits.push({ title: "", url: el.getAttribute("href")!, snippet: "" });
      },
      text(chunk) { hits.at(-1)!.title += chunk.text; },
    })
    .on('[data-component-id^="result_cards_search_result_"] .highlight-text', {
      text(chunk) {
        const last = hits.at(-1);
        if (last) last.snippet += chunk.text;
      },
    });
  await html.transform(response).arrayBuffer();
  if (!found) throw new Error("Missing result cards");
  return hits.map(hit => ({ ...hit, title: clean(hit.title), snippet: clean(hit.snippet) }));
}

export const gerdoo: Provider = async (query, signal) =>
  parseGerdoo(await get("https://gerdoo.me/search/", { query, t: "nd" }, signal));
