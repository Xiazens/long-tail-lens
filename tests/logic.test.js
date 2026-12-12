"use strict";
/* Logic tests: unknown must never read as safe.
   Run: node --test tests/logic.test.js   (no dependencies, no API key, no network) */
const test = require("node:test");
const assert = require("node:assert/strict");
const { SAMPLES, analyze, investigate, buildMemo } = require("../app.js");

const blank = {
  name: "Blank", symbol: "BLNK", address: "Blank1111111111111111111111111111111111111",
  priceUsd: null, marketCapUsd: null, fdvUsd: null, liquidityUsd: null,
  volume24hUsd: null, priceChange: {}, txns24h: null, topPool: null,
  gtScore: null, gtVerified: null, holders: null, top10Pct: null,
  mintAuthority: null, freezeAuthority: null, isHoneypot: null,
  devHoldingPct: null, websites: [], twitter: null, description: ""
};

test("all core fields missing -> verdict withheld, never 'Low/safe'", () => {
  const m = buildMemo(structuredClone(blank), { kind: "sample" });
  assert.equal(m.verdict.state, "withheld");
  assert.match(m.verdict.headline, /withheld/i);
  assert.equal(m.analysis.coreKnown, 0);
  assert.match(m.md, /WITHHOLDS a verdict/);
  assert.doesNotMatch(m.md, /attention is rated Low/);
});

test("unknown mint/freeze/honeypot are open risks, not passes", () => {
  const t = structuredClone(SAMPLES[0].data); // healthy sample
  t.mintAuthority = "unknown"; t.freezeAuthority = "unknown"; t.isHoneypot = "unknown";
  const m = buildMemo(t, { kind: "sample" });
  assert.equal(m.verdict.state, "withheld"); // 3 unknowns hits the threshold
  assert.ok(m.analysis.verify.some(v => /Mint authority status unknown/.test(v)));
  assert.ok(m.log.some(e => /Escalated token-control verification/.test(e.action)));
});

test("one unknown -> verdict issued but caveat is explicit", () => {
  const m = buildMemo(structuredClone(SAMPLES[2].data), { kind: "sample" }); // Quarry
  assert.equal(m.verdict.state, "issued");
  assert.deepEqual(m.analysis.unknowns, ["honeypot check"]);
  assert.match(m.md, /Caveat|unknown: honeypot/);
});

test("complete healthy data -> issued, agent stops with no further lookups", () => {
  const m = buildMemo(structuredClone(SAMPLES[0].data), { kind: "sample" }); // Harbor
  assert.equal(m.verdict.state, "issued");
  assert.equal(m.attention, "Low");
  assert.ok(m.log.some(e => /no further lookups triggered/.test(e.reason)));
});

test("high concentration splits observed vs wallet-identity-unconfirmed", () => {
  const t = structuredClone(SAMPLES[0].data);
  t.top10Pct = 72.5;
  const a = analyze(t);
  const inv = investigate(t, a);
  const flag = a.flags.find(f => /Holder concentration/.test(f.title));
  assert.match(flag.detail, /UNCONFIRMED/);
  assert.ok(inv.log.some(e => /follow-up/.test(e.action)));
  assert.ok(inv.trace.some(x => x.label === "Follow-up Required · Not Run"));
  assert.ok(inv.verdict.nextChecks.some(v => /Identify the top-10 wallets/.test(v)));
});

test("thin-data sample withholds despite many numbers existing", () => {
  const m = buildMemo(structuredClone(SAMPLES[1].data), { kind: "sample" }); // Moonkit
  assert.equal(m.verdict.state, "withheld");
  assert.ok(m.analysis.unknowns.length >= 3);
  assert.match(m.md, /FICTIONAL sample fixture/);
  assert.match(m.md, /Agent investigation log/);
});

test("live source line names CoinGecko Onchain API (Solana) + fetch time", () => {
  const m = buildMemo(structuredClone(SAMPLES[0].data),
                      { kind: "live", fetchedAt: "2026-12-12T07:07:56Z" });
  assert.match(m.md, /Data: CoinGecko Onchain API \(Solana\) · fetched 2026-12-12T07:07:56Z/);
});

test("verified live snapshot reproduces the MOONCAT withheld verdict", () => {
  const { SNAPSHOT } = require("../app.js");
  const m = buildMemo(structuredClone(SNAPSHOT.data),
                      { kind: "snapshot", fetchedAt: SNAPSHOT.fetchedAt });
  assert.equal(m.verdict.state, "withheld");
  assert.equal(m.analysis.coreKnown, 7);
  assert.deepEqual(m.analysis.unknowns,
                   ["verified market cap", "honeypot check", "locked-liquidity %"]);
  assert.equal(m.analysis.flags.filter(f => f.level === "high").length, 6);
  assert.equal(m.analysis.flags.filter(f => f.level === "medium").length, 2);
  assert.match(m.md, /Verified live snapshot/);
  assert.doesNotMatch(m.md, /FICTIONAL/);
});

