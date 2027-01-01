import { createHandler } from "./api";
import { isProvider } from "./providers";

const token = process.env.ACCESS_TOKEN?.trim();
const defaultProvider = process.env.DEFAULT_PROVIDER ?? "zarebin";
const timeout = Number(process.env.SEARCH_TIMEOUT_MS ?? 15000);
const port = Number(process.env.PORT ?? 3000);
if (!token) throw new Error("Set ACCESS_TOKEN before starting the server");
if (!isProvider(defaultProvider)) throw new Error("Invalid DEFAULT_PROVIDER");
if (defaultProvider === "rismoon" && !process.env.RISMOON_API_KEY)
  throw new Error("Set RISMOON_API_KEY to use Rismoon as default");
if (!Number.isInteger(timeout) || timeout < 1 || timeout > 120000)
  throw new Error("SEARCH_TIMEOUT_MS must be between 1 and 120000");
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");

Bun.serve({
  port,
  idleTimeout: Math.ceil(timeout / 1000) + 10,
  maxRequestBodySize: 256 * 1024,
  fetch: createHandler({ token, defaultProvider, timeout }),
});
