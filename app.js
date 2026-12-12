"use strict";
/* Long Tail Lens — read-only token due-diligence agent.
   Not a safety-score screener: when the data is too thin to support a
   conclusion, the agent says so, shows exactly which fields are missing,
   and lists what to verify next instead of issuing a verdict.
   No trading, no wallet connection, no financial advice.
   Live data: CoinGecko on-chain (GeckoTerminal) endpoints, Analyst plan:
     GET https://pro-api.coingecko.com/api/v3/onchain/search/pools?query=..&network=solana&include=base_token,quote_token,dex
     GET https://pro-api.coingecko.com/api/v3/onchain/networks/solana/tokens/{address}?include=top_pools
     GET https://pro-api.coingecko.com/api/v3/onchain/networks/solana/tokens/{address}/info
     GET https://pro-api.coingecko.com/api/v3/onchain/networks/solana/tokens/{address}/top_traders
       (conditional follow-up, only when holder concentration triggers it, live mode only)
   Auth header: x-cg-pro-api-key (key supplied by the user in the UI, session only). */

const API_BASE = "https://pro-api.coingecko.com/api/v3";
const NETWORK = "solana";
const ATTRIBUTION_TEXT = "On-chain data powered by GeckoTerminal";
const ATTRIBUTION_URL = "https://www.geckoterminal.com";

/* ---------- Sample fixtures (fictional, for key-less demo) ---------- */
const SAMPLES = [
  {
    id: "sample-healthy",
    label: "Sample A · “Harbor” (fictional)",
    blurb: "Established long-tail token: deep liquidity, broad holders, controls renounced.",
    tag: "Expected: verdict issued · low attention",
    data: {
      name: "Harbor Protocol", symbol: "HARBOR", address: "Samp1eHarbor1111111111111111111111111111111",
      priceUsd: 0.0421, marketCapUsd: 18_400_000, fdvUsd: 21_050_000,
      liquidityUsd: 1_920_000, volume24hUsd: 640_000,
      priceChange: { h1: 0.8, h6: 2.1, h24: 4.6 },
      txns24h: { buys: 1_240, sells: 1_105, buyers: 860, sellers: 790 },
      topPool: { name: "HARBOR / SOL", address: "Samp1eHarborPool11111111111111111111111111",
                 reserveUsd: 1_540_000, createdAt: "2025-08-14T00:00:00Z", lockedLiquidityPct: 82 },
      gtScore: 78.4, gtVerified: true, holders: 24_310, top10Pct: 21.4,
      mintAuthority: "no", freezeAuthority: "no", isHoneypot: "no", devHoldingPct: 1.8,
      websites: ["https://example.invalid/harbor"], twitter: "harbor_example",
      description: "Fictional sample token used to demonstrate the memo pipeline."
    }
  },
  {
    id: "sample-thin",
    label: "Sample B · “Moonkit” (fictional)",
    blurb: "Fresh launchpad token: numbers exist, but mint/freeze/honeypot status and locked liquidity are unknown.",
    tag: "Expected: verdict WITHHELD — data too thin to conclude",
    data: {
      name: "Moonkit", symbol: "MKIT", address: "Samp1eMoonkit111111111111111111111111111111",
      priceUsd: 0.00000312, marketCapUsd: null, fdvUsd: 3_120_000,
      liquidityUsd: 18_400, volume24hUsd: 212_000,
      priceChange: { h1: 38.2, h6: 164.0, h24: 412.0 },
      txns24h: { buys: 3_910, sells: 2_480, buyers: 1_530, sellers: 1_120 },
      topPool: { name: "MKIT / SOL", address: "Samp1eMoonkitPool1111111111111111111111111",
                 reserveUsd: 18_400, createdAt: new Date(Date.now() - 9 * 3600e3).toISOString(), lockedLiquidityPct: null },
      gtScore: 31.7, gtVerified: false, holders: 412, top10Pct: 57.9,
      mintAuthority: "unknown", freezeAuthority: "unknown", isHoneypot: "unknown", devHoldingPct: 14.6,
      websites: [], twitter: null,
      description: "Fictional sample token used to demonstrate the memo pipeline."
    }
  },
  {
    id: "sample-mixed",
    label: "Sample C · “Quarry” (fictional)",
    blurb: "Mid-cap utility token: OK liquidity, but mint authority retained and sell pressure rising.",
    tag: "Expected: verdict issued · moderate, with caveats",
    data: {
      name: "Quarry DAO", symbol: "QRY", address: "Samp1eQuarry1111111111111111111111111111111",
      priceUsd: 0.318, marketCapUsd: 6_900_000, fdvUsd: 9_540_000,
      liquidityUsd: 420_000, volume24hUsd: 96_000,
      priceChange: { h1: -3.4, h6: -11.8, h24: -27.5 },
      txns24h: { buys: 402, sells: 918, buyers: 351, sellers: 640 },
      topPool: { name: "QRY / SOL", address: "Samp1eQuarryPool11111111111111111111111111",
                 reserveUsd: 268_000, createdAt: "2026-09-02T00:00:00Z", lockedLiquidityPct: 65 },
      gtScore: 62.4, gtVerified: false, holders: 3_870, top10Pct: 38.6,
      mintAuthority: "yes", freezeAuthority: "no", isHoneypot: "unknown", devHoldingPct: 8.9,
      websites: ["https://example.invalid/quarry"], twitter: "quarry_example",
      description: "Fictional sample token used to demonstrate the memo pipeline."
    }
  }
];

/* ---------- Verified live snapshot (REAL on-chain data, point in time) ----------
   Reconstructed from examples/live-memo-snapshot.md: MOONCAT data fetched from
   the CoinGecko Onchain API (Solana) at 2026-12-12T07:09:00.946Z and run through
   this app's own buildMemo(). Not fictional — but frozen at fetch time; values
   will have moved since. Lets anyone see a real long-tail result with no key. */
const SNAPSHOT = {
  id: "snapshot-mooncat",
  label: "Verified Live Snapshot · MOONCAT",
  blurb: "Real on-chain data fetched 2026-12-12T07:09Z. Numbers existed, core fields were missing.",
  tag: "Real data · verdict WITHHELD at fetch time",
  fetchedAt: "2026-12-12T07:09:00.946Z",
  data: {
    name: "MOONCAT", symbol: "MOONCAT", address: "kBikgzT3saNmJ7fm4zFNEd194z2GDEezZdDZTMHnSbt",
    priceUsd: 0.0000644, marketCapUsd: null, fdvUsd: 64_400,
    liquidityUsd: 9_144.30, volume24hUsd: 79_808.89,
    priceChange: { h1: 0.0, h6: 0.0, h24: 66.0 },
    txns24h: { buys: 446, sells: 813, buyers: null, sellers: null },
    topPool: { name: "MOONCAT / SOL", address: null,
               reserveUsd: 18_836.08, createdAt: "2026-12-11T13:09:00Z", lockedLiquidityPct: null },
    gtScore: 41, gtVerified: false, holders: 16, top10Pct: 96.9,
    mintAuthority: "no", freezeAuthority: "no", isHoneypot: "unknown", devHoldingPct: 15.4,
    websites: [], twitter: null,
    description: "Verified live snapshot of real CoinGecko on-chain data (see examples/live-memo-snapshot.md)."
  }
};