test("JSON report is structured and agent-consumable", () => {
  const m = buildMemo(structuredClone(SAMPLES[1].data), { kind: "sample" });
  const j = JSON.parse(JSON.stringify(m.json));
  assert.equal(j.schema, "long-tail-lens/memo@1");
  assert.equal(j.verdict.state, "withheld");
  assert.equal(j.source.fictional, true);
  assert.ok(Array.isArray(j.flags) && Array.isArray(j.agentLog));
  assert.equal(j.agentTrace.at(-1).label, "HOLD — Verdict Withheld");
  assert.ok(j.coreFields.unknowns.length >= 3);
});

test("agent trace shows branch triggers, not just a fixed pipeline", () => {
  const thin = buildMemo(structuredClone(SAMPLES[1].data), { kind: "sample" });
  assert.ok(thin.trace.some(s => s.label === "Concentration Triggered"));
  assert.ok(thin.trace.some(s => s.label === "Follow-up Required · Not Run"));
  assert.ok(!thin.trace.some(s => s.label === "Deep Check"));
  const healthy = buildMemo(structuredClone(SAMPLES[0].data), { kind: "sample" });
  assert.ok(healthy.trace.some(s => s.label === "Holder Check Closed"));
  assert.match(healthy.trace.at(-1).label, /^Verdict/);
});

test("attribution: GeckoTerminal credit in memo HTML, Markdown and JSON", () => {
  const { SNAPSHOT } = require("../app.js");
  const m = buildMemo(structuredClone(SNAPSHOT.data),
                      { kind: "snapshot", fetchedAt: SNAPSHOT.fetchedAt });
  assert.match(m.md, /On-chain data powered by GeckoTerminal — https:\/\/www\.geckoterminal\.com/);
  assert.match(m.html, /On-chain data powered by <a href="https:\/\/www\.geckoterminal\.com"/);
  assert.equal(m.json.source.attribution.text, "On-chain data powered by GeckoTerminal");
  assert.equal(m.json.source.attribution.url, "https://www.geckoterminal.com");
});

test("MOONCAT churn ratio is 8.73x everywhere (exact source values)", () => {
  const { SNAPSHOT } = require("../app.js");
  const m = buildMemo(structuredClone(SNAPSHOT.data),
                      { kind: "snapshot", fetchedAt: SNAPSHOT.fetchedAt });
  // 79,808.89 / 9,144.30 = 8.728 -> 8.73
  assert.ok(Math.abs(m.analysis.churn - 79808.89 / 9144.30) < 1e-9);
  assert.match(m.md, /\(8\.73× liquidity\)/);
  assert.doesNotMatch(m.md, /8\.77/);
});

test("unknown fields carry endpoint + fetch-time provenance", () => {
  const { SNAPSHOT } = require("../app.js");
  const m = buildMemo(structuredClone(SNAPSHOT.data),
                      { kind: "snapshot", fetchedAt: SNAPSHOT.fetchedAt });
  const prov = m.json.coreFields.unknownProvenance;
  assert.equal(prov.length, 3);
  assert.ok(prov.every(x => x.endpoint.startsWith("GET /onchain/") &&
                             x.fetchedAt === SNAPSHOT.fetchedAt));
  assert.match(m.md, /Unknown: honeypot check — GET \/onchain\/networks\/solana\/tokens\/\{address\}\/info/);
});

test("follow-up trace/log match what actually ran (run / failed / not run)", () => {
  const base = structuredClone(SAMPLES[1].data); // concentration triggers
  const notRun = buildMemo(structuredClone(base), { kind: "sample" });
  assert.ok(notRun.trace.some(x => x.label === "Follow-up Required · Not Run"));
  assert.match(notRun.md, /not run in sample\/snapshot mode/);
  assert.equal(notRun.json.followUp.status, "not-run");

  const ran = structuredClone(base);
  ran.followUp = { status: "run", endpoint: "GET /onchain/networks/solana/tokens/{address}/top_traders",
                   fetchedAt: "2026-12-12T10:00:00Z",
                   summary: "10 top traders returned; none carry address labels.",
                   traders: [] };
  const mRun = buildMemo(ran, { kind: "live", fetchedAt: "2026-12-12T10:00:00Z" });
  assert.ok(mRun.trace.some(x => x.label === "Deep Check · Top Traders"));
  assert.match(mRun.md, /Ran follow-up top-trader lookup/);
  assert.equal(mRun.json.followUp.status, "run");

  const failed = structuredClone(base);
  failed.followUp = { status: "failed", endpoint: "GET /onchain/networks/solana/tokens/{address}/top_traders",
                      fetchedAt: "2026-12-12T10:00:00Z", error: "rate limit (429)", traders: [] };
  const mFail = buildMemo(failed, { kind: "live", fetchedAt: "2026-12-12T10:00:00Z" });
  assert.ok(mFail.trace.some(x => x.label === "Deep Check Failed"));
  assert.match(mFail.md, /lookup failed/);
});
