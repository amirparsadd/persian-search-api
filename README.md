# Persian Search API

**Give your agents web search, even during an internet blackout.**

Run a small Bun server on a network that can still reach Iranian search engines. Point your agent's Perplexity Search client at it and choose a provider with a URL parameter. The server needs no external AI service, browser, or runtime npm packages.

This works during international connectivity disruptions only while your agent can reach the server and the server can reach the selected provider. Search results may link to pages that are unavailable on your network. Pull or build the image before you need it.

## Quick start

With Bun 1.3.4 installed, clone this repository and run:

```sh
export ACCESS_TOKEN="$(openssl rand -hex 32)"
bun start &
```

From the same shell:

```sh
curl -sS 'http://127.0.0.1:3000/search' \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"query":"دانشگاه تهران","max_results":3}'
```

For clients that append `/search` automatically, set the base URL to `http://127.0.0.1:3000` and use `DEFAULT_PROVIDER`. The client API key is your local `ACCESS_TOKEN`.

## Docker

Set `ACCESS_TOKEN` as above, then run one of these images:

```sh
docker run --rm -p 127.0.0.1:3000:3000 -e ACCESS_TOKEN ghcr.io/amirparsadd/persian-search-api:latest
```

To build locally from source:

```sh
docker build -t persian-search-api .
docker run --rm -p 127.0.0.1:3000:3000 -e ACCESS_TOKEN persian-search-api
```

GitHub Actions tests the code, builds the Linux amd64 image and checks its health and authentication before publishing. Main publishes `latest` and a commit tag. Version tags publish the matching image tag.

## Providers

| URL parameter | Search source | Notes |
| --- | --- | --- |
| `gerdoo` | [Gerdoo](https://gerdoo.me) | Default web search with direct links |
| `zarebin` | [Zarebin](https://zarebin.ir) | Web search, often with redirect links |
| `shaadbin` | [Shaadbin](https://shaadbin.ir) | Web search with Shaadbin's own search settings |
| `torob` | [Torob](https://torob.com) | Product listings with prices and shop details when available |
| `rismoon` | [Rismoon](https://www.rismoon.com) | Requires your own authorized API key |

Torob hides products marked as sponsored before applying the result limit. Use `POST /search?provider=torob&include_sponsored=true` to include them in the provider's original order. Omit the option or set it to `false` to hide them.

Gerdoo is the default. To switch providers for a single request, use a URL such as `POST /search?provider=zarebin`. An explicit `DEFAULT_PROVIDER` setting still takes precedence over the built-in default.

For Zarebin and Shaadbin results, the server asks Zarebin where its `/goto` links point. If Zarebin returns a Google redirect URL, the API passes that URL to the client without contacting Google. Opening it still requires Google connectivity. Other links stay unchanged, including when a lookup fails or times out. Set `RESOLVE_ZAREBIN_LINKS=false` to skip this step. Domain filters use the source domain supplied by the search engine when available.

These integrations use the providers' current web interfaces, which can change. Respect their terms and usage limits.

## Configuration

Set environment variables directly or copy `.env.example` to `.env` and fill it in. For Docker use `--env-file .env`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `ACCESS_TOKEN` | Required | Bearer token for all searches |
| `DEFAULT_PROVIDER` | `gerdoo` | Used when the URL omits the provider |
| `PORT` | `3000` | HTTP port |
| `SEARCH_TIMEOUT_MS` | `15000` | Upstream timeout, 1–120000 milliseconds |
| `RESOLVE_ZAREBIN_LINKS` | `true` | Set to `false` to return the original links without checking Zarebin |
| `RISMOON_API_KEY` | Unset | Server-side key for Rismoon only |

For shared deployments use HTTPS and rate limiting at the reverse proxy. Treat snippets and links as untrusted input to your agent.

## Search contract

`POST /search` supports the core [Perplexity Search API](https://docs.perplexity.ai/api-reference/search-post) format. Send a JSON object with the following fields.

| Field | Accepted values |
| --- | --- |
| `query` | Required string or array of 1–5 strings, up to 8192 UTF-8 bytes each |
| `max_results` | 1–20 across all queries, default 10 |
| `search_domain_filter` | Up to 200 domains, all positive or all prefixed with `-` to exclude |
| `display_server_time` | Boolean, default false |
| `search_type` | `web` |

The response contains a request `id`, a ranked `results` array and optional elapsed `server_time`. Each result includes `title`, `url`, `snippet` and, when available, a publication `date`. The server fetches one page per distinct query, interleaves the lists, filters domains and removes repeated URLs. A provider may return fewer results than requested.

This is a search adapter. It does not generate answers or implement Perplexity-specific features such as historical snapshots, token budgets, date, location or language filters. Unsupported fields return HTTP 400. Invalid credentials return 401, missing Rismoon configuration 503, upstream failures 502 and timeouts 504. Public `GET /health` checks the process without calling providers.

## Development

```sh
bun install --frozen-lockfile
bun run check
bun test
bun run live
```

The live checks send Persian queries to real providers and skip Rismoon unless configured. To add a provider, implement the `Provider` function in `src/providers/`, register it in `src/providers/index.ts`, and add a response fixture test.