/* ---------- Helpers ---------- */
const $ = (s) => document.querySelector(s);
const num = (v) => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? null : Number(v));
const fmtUsd = (v) => {
  if (v === null || v === undefined) return "unknown";
  if (Math.abs(v) >= 1e9) return "$" + (v / 1e9).toFixed(2) + "B";
  if (Math.abs(v) >= 1e6) return "$" + (v / 1e6).toFixed(2) + "M";
  if (Math.abs(v) >= 1e3) return "$" + (v / 1e3).toFixed(1) + "K";
  return "$" + v.toFixed(2);
};
const fmtPrice = (v) => v === null ? "unknown" :
  "$" + (v >= 1 ? v.toFixed(4) : v >= 0.01 ? v.toFixed(5) : v.toPrecision(3));
const fmtPct = (v, signed = false) => v === null ? "unknown" :
  (signed && v > 0 ? "+" : "") + v.toFixed(1) + "%";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const shortAddr = (a) => a && a.length > 14 ? a.slice(0, 6) + "…" + a.slice(-6) : (a || "unknown");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function setStep(name) {
  const order = ["resolve", "fetch", "check", "branch", "flag", "draft"];
  document.querySelectorAll("#steps li").forEach((li) => {
    const i = order.indexOf(li.dataset.step), cur = order.indexOf(name);
    li.classList.toggle("active", li.dataset.step === name);
    li.classList.toggle("done", cur === -1 ? true : i < cur);
  });
}
function setStatus(msg) { $("#status").textContent = msg || ""; }

