import { expect, test } from "bun:test";
import { createHandler } from "../src/api";
import { providers } from "../src/providers";
import { parseGerdoo } from "../src/providers/gerdoo";
import { parseRismoon } from "../src/providers/rismoon";
import { webResults, type Provider } from "../src/providers/shared";

const hit = (title: string) => ({ title, snippet: "", url: "https://news.example.org/" + title });
const search: Provider = async q => [hit(q), hit("shared"), hit("more")];
const handler = createHandler({ token: "test", defaultProvider: "zarebin", timeout: 500 }, {
  ...providers, zarebin: search, gerdoo: async () => [hit("gerdoo")],
  torob: async () => { throw new Error("sensitive details"); },
});

function request(body: unknown, suffix = "", token = "test") {
  return new Request("http://localhost/search" + suffix, {
    method: "POST", headers: { authorization: "Bearer " + token }, body: JSON.stringify(body),
  });
}

test("health is public, search requires a bearer token", async () => {
  expect((await handler(new Request("http://localhost/health"))).status).toBe(200);
  expect((await handler(request({}, "", "bad"))).status).toBe(401);
});

test("rejects malformed or unsupported inputs before dispatch", async () => {
  for (const body of [null, {}, { query: [] }, { query: ["a", 3] }, { query: "آ".repeat(4097) },
    { query: "a", max_results: 21 }, { query: "a", search_domain_filter: ["a", "-b"] },
    { query: "a", search_recency_filter: "week" }]) {
    expect((await handler(request(body))).status).toBe(400);
  }
  expect((await handler(request({ query: "a" }, "?provider=constructor"))).status).toBe(400);
});

test("URL selects a provider without changing the body", async () => {
  const response = await handler(request({ query: "a" }, "?provider=gerdoo"));
  expect(await response.json()).toMatchObject({ results: [hit("gerdoo")] });
});

test("interleaves queries, removes duplicate URLs, applies one combined limit", async () => {
  const response = await handler(request({ query: ["a", "b"], max_results: 3, display_server_time: true }));
  expect(await response.json()).toMatchObject({
    results: [hit("a"), hit("b"), hit("shared")], server_time: expect.stringMatching(/^\d+\.\d{3}s$/),
  });
});

test("domain filters use hostname boundaries", async () => {
  for (const [domain, expected] of [["example.org", 3], ["-example.org", 0], ["ample.org", 0]] as const) {
    const response = await handler(request({ query: "a", search_domain_filter: [domain] }));
    const body = await response.json() as { results: unknown[] };
    expect(body.results).toHaveLength(expected);
    expect(body).not.toHaveProperty("server_time");
  }
});

test("sanitizes upstream errors", async () => {
  const response = await handler(request({ query: "a" }, "?provider=torob"));
  expect(response.status).toBe(502);
  expect(await response.text()).not.toContain("sensitive");
});

test("maps the shared web result format and preserves destination domain", async () => {
  const webs = [{ title: "خبر", web_link: "https://example.org/", full_domain: "example.org", description: "<b>متن</b>" }];
  const rows = await webResults(Response.json({ result: { all: { results: { webs } } } }));
  expect(rows[0]).toMatchObject({ title: "خبر", snippet: "متن", domain: "example.org" });
});

test("extracts Gerdoo ranked links and nested highlights", async () => {
  const rows = await parseGerdoo(new Response(`<div data-component-id="result_cards">
    <div data-component-id="result_cards_search_result_0">
    <a href="https://example.org" data-rank="1"><div>تهران</div></a>
    <span class="highlight-text">شهر <em>تهران</em></span></div></div>`));
  expect(rows).toEqual([{ url: "https://example.org", title: "تهران", snippet: "شهر تهران" }]);
});

test("maps Rismoon pages", () => {
  expect(parseRismoon({ data: [{ title: "<mark>تهران</mark>", absolute_url: "https://example.org", summary: "شهر" }] }))
    .toEqual([{ title: "تهران", url: "https://example.org", snippet: "شهر" }]);
});
