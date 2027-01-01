import { providers } from "../src/providers";

await Promise.all(Object.entries(providers).map(async ([name, search]) => {
  if (name === "rismoon" && !process.env.RISMOON_API_KEY) {
    console.log("rismoon skipped (RISMOON_API_KEY unset)");
    return;
  }
  try {
    const hits = await search(name === "torob" ? "گوشی" : "تهران", AbortSignal.timeout(20000));
    if (!hits.some(hit => hit.title && /^https?:/.test(hit.url))) throw new Error("No usable results");
    console.log(name, hits.length, hits[0].title.slice(0, 60));
  } catch (error) {
    console.error(name, error instanceof Error ? error.message : "failed");
    process.exitCode = 1;
  }
}));