/* ---------- Risk rules ---------- */
function analyze(t, referenceTime) {
  const flags = [], verify = [];
  const add = (level, title, detail) => flags.push({ level, title, detail });

  const mcapBasis = t.marketCapUsd ?? t.fdvUsd;
  const liqRatio = (t.liquidityUsd !== null && mcapBasis) ? (t.liquidityUsd / mcapBasis) * 100 : null;
  const churn = (t.volume24hUsd !== null && t.liquidityUsd) ? t.volume24hUsd / t.liquidityUsd : null;

  if (t.liquidityUsd === null) verify.push("Total DEX liquidity could not be read — check pools manually.");
  else if (t.liquidityUsd < 10_000) add("high", "Very thin liquidity",
    `Total reserve is ${fmtUsd(t.liquidityUsd)}. Even small orders can move the price sharply, and exiting may be difficult.`);
  else if (t.liquidityUsd < 50_000) add("medium", "Thin liquidity",
    `Total reserve is ${fmtUsd(t.liquidityUsd)} — slippage risk is material for anything beyond small orders.`);
  else if (t.liquidityUsd < 250_000) add("info", "Modest liquidity",
    `Total reserve is ${fmtUsd(t.liquidityUsd)}. Workable for small orders; check depth before sizing up.`);

  if (liqRatio !== null && liqRatio < 2) add("high", "Liquidity tiny vs. valuation",
    `Liquidity is ${fmtPct(liqRatio)} of ${t.marketCapUsd ? "market cap" : "FDV"}. Headline valuation is supported by very little tradable depth.`);
  else if (liqRatio !== null && liqRatio < 5) add("medium", "Low liquidity-to-valuation ratio",
    `Liquidity is ${fmtPct(liqRatio)} of ${t.marketCapUsd ? "market cap" : "FDV"} — price is fragile relative to the quoted valuation.`);
  if (t.marketCapUsd === null) verify.push("Market cap is unverified (API returned null); FDV is shown instead and may overstate circulating value.");

  if (churn !== null && churn > 3) add("high", "Extreme volume churn",
    `24h volume is ${churn.toFixed(1)}× total liquidity — consistent with speculation, wash activity, or a launch spike rather than steady demand.`);
  else if (churn !== null && churn > 1.5) add("medium", "High volume churn",
    `24h volume is ${churn.toFixed(1)}× total liquidity; turnover is elevated for the available depth.`);
  if (t.volume24hUsd !== null && t.volume24hUsd < 1_000) add("medium", "Near-zero activity",
    `24h volume is only ${fmtUsd(t.volume24hUsd)} — the quoted price may be stale.`);

  const pc = t.priceChange || {};
  if (pc.h24 !== null && pc.h24 !== undefined && Math.abs(pc.h24) > 50)
    add("high", "Violent 24h price move", `Price moved ${fmtPct(pc.h24, true)} in 24h. Entries here are chasing or catching a falling knife, not investing.`);
  else if (pc.h24 !== null && pc.h24 !== undefined && Math.abs(pc.h24) > 25)
    add("medium", "Large 24h price move", `Price moved ${fmtPct(pc.h24, true)} in 24h — volatility is well above large-cap norms.`);
  if (pc.h1 !== null && pc.h1 !== undefined && Math.abs(pc.h1) > 20)
    add("medium", "Sharp 1h move", `Price moved ${fmtPct(pc.h1, true)} in the last hour; conditions are changing faster than a memo can track.`);

  const tx = t.txns24h;
  if (tx && tx.buys > 0 && tx.sells > tx.buys * 2)
    add("medium", "Sell-side dominance", `24h sells (${tx.sells.toLocaleString()}) are more than double buys (${tx.buys.toLocaleString()}).`);
  if (tx && tx.sells > 0 && tx.buys > tx.sells * 3)
    add("info", "Buy-side dominance", `24h buys (${tx.buys.toLocaleString()}) are over 3× sells (${tx.sells.toLocaleString()}) — check whether this is organic or incentivised.`);

  if (t.top10Pct !== null && t.top10Pct > 50) add("high", "Holder concentration (observed)",
    `Top 10 holders control ${fmtPct(t.top10Pct)} of supply. Separately: who those wallets are is ` +
    `UNCONFIRMED — the figure can include CEX, treasury, LP or team wallets, so concentration is ` +
    `observed but its meaning is not yet established. Identify the top wallets before concluding.`);
  else if (t.top10Pct !== null && t.top10Pct > 35) add("medium", "Notable holder concentration (observed)",
    `Top 10 holders control ${fmtPct(t.top10Pct)} of supply. Wallet identity is unconfirmed ` +
    `(CEX/treasury/LP/team wallets may be included) — observed concentration, unconfirmed meaning.`);
  if (t.holders !== null && t.holders < 100) add("high", "Very few holders", `Only ${t.holders.toLocaleString()} holders — exit liquidity depends on a handful of wallets.`);
  else if (t.holders !== null && t.holders < 500) add("medium", "Small holder base", `${t.holders.toLocaleString()} holders; distribution is still fragile.`);
  if (t.holders === null) verify.push("Holder count/distribution unavailable (beta data) — verify on an explorer.");

  if (t.gtScore !== null && t.gtScore < 40) add("high", "Low GT Score",
    `GT Score is ${t.gtScore.toFixed(0)}/100 — GeckoTerminal's pool/transaction/creation/info/holder composite is weak.`);
  else if (t.gtScore !== null && t.gtScore < 60) add("medium", "Middling GT Score",
    `GT Score is ${t.gtScore.toFixed(0)}/100. Treat metadata and activity signals with caution.`);
  if (t.gtVerified === false) verify.push("Token is not GT Verified — name, links and description metadata are unvetted and could impersonate another project.");

  if (t.mintAuthority === "yes") add("high", "Mint authority retained",
    "Supply can still be inflated by the mint authority. Confirm who holds it and under what constraints.");
  else if (t.mintAuthority === "unknown" || t.mintAuthority === null) verify.push("Mint authority status unknown — confirm it is renounced or held by a multisig/timelock.");
  if (t.freezeAuthority === "yes") add("high", "Freeze authority retained",
    "Holder accounts can be frozen by the freeze authority — a direct custody risk.");
  else if (t.freezeAuthority === "unknown" || t.freezeAuthority === null) verify.push("Freeze authority status unknown — confirm it is renounced.");
  if (t.isHoneypot === "yes") add("high", "Honeypot flagged", "API flags this token as a honeypot: buying may be possible while selling is blocked.");
  else if (t.isHoneypot === "unknown" || t.isHoneypot === null) verify.push("Honeypot check inconclusive — test sellability with a dust amount before any real size, or use an independent checker.");

  if (t.devHoldingPct !== null && t.devHoldingPct > 20) add("high", "Large developer holding",
    `Developer wallet holds ${fmtPct(t.devHoldingPct)} of supply.`);
  else if (t.devHoldingPct !== null && t.devHoldingPct > 10) add("medium", "Notable developer holding",
    `Developer wallet holds ${fmtPct(t.devHoldingPct)} of supply — look for vesting/lock evidence.`);

  if (t.topPool && t.topPool.createdAt) {
    const ageDays = ((referenceTime ? Date.parse(referenceTime) : Date.now()) - Date.parse(t.topPool.createdAt)) / 86400e3;
    if (ageDays < 1) add("high", "Pool is brand new", `Top pool was created ${Math.max(ageDays * 24, 0).toFixed(0)}h ago — no track record, rug window is wide open.`);
    else if (ageDays < 7) add("medium", "Young pool", `Top pool is ${ageDays.toFixed(1)} days old; liquidity behaviour is unproven.`);
  }
  if (t.topPool && (t.topPool.lockedLiquidityPct === null || t.topPool.lockedLiquidityPct === undefined))
    verify.push("Locked-liquidity percentage unavailable for the top pool — check whether LP is locked or burned.");
  else if (t.topPool && t.topPool.lockedLiquidityPct < 50)
    add("medium", "Liquidity mostly unlocked", `Only ${fmtPct(t.topPool.lockedLiquidityPct)} of top-pool liquidity is locked; the rest can be pulled.`);

  if (!t.websites || t.websites.length === 0) verify.push("No website listed in token metadata — identity and roadmap claims cannot be cross-checked.");
  verify.push("Check the mint address against the project's official channels — symbol/name look-alikes are common in the long tail.");
  verify.push("Re-run this memo before acting: long-tail liquidity and holder data change quickly.");

  const weight = flags.reduce((s, f) => s + (f.level === "high" ? 3 : f.level === "medium" ? 1.5 : 0.5), 0);
  const attention = weight >= 9 ? "High" : weight >= 2.5 ? "Moderate" : "Low";

  /* Core-field completeness: the fields a verdict cannot be issued without.
     A missing field is recorded as unknown — it never counts as "safe". */
  const unknownCtl = (v) => v === null || v === undefined || v === "unknown";
  const core = [
    ["DEX liquidity", t.liquidityUsd !== null],
    ["verified market cap", t.marketCapUsd !== null],
    ["24h volume", t.volume24hUsd !== null],
    ["holder count", t.holders !== null],
    ["top-10 holder share", t.top10Pct !== null],
    ["mint authority", !unknownCtl(t.mintAuthority)],
    ["freeze authority", !unknownCtl(t.freezeAuthority)],
    ["honeypot check", !unknownCtl(t.isHoneypot)],
    ["GT Score", t.gtScore !== null],
    ["locked-liquidity %", !!(t.topPool && t.topPool.lockedLiquidityPct !== null &&
                              t.topPool.lockedLiquidityPct !== undefined)]
  ];
  const unknowns = core.filter(([, known]) => !known).map(([label]) => label);
  return { flags, verify, attention, liqRatio, churn,
           coreTotal: core.length, coreKnown: core.length - unknowns.length, unknowns };
}


/* ---------- Investigation branching ----------
   The agent does not run one fixed checklist. What it finds decides what it
   checks next — and when the evidence cannot support a conclusion, it
   withholds the verdict and says exactly what is missing. Every branch
   decision is logged with its reason, in the UI and in the memo. */
const WITHHOLD_UNKNOWN_THRESHOLD = 3; // >= this many unknown core fields -> no verdict

