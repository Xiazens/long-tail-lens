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
  assert.ok(inv.log.some(e => /Deepened holder check/.test(e.action)));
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
  assert.ok(thin.trace.some(s => s.label === "Deep Check"));
  const healthy = buildMemo(structuredClone(SAMPLES[0].data), { kind: "sample" });
  assert.ok(healthy.trace.some(s => s.label === "Holder Check Closed"));
  assert.match(healthy.trace.at(-1).label, /^Verdict/);
});
