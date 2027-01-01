import { clean, get, type Provider } from "./shared";

interface Product {
  is_adv?: boolean;
  name1: string;
  name2?: string;
  price_text?: string;
  shop_text?: string;
  web_client_absolute_url: string;
}

export const torob: Provider = async (q, signal) => {
  const response = await get("https://api.torob.com/v4/base-product/search/", { q, page: "0" }, signal);
  const { results } = await response.json() as { results: Product[] };
  return mapProducts(results);
};

export function mapProducts(results: Product[]) {
  return results.filter(p => p.web_client_absolute_url?.startsWith("/p/")).map(p => ({
    sponsored: p.is_adv === true,
    title: clean(p.name1),
    url: new URL(p.web_client_absolute_url, "https://torob.com").href,
    snippet: clean([p.name2, p.price_text, p.shop_text].filter(Boolean).join(" · ")),
  }));
}