function investigate(t, a) {
  const log = [];
  const step = (action, reason) => log.push({ action, reason });
  const nextChecks = [];

  step("Fetched token, top pool and security data",
       "baseline evidence for every later branch decision");

  // Branch 1 — holder concentration: observed number vs unconfirmed identity.
  // In live mode this branch actually runs a follow-up top-traders lookup
  // (see fetchLiveToken); t.followUp records the call, its result, or its
  // failure. In sample/snapshot mode no call is made and the log says so.
  const fu = t.followUp || null;
  if (t.top10Pct !== null && t.top10Pct > 35) {
    if (fu && fu.status === "run") {
      step(`Ran follow-up top-trader lookup — top 10 hold ${fmtPct(t.top10Pct)}`,
           `concentration triggered an extra read-only call (${fu.endpoint}) at ${fu.fetchedAt}. ` +
           `Result: ${fu.summary} Wallet identity is still reported separately from the ` +
           `observed concentration number.`);
    } else if (fu && fu.status === "failed") {
      step(`Follow-up top-trader lookup failed — top 10 hold ${fmtPct(t.top10Pct)}`,
           `concentration triggered an extra read-only call (${fu.endpoint}), but it failed: ` +
           `${fu.error}. Wallet identity therefore remains unconfirmed.`);
    } else {
      step(`Holder concentration triggered a follow-up — top 10 hold ${fmtPct(t.top10Pct)}`,
           "follow-up required · not run in sample/snapshot mode (no live call is made on " +
           "fixture or frozen data). Concentration is observed, but wallet identity " +
           "(CEX / treasury / LP / team) is unconfirmed, so the agent separates the two " +
           "instead of treating the number as a verdict");
    }
    nextChecks.push("Identify the top-10 wallets on an explorer (CEX, treasury, LP, team, or unknown) — concentration alone does not say who can sell.");
  } else if (t.top10Pct === null) {
    step("Could not assess holder concentration",
         "top-10 share is missing from the data; absence of evidence is not evidence of distribution");
    nextChecks.push("Get holder distribution from an explorer — it is missing from the API response.");
  } else {
    step(`Holder check closed — top 10 hold ${fmtPct(t.top10Pct)}`,
         "below the 35% deepening threshold, so no further holder lookups were triggered");
  }

  // Branch 2 — token controls.
  const unknownCtl = (v) => v === null || v === undefined || v === "unknown";
  const ctlUnknown = [["mint authority", t.mintAuthority],
                      ["freeze authority", t.freezeAuthority],
                      ["honeypot check", t.isHoneypot]]
                     .filter(([, v]) => unknownCtl(v)).map(([k]) => k);
  if (ctlUnknown.length) {
    step(`Escalated token-control verification — unknown: ${ctlUnknown.join(", ")}`,
         "an unknown control is treated as an open risk, never as a pass");
    nextChecks.push(`Confirm ${ctlUnknown.join(", ")} independently (explorer / dust sell test) before any size.`);
  } else {
    step("Token-control check closed",
         `mint=${t.mintAuthority}, freeze=${t.freezeAuthority}, honeypot=${t.isHoneypot} — all three reported, nothing left open`);
  }

  // Branch 3 — liquidity lock.
  if (t.topPool && (t.topPool.lockedLiquidityPct === null || t.topPool.lockedLiquidityPct === undefined)) {
    step("Flagged locked-liquidity as unverifiable",
         "the API returned no locked-liquidity percentage for the top pool, so LP-pull risk cannot be ruled in or out");
    nextChecks.push("Check whether top-pool LP is locked or burned, and for how long.");
  } else if (t.topPool) {
    step(`Liquidity-lock check closed — ${fmtPct(t.topPool.lockedLiquidityPct)} locked`,
         "reported by the API; no extra lookup triggered");
  }

  // Branch 4 — completeness gate: issue a verdict, or withhold it.
  const withheld = t.liquidityUsd === null || a.unknowns.length >= WITHHOLD_UNKNOWN_THRESHOLD;
  let verdict;
  if (withheld) {
    const why = t.liquidityUsd === null
      ? "DEX liquidity itself could not be read"
      : `${a.unknowns.length} of ${a.coreTotal} core fields are unknown (${a.unknowns.join(", ")})`;
    step("WITHHELD the verdict",
         `${why}. Numbers exist, but they do not add up to a defensible conclusion yet`);
    verdict = { state: "withheld",
                headline: "Verdict withheld — insufficient data to conclude",
                reasons: a.unknowns.map(u => `Unknown: ${u}`),
                nextChecks };
  } else {
    step(`Issued a ${a.attention}-attention verdict`,
         `${a.coreKnown}/${a.coreTotal} core fields known` +
         (a.unknowns.length ? `; remaining unknowns (${a.unknowns.join(", ")}) are listed as caveats, not silently passed` : "") +
         " — no further lookups triggered");
    verdict = { state: "issued",
                headline: `${a.attention} attention`,
                reasons: a.unknowns.map(u => `Caveat — unknown: ${u}`),
                nextChecks };
  }
  // Compact trace for the UI header: Fetch -> branch triggers -> Verdict/HOLD.
  const trace = [
    { label: "Fetch", state: "done" },
    { label: "Cross-check", state: "done" },
    t.top10Pct !== null && t.top10Pct > 35
      ? { label: "Concentration Triggered", state: "warn" }
      : t.top10Pct === null
        ? { label: "Concentration Unknown", state: "warn" }
        : { label: "Holder Check Closed", state: "done" },
    // The follow-up chip must match what actually happened: a real extra
    // call in live mode, an honest failure, or "not run" on fixture data.
    (t.top10Pct !== null && t.top10Pct > 35)
      ? (fu && fu.status === "run"
          ? { label: "Deep Check · Top Traders", state: "warn" }
          : fu && fu.status === "failed"
            ? { label: "Deep Check Failed", state: "warn" }
            : { label: "Follow-up Required · Not Run", state: "warn" })
      : (ctlUnknown.length || (t.topPool && (t.topPool.lockedLiquidityPct === null ||
            t.topPool.lockedLiquidityPct === undefined)))
        ? { label: "Follow-up Required · Not Run", state: "warn" }
        : { label: "Controls Closed", state: "done" },
    verdict.state === "withheld"
      ? { label: "HOLD — Verdict Withheld", state: "hold" }
      : { label: `Verdict · ${a.attention}`, state: "done" }
  ];
  return { log, verdict, trace };
}

/* ---------- Memo rendering ---------- */
let currentMemoMarkdown = "", currentMemoJson = "", currentSymbol = "token";

function sourceLine(source, generatedAt) {
  // source: { kind: "live" | "sample", fetchedAt?: ISO string }
  if (source && source.kind === "snapshot")
    return `Data: Verified live snapshot · CoinGecko Onchain API (Solana) · fetched ${source.fetchedAt} · ` +
           `real on-chain data, frozen at fetch time (values will have moved since) · ` +
           `endpoints /onchain/search/pools, /onchain/networks/solana/tokens/{address}?include=top_pools, ` +
           `/onchain/networks/solana/tokens/{address}/info · ` +
           `${ATTRIBUTION_TEXT} (${ATTRIBUTION_URL})`;
  if (source && source.kind === "live")
    return `Data: CoinGecko Onchain API (Solana) · fetched ${source.fetchedAt || generatedAt} · ` +
           `endpoints /onchain/search/pools, /onchain/networks/solana/tokens/{address}?include=top_pools, ` +
           `/onchain/networks/solana/tokens/{address}/info · ` +
           `${ATTRIBUTION_TEXT} (${ATTRIBUTION_URL})`;
  return `Data: FICTIONAL sample fixture (not a real token, not live data) · generated ${generatedAt} · ` +
         `same pipeline as live CoinGecko Onchain API (Solana) data`;
}

