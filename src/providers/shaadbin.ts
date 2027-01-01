import { get, webResults, type Provider } from "./shared";

export const shaadbin: Provider = async (q, signal) =>
  webResults(await get("https://shaadbin.ir/gse/api/search", {
    q, pl: "5", page: "1", ldi: "0", user_device: "m", limit: "10",
    query_source: "normal", qsrc: "normal",
  }, signal), signal);
