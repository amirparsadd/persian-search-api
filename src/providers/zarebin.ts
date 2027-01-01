import { get, webResults, type Provider } from "./shared";

export const zarebin: Provider = async (q, signal) =>
  webResults(await get("https://zarebin.ir/gse/api/search", { q, pl: "0", page: "1" }, signal), signal);