/* Where each unknown core field came from: endpoint + fetch time, so a
   withheld verdict can be audited back to the exact response that lacked it. */
const UNKNOWN_PROVENANCE = {
  "DEX liquidity": ["GET /onchain/networks/solana/tokens/{address}?include=top_pools", "total_reserve_in_usd missing/null"],
  "verified market cap": ["GET /onchain/networks/solana/tokens/{address}?include=top_pools", "market_cap_usd = null (unverified)"],
  "24h volume": ["GET /onchain/networks/solana/tokens/{address}?include=top_pools", "volume_usd.h24 missing/null"],
  "holder count": ["GET /onchain/networks/solana/tokens/{address}/info", "holders.count missing/null"],
  "top-10 holder share": ["GET /onchain/networks/solana/tokens/{address}/info", "holders.distribution_percentage.top_10 missing/null"],
  "mint authority": ["GET /onchain/networks/solana/tokens/{address}/info", 'mint_authority = "unknown"/absent'],
  "freeze authority": ["GET /onchain/networks/solana/tokens/{address}/info", 'freeze_authority = "unknown"/absent'],
  "honeypot check": ["GET /onchain/networks/solana/tokens/{address}/info", 'is_honeypot = "unknown"/absent'],
  "GT Score": ["GET /onchain/networks/solana/tokens/{address}/info", "gt_score missing/null"],
  "locked-liquidity %": ["GET /onchain/networks/solana/tokens/{address}?include=top_pools", "top-pool locked_liquidity_percentage absent"]
};
function unknownProvenance(unknowns, source, generatedAt) {
  const when = (source && source.fetchedAt) || generatedAt;
  const kind = (source && source.kind) || "sample";
  return unknowns.map((u) => {
    const [endpoint, field] = UNKNOWN_PROVENANCE[u] || ["(endpoint not mapped)", "field absent"];
    return { field: u, endpoint, detail: field, fetchedAt: when,
             note: kind === "sample" ? "fictional fixture value, not a live response" :
                   kind === "snapshot" ? "verified live snapshot response" : "live response" };
  });
}

function buildMemo(t, source) {
  const a = analyze(t, source && source.kind === "snapshot" ? source.fetchedAt : undefined);
  const inv = investigate(t, a);
  const generatedAt = new Date().toISOString();
  const src = sourceLine(source, generatedAt);
  const provenance = unknownProvenance(a.unknowns, source, generatedAt);
  const provenanceLines = provenance.map(pr =>
    `Unknown: ${pr.field} — ${pr.endpoint} (${pr.detail}), fetched ${pr.fetchedAt} · ${pr.note}.`);
  const pc = t.priceChange || {}, tx = t.txns24h;
  const rows = [
    ["Price", fmtPrice(t.priceUsd)],
    ["Market cap", t.marketCapUsd === null ? "unverified (null from API)" : fmtUsd(t.marketCapUsd)],
    ["FDV", fmtUsd(t.fdvUsd)],
    ["Total DEX liquidity", fmtUsd(t.liquidityUsd)],
    ["Liquidity / " + (t.marketCapUsd ? "market cap" : "FDV"), a.liqRatio === null ? "unknown" : fmtPct(a.liqRatio)],
    ["24h volume", fmtUsd(t.volume24hUsd) + (a.churn !== null ? ` (${a.churn.toFixed(2)}× liquidity)` : "")],
    ["Price change 1h / 6h / 24h", [pc.h1, pc.h6, pc.h24].map((v) => fmtPct(v ?? null, true)).join(" / ")],
    ["24h buys / sells", tx ? `${tx.buys.toLocaleString()} / ${tx.sells.toLocaleString()}` : "unknown"],
    ["Top pool", t.topPool ? `${t.topPool.name} · reserve ${fmtUsd(t.topPool.reserveUsd)} · created ${t.topPool.createdAt ? t.topPool.createdAt.slice(0, 10) : "unknown"}` : "unknown"],
    ["GT Score", t.gtScore === null ? "unknown" : t.gtScore.toFixed(0) + " / 100" + (t.gtVerified ? " · GT Verified" : " · not GT Verified")],
    ["Holders", t.holders === null ? "unknown" : t.holders.toLocaleString() +
      (t.top10Pct !== null ? ` · top 10 hold ${fmtPct(t.top10Pct)} (wallet identity unconfirmed)` : "")],
    ["Mint / freeze authority", `${t.mintAuthority ?? "unknown"} / ${t.freezeAuthority ?? "unknown"}`],
    ["Honeypot flag", t.isHoneypot ?? "unknown"],
    ["Developer holding", t.devHoldingPct === null ? "unknown" : fmtPct(t.devHoldingPct)],
    ["Core fields known", `${a.coreKnown} / ${a.coreTotal}` +
      (a.unknowns.length ? ` · unknown: ${a.unknowns.join(", ")}` : "")]
  ];
  const flagCounts = `${a.flags.filter(f => f.level === "high").length} high and ` +
                     `${a.flags.filter(f => f.level === "medium").length} medium flags`;
  const summary =
    `${t.name} (${t.symbol}) trades at ${fmtPrice(t.priceUsd)} with ` +
    `${t.marketCapUsd === null ? "unverified market cap and " + fmtUsd(t.fdvUsd) + " FDV" : fmtUsd(t.marketCapUsd) + " market cap"}, ` +
    `${fmtUsd(t.liquidityUsd)} of DEX liquidity and ${fmtUsd(t.volume24hUsd)} of 24h volume. ` +
    (inv.verdict.state === "withheld"
      ? `The rules raised ${flagCounts}, but ${a.unknowns.length} of ${a.coreTotal} core fields are ` +
        `unknown (${a.unknowns.join(", ")}), so the agent WITHHOLDS a verdict: the numbers that exist ` +
        `do not yet support a defensible conclusion. The open checks below are the way to one.`
      : `The rule engine raised ${flagCounts} with ${a.coreKnown}/${a.coreTotal} core fields known, so ` +
        `diligence attention is rated ${a.attention}. This is a research triage rating, not a safety ` +
        `score or a recommendation.`);

  const md = [
    `# Due-Diligence Memo — ${t.name} (${t.symbol})`,
    ``,
    `- Network: Solana · Mint: \`${t.address}\``,
    `- ${src}`,
    `- Attribution: ${ATTRIBUTION_TEXT} — ${ATTRIBUTION_URL}`,
    `- Verdict: **${inv.verdict.headline}**` +
      (inv.verdict.state === "withheld"
        ? ` (flag load so far would be ${a.attention} attention, but no verdict is issued on incomplete data)`
        : ` (triage rating, not a safety score)`),
    ``, `## Summary`, summary, ``,
    `## Agent investigation log`, ``,
    ...inv.log.map((e, i) => `${i + 1}. **${e.action}** — ${e.reason}.`),
    ``, `## Key metrics`, ``,
    `| Metric | Value |`, `|---|---|`,
    ...rows.map(([k, v]) => `| ${k} | ${v} |`),
    ``, `## Risk flags`, ``,
    ...(a.flags.length ? a.flags.map(f => `- **${f.level.toUpperCase()} — ${f.title}:** ${f.detail}`)
                        : ["- No rule-based flags triggered. That is not proof of safety."]),
    ...(provenanceLines.length
      ? [``, `## Unknown fields — source and fetch time`, ``,
         ...provenanceLines.map(l => `- ${l}`)]
      : []),
    ``, `## ${inv.verdict.state === "withheld" ? "What would unblock a verdict" : "Verify before acting"}`, ``,
    ...[...inv.verdict.nextChecks, ...a.verify].map(v => `- ${v}`),
    ``, `## Disclaimer`, ``,
    `This memo was generated automatically from CoinGecko on-chain data and fixed risk rules. ` +
    `It is research material, not financial advice, not an investment recommendation, and not a ` +
    `guarantee of safety or returns. Long-tail tokens can lose all value; verify independently.`
  ].join("\n");

  const withheld = inv.verdict.state === "withheld";
  const html = `
    <div class="attention ${withheld ? "attention-withheld" : ""}">
      <div><div class="level ${withheld ? "level-withheld" : "level-" + a.attention.toLowerCase()}">${esc(inv.verdict.headline)}</div>
      <div class="hint">${withheld
        ? `${a.unknowns.length} of ${a.coreTotal} core fields unknown (${esc(a.unknowns.join(", "))}). ` +
          `Flag load so far: ${a.attention} attention — shown for triage only, not issued as a verdict.`
        : `Triage rating from ${a.flags.length} rule flags, ${a.coreKnown}/${a.coreTotal} core fields known — not a safety score.`}</div></div>
    </div>
    <h3 class="section">${esc(t.name)} (${esc(t.symbol)}) · <code>${esc(shortAddr(t.address))}</code></h3>
    <p class="source-line">${esc(src)}</p>
    <p>${esc(summary)}</p>
    <h3 class="section">Agent investigation log</h3>
    <ol class="agent-log">${inv.log.map(e =>
      `<li><b>${esc(e.action)}</b> — ${esc(e.reason)}.</li>`).join("")}</ol>
    <h3 class="section">Key metrics</h3>
    <p class="attribution">${esc(ATTRIBUTION_TEXT.replace("GeckoTerminal", ""))}<a href="${ATTRIBUTION_URL}" target="_blank" rel="noopener noreferrer">GeckoTerminal</a></p>
    <table>${rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</table>
    <h3 class="section">Risk flags</h3>
    ${a.flags.length ? a.flags.map(f =>
      `<div class="flag ${f.level}"><b>${f.level} · ${esc(f.title)}</b><div>${esc(f.detail)}</div></div>`).join("")
      : `<p>No rule-based flags triggered. That is not proof of safety.</p>`}
    ${provenanceLines.length ? `<h3 class="section">Unknown fields — source and fetch time</h3>
    <ul>${provenanceLines.map(l => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}
    <h3 class="section">${withheld ? "What would unblock a verdict" : "Verify before acting"}</h3>
    <ul>${[...inv.verdict.nextChecks, ...a.verify].map(v => `<li>${esc(v)}</li>`).join("")}</ul>
    <p class="disclaimer">Generated automatically from CoinGecko on-chain data and fixed risk rules.
    Research material only — not financial advice, not an investment recommendation, and not a
    guarantee of safety or returns. Long-tail tokens can lose all value; verify independently.</p>`;

  // 4. Structured JSON report: same memo, machine-readable for other agents.
  const json = {
    schema: "long-tail-lens/memo@1",
    generatedAt,
    source: { kind: (source && source.kind) || "sample",
              provider: "CoinGecko Onchain API (Solana)",
              fetchedAt: (source && source.fetchedAt) || generatedAt,
              fictional: !source || source.kind === "sample",
              attribution: { text: ATTRIBUTION_TEXT, url: ATTRIBUTION_URL } },
    token: { name: t.name, symbol: t.symbol, network: "solana", mint: t.address },
    verdict: { state: inv.verdict.state, headline: inv.verdict.headline,
               attention: a.attention, reasons: inv.verdict.reasons,
               nextChecks: inv.verdict.nextChecks },
    coreFields: { known: a.coreKnown, total: a.coreTotal, unknowns: a.unknowns,
                  unknownProvenance: provenance },
    followUp: t.followUp || { status: "not-run",
      note: "No follow-up call was made (sample/snapshot data, or concentration did not trigger one)." },
    metrics: {
      priceUsd: t.priceUsd, marketCapUsd: t.marketCapUsd, fdvUsd: t.fdvUsd,
      liquidityUsd: t.liquidityUsd, volume24hUsd: t.volume24hUsd,
      liquidityRatioPct: a.liqRatio, volumeChurn: a.churn,
      priceChangePct: t.priceChange || {}, txns24h: t.txns24h,
      topPool: t.topPool, gtScore: t.gtScore, gtVerified: t.gtVerified,
      holders: t.holders, top10Pct: t.top10Pct,
      mintAuthority: t.mintAuthority, freezeAuthority: t.freezeAuthority,
      isHoneypot: t.isHoneypot, devHoldingPct: t.devHoldingPct
    },
    flags: a.flags,
    verifyBeforeActing: a.verify,
    agentTrace: inv.trace,
    agentLog: inv.log,
    disclaimer: "Automated research triage from CoinGecko on-chain data and fixed risk rules. " +
                "Not financial advice, not an investment recommendation, not a guarantee of safety or returns."
  };
  return { html, md, json, attention: a.attention, verdict: inv.verdict,
           log: inv.log, trace: inv.trace, analysis: a };
}

function showMemo(t, source) {
  const { html, md, json, trace } = buildMemo(t, source);
  currentMemoMarkdown = md; currentMemoJson = JSON.stringify(json, null, 2);
  currentSymbol = (t.symbol || "token").toLowerCase();
  const traceEl = $("#agentTrace");
  if (traceEl) traceEl.innerHTML =
    `<span class="trace-title">Agent Trace</span>` +
    trace.map((s, i) => (i ? `<span class="trace-arrow">→</span>` : "") +
      `<span class="trace-step trace-${s.state}">${esc(s.label)}</span>`).join("");
  const errEl = $("#errorPanel"); if (errEl) errEl.hidden = true;
  $("#memoBody").innerHTML = html;
  $("#memoSource").textContent = sourceLine(source, new Date().toISOString());
  $("#memoPanel").hidden = false;
  $("#memoPanel").scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ---------- Live CoinGecko fetch ---------- */
async function cgGet(path, key) {
  const where = path.split("?")[0];
  let res;
  try {
    res = await fetch(API_BASE + path, {
      headers: { "x-cg-pro-api-key": key, "accept": "application/json" },
      signal: AbortSignal.timeout(15000)
    });
  } catch (err) {
    if (err.name === "TimeoutError" || err.name === "AbortError")
      throw new Error(`Live lookup timed out after 15s (${where}). The API may be slow — retry, or explore the snapshot/sample mode below.`);
    throw new Error(`Live lookup could not reach CoinGecko (${where}) — network error or the browser blocked the request (CORS). ` +
                    `CoinGecko's CORS preflight allows browser calls with the x-cg-pro-api-key header, so check your connection and retry, or use snapshot/sample mode.`);
  }
  if (res.status === 401 || res.status === 403)
    throw new Error(`CoinGecko rejected the API key (${res.status} on ${where}). Check the key is a valid Analyst-plan key, or use snapshot/sample mode.`);
  if (res.status === 429)
    throw new Error(`CoinGecko rate limit hit (429 on ${where}). Wait a minute and retry, or use snapshot/sample mode.`);
  if (!res.ok) throw new Error(`CoinGecko API error ${res.status} on ${where}. Retry shortly, or use snapshot/sample mode.`);
  return res.json();
}
const isMint = (s) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s);

async function resolveMint(query, key) {
  if (isMint(query)) return query;
  const data = await cgGet(`/onchain/search/pools?query=${encodeURIComponent(query)}&network=${NETWORK}&include=base_token,quote_token,dex`, key);
  const pools = data.data || [];
  if (!pools.length) throw new Error(`No Solana pools found for “${query}”. Try the exact mint address.`);
  // Prefer the pool whose base token matches the query, else the first (most relevant) pool.
  const included = Object.fromEntries((data.included || []).map(x => [x.id, x]));
  for (const pool of pools) {
    const baseId = pool.relationships?.base_token?.data?.id;
    const base = included[baseId];
    if (base && (base.attributes.symbol?.toLowerCase() === query.toLowerCase() ||
                 base.attributes.name?.toLowerCase() === query.toLowerCase()))
      return base.attributes.address;
  }
  const firstBase = included[pools[0].relationships?.base_token?.data?.id];
  if (!firstBase) throw new Error("Search returned pools but no base token could be resolved. Try the mint address.");
  return firstBase.attributes.address;
}

/* Conditional follow-up: only when holder concentration triggers it, run one
   extra read-only lookup — top traders with address labels — so the memo can
   say what the follow-up actually found instead of just naming a "deep check".
   Failure is recorded, never hidden, and never blocks the memo. */
async function fetchTopTradersFollowUp(mint, key) {
  const endpoint = `GET /onchain/networks/${NETWORK}/tokens/{address}/top_traders`;
  const fetchedAt = new Date().toISOString();
  try {
    const res = await cgGet(
      `/onchain/networks/${NETWORK}/tokens/${mint}/top_traders` +
      `?traders=10&sort=token_balance_desc&include_address_label=true`, key);
    const traders = res.data?.attributes?.traders || [];
    const labeled = traders.filter(x => x.label || x.name || x.type);
    const types = [...new Set(labeled.map(x => x.type || x.label || x.name))];
    const summary = traders.length
      ? `${traders.length} top traders returned (sorted by token balance, beta data); ` +
        (labeled.length
          ? `${labeled.length} carry address labels (${types.join(", ")}), the rest are unlabelled — ` +
            `identity is confirmed only where a label exists.`
          : `none carry address labels, so wallet identity remains unconfirmed.`)
      : "the endpoint returned no top traders, so wallet identity remains unconfirmed.";
    return { status: "run", endpoint, fetchedAt, summary,
             traders: traders.map(x => ({
               address: x.address, label: x.label || x.name || null, type: x.type || null,
               totalBuyUsd: num(x.total_buy_usd), totalSellUsd: num(x.total_sell_usd),
               explorerUrl: x.explorer_url || null })) };
  } catch (err) {
    return { status: "failed", endpoint, fetchedAt, error: err.message, traders: [] };
  }
}

async function fetchLiveToken(query, key) {
  setStep("resolve");
  const mint = await resolveMint(query, key);
  setStep("fetch");
  const [tokenRes, infoRes] = await Promise.all([
    cgGet(`/onchain/networks/${NETWORK}/tokens/${mint}?include=top_pools`, key),
    cgGet(`/onchain/networks/${NETWORK}/tokens/${mint}/info`, key).catch(() => null)
  ]);
  setStep("check");
  const t = normalizeToken(tokenRes, infoRes, mint);
  // Branch decision made on real data: concentration above the threshold
  // triggers the follow-up call; anything else makes no extra call.
  if (t.top10Pct !== null && t.top10Pct > 35) {
    setStep("branch");
    t.followUp = await fetchTopTradersFollowUp(mint, key);
  }
  return t;
}

/* Pure normalisation of CoinGecko on-chain responses into the memo model.
   Missing fields stay null/"unknown" — downstream, unknown never reads as safe. */
function normalizeToken(tokenRes, infoRes, mint) {
  const a = tokenRes.data?.attributes || {};
  const pool = (tokenRes.included || []).find(x => x.type === "pool")?.attributes || null;
  const info = infoRes?.data?.attributes || {};
  const t = {
    name: a.name || info.name || "Unknown token",
    symbol: a.symbol || info.symbol || "?",
    address: a.address || mint,
    priceUsd: num(a.price_usd),
    marketCapUsd: num(a.market_cap_usd),
    fdvUsd: num(a.fdv_usd),
    liquidityUsd: num(a.total_reserve_in_usd),
    volume24hUsd: num(a.volume_usd?.h24),
    priceChange: pool ? {
      h1: num(pool.price_change_percentage?.h1),
      h6: num(pool.price_change_percentage?.h6),
      h24: num(pool.price_change_percentage?.h24)
    } : {},
    txns24h: pool?.transactions?.h24 ? {
      buys: pool.transactions.h24.buys ?? 0, sells: pool.transactions.h24.sells ?? 0,
      buyers: pool.transactions.h24.buyers ?? 0, sellers: pool.transactions.h24.sellers ?? 0
    } : null,
    topPool: pool ? {
      name: pool.name || "top pool", address: pool.address,
      reserveUsd: num(pool.reserve_in_usd), createdAt: pool.pool_created_at || null,
      lockedLiquidityPct: num(pool.locked_liquidity_percentage)
    } : null,
    gtScore: num(info.gt_score), gtVerified: info.gt_verified ?? null,
    holders: num(info.holders?.count),
    top10Pct: num(info.holders?.distribution_percentage?.top_10),
    mintAuthority: info.mint_authority ?? null,
    freezeAuthority: info.freeze_authority ?? null,
    isHoneypot: info.is_honeypot ?? null,
    devHoldingPct: num(info.developer_holding_percentage),
    websites: info.websites || [], twitter: info.twitter_handle || null,
    description: info.description || ""
  };
  return t;
}

/* ---------- UI wiring (browser only) ---------- */
if (typeof document !== "undefined") {
async function runFixture(fixture, source, modeLabel) {
  setStatus(""); $("#modePill").textContent = modeLabel;
  const errEl = $("#errorPanel"); if (errEl) errEl.hidden = true;
  setStep("resolve"); await sleep(250);
  setStep("fetch"); await sleep(350);
  setStep("check"); await sleep(250);
  setStep("branch"); await sleep(350);
  setStep("flag"); await sleep(250);
  setStep("draft");
  showMemo(structuredClone(fixture.data), source);
  setStep("none");
}
const runSample = (s) => runFixture(s, { kind: "sample" }, "Sample mode");
const runSnapshot = () => runFixture(SNAPSHOT,
  { kind: "snapshot", fetchedAt: SNAPSHOT.fetchedAt }, "Verified snapshot");

const samplesEl = $("#samples");
SAMPLES.forEach((s) => {
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "sample";
  btn.innerHTML = `<b>${esc(s.label)}</b><span>${esc(s.blurb)}</span><br><span class="tag">${esc(s.tag)}</span>`;
  btn.addEventListener("click", () => runSample(s));
  samplesEl.appendChild(btn);
});
const snapshotEl = $("#snapshot");
if (snapshotEl) {
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "sample snapshot-card";
  btn.innerHTML = `<b>✓ ${esc(SNAPSHOT.label)}</b><span>${esc(SNAPSHOT.blurb)}</span><br>` +
                  `<span class="tag tag-live">${esc(SNAPSHOT.tag)}</span>`;
  btn.addEventListener("click", runSnapshot);
  snapshotEl.appendChild(btn);
}

const keyInput = $("#apiKey");
keyInput.value = sessionStorage.getItem("cg_api_key") || "";
keyInput.addEventListener("input", () => {
  const v = keyInput.value.trim();
  if (v) sessionStorage.setItem("cg_api_key", v); else sessionStorage.removeItem("cg_api_key");
  $("#modePill").textContent = v ? "Live mode (key set)" : "Sample mode";
});
if (keyInput.value) $("#modePill").textContent = "Live mode (key set)";
$("#clearKey").addEventListener("click", () => {
  keyInput.value = ""; sessionStorage.removeItem("cg_api_key");
  $("#modePill").textContent = "Sample mode"; setStatus("API key cleared from this tab.");
});

$("#lookupForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const query = $("#query").value.trim();
  const key = keyInput.value.trim();
  if (!query) { setStatus("Enter a mint address or a name/symbol — or pick a sample above."); return; }
  if (!key) {
    setStatus("Live lookup needs a CoinGecko Analyst API key (open the key section below). " +
              "No key handy? The sample tokens run the full pipeline on fixture data.");
    document.querySelector(".keybox").open = true;
    return;
  }
  const btn = $("#runBtn"); btn.disabled = true; setStatus("");
  $("#modePill").textContent = "Live mode";
  try {
    const fetchedAt = new Date().toISOString();
    const t = await fetchLiveToken(query, key);
    setStep("branch"); await sleep(300);
    setStep("flag"); await sleep(200);
    setStep("draft");
    showMemo(t, { kind: "live", fetchedAt });
    setStep("none");
  } catch (err) {
    // Never a blank screen: explain the cause and offer key-less fallbacks.
    setStatus("");
    const errEl = $("#errorPanel");
    if (errEl) {
      $("#errorMessage").textContent = err.message;
      errEl.hidden = false;
      errEl.scrollIntoView({ behavior: "smooth", block: "center" });
    } else setStatus(err.message);
    $("#modePill").textContent = "Live lookup failed";
    setStep("resolve");
  } finally { btn.disabled = false; }
});

$("#copyBtn").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(currentMemoMarkdown); setStatus("Memo copied as Markdown."); }
  catch { setStatus("Clipboard blocked by the browser — use Download .md instead."); }
});
const errSnapshotBtn = $("#errorSnapshotBtn");
if (errSnapshotBtn) errSnapshotBtn.addEventListener("click", runSnapshot);
const errSampleBtn = $("#errorSampleBtn");
if (errSampleBtn) errSampleBtn.addEventListener("click", () => runSample(SAMPLES[1]));

const copyJsonBtn = $("#copyJsonBtn");
if (copyJsonBtn) copyJsonBtn.addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(currentMemoJson); setStatus("Memo copied as JSON (schema long-tail-lens/memo@1)."); }
  catch { setStatus("Clipboard blocked by the browser — copy the Markdown instead."); }
});

$("#downloadBtn").addEventListener("click", () => {
  const blob = new Blob([currentMemoMarkdown], { type: "text/markdown" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `due-diligence-${currentSymbol}.md`;
  a.click(); URL.revokeObjectURL(a.href);
});
// Deep links for screenshots/demo: ?sample=sample-healthy|sample-thin|sample-mixed
// or ?snapshot=mooncat. Only fixture ids are read — never a key from the URL.
const params = new URLSearchParams(location.search);
if (params.get("snapshot")) runSnapshot();
else {
  const wanted = SAMPLES.find((x) => x.id === params.get("sample"));
  if (wanted) runSample(wanted);
}
} /* end browser-only UI wiring */

if (typeof module !== "undefined" && module.exports) {
  module.exports = { SAMPLES, SNAPSHOT, analyze, investigate, buildMemo, normalizeToken, sourceLine,
                     unknownProvenance, ATTRIBUTION_TEXT, ATTRIBUTION_URL,
                     WITHHOLD_UNKNOWN_THRESHOLD };
}
