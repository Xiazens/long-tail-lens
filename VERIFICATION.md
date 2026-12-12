# Verification — live data + logic tests

Data: CoinGecko Onchain API (Solana). On-chain data powered by [GeckoTerminal](https://www.geckoterminal.com). No API key appears in this file or anywhere
in the repo; live calls were made through a local connector helper that reads the
key from secure storage.

## 1. Live verification (1 token, end to end)

- **Token:** MOONCAT (MOONCAT) — a genuine long-tail token found via
  `search-pools mooncat`; top pool created 2026-12-11, FDV ≈ $64K.
  Mint: `kBikgzT3saNmJ7fm4zFNEd194z2GDEezZdDZTMHnSbt`
- **Fetched:** 2026-12-12T07:09:00Z (UTC) via
  `GET /onchain/networks/solana/tokens/{address}?include=top_pools` and
  `GET /onchain/networks/solana/tokens/{address}/info`
- **Method:** the fetched fields were normalised into the app's token model and run
  through the app's own `buildMemo()` — the same code path as the browser UI.
  Full generated memo: [`examples/live-memo-snapshot.md`](examples/live-memo-snapshot.md)
  (point-in-time snapshot; values will have moved since).
- **Result:** **Verdict withheld — insufficient data to conclude.**
  Numbers exist (price, FDV, liquidity, volume, holders), 6 high + 2 medium flags
  fired, but 3 of 10 core fields are unknown, so no verdict was issued.

### Key flags: fields used and thresholds

| Flag / decision | API fields used | Value at fetch | Rule |
|---|---|---|---|
| Holder concentration (observed) — HIGH | `holders.count`, `holders.distribution_percentage.top_10` (token info) | 16 holders, top 10 = 96.8793% | top-10 > 50% → high; > 35% triggers the follow-up branch (live mode: an actual `top_traders` lookup; this snapshot predates that call, so it is labelled “not run”). Wallet identity reported separately as **unconfirmed** (CEX/treasury/LP/team unknown) |
| Extreme volume churn — HIGH | `volume_usd.h24` ÷ `total_reserve_in_usd` (token) | $79,808.89 ÷ $9,144.30 = 8.73× | churn > 3× → high; > 1.5× → medium |
| Very thin liquidity — HIGH | `total_reserve_in_usd` (token) | $9,144.30 | < $10K → high; < $50K → medium; < $250K → info |
| **Verdict withheld** (branch decision) | `market_cap_usd` = `null`, `is_honeypot` = `"unknown"`, top-pool `locked_liquidity_percentage` absent | 3 unknown of 10 core fields | ≥ 3 unknown core fields (or unreadable liquidity) → withhold verdict, list what would unblock it |

Agent log produced for this token: fetch → holder concentration triggered a
follow-up (96.9%; snapshot mode, so labelled “follow-up required · not run” —
in live mode the agent now actually calls
`GET /onchain/networks/solana/tokens/{address}/top_traders` with address labels
and records the result or failure) → escalated token-control verification
(honeypot unknown) → flagged locked-liquidity unverifiable → **withheld the
verdict**, each with its reason.

Unknown-field provenance for the withheld verdict (fetched 2026-12-12T07:09:00.946Z):

| Unknown field | Source endpoint | What the response contained |
|---|---|---|
| verified market cap | `GET /onchain/networks/solana/tokens/{address}?include=top_pools` | `market_cap_usd = null` (unverified) |
| honeypot check | `GET /onchain/networks/solana/tokens/{address}/info` | `is_honeypot = "unknown"` |
| locked-liquidity % | `GET /onchain/networks/solana/tokens/{address}?include=top_pools` | top-pool `locked_liquidity_percentage` absent |

Churn ratio, computed once from the exact source values and used identically in
the app snapshot, this file, the example memo and exports:
$79,808.89 ÷ $9,144.30 = 8.728 → **8.73×**.

Notes / caveats observed in live data:

- `mint_authority` and `freeze_authority` were both `"no"` — reported, so that
  branch closed cleanly; only the honeypot check was `"unknown"`.
- Top-pool `reserve_in_usd` ($18,836.08) was larger than token-level
  `total_reserve_in_usd` ($9,144.30). The agent uses the token-level figure for
  liquidity flags and shows the pool figure separately rather than blending them.
- `gt_verified` was `false`, so name/links metadata is treated as unvetted.

## 2. Logic tests — "unknown" never becomes "safe"

`node --test tests/logic.test.js` — 14 tests, all passing (no network, no key). The original 7:

1. All core fields missing → verdict **withheld**, never "Low attention / safe".
2. Healthy token with mint/freeze/honeypot flipped to `"unknown"` → withheld
   (3 unknowns), unknowns listed as open risks, control-verification branch fires.
3. Exactly one unknown (Sample C) → verdict issued, caveat stated explicitly.
4. Complete healthy data (Sample A) → verdict issued (Low), agent log records
   that no further lookups were triggered.
5. Top-10 concentration at 72.5% → flag separates *observed concentration* from
   *unconfirmed wallet identity*; follow-up branch (labelled “not run” on fixture data) + next check emitted.
6. Thin-data sample (Sample B, fictional) → withheld despite many numbers
   existing; memo carries the FICTIONAL source line and the agent log.
7. Live source line names "CoinGecko Onchain API (Solana)" with the fetch time.

Sample outcomes after the branching change:

| Sample | Verdict | Unknown core fields |
|---|---|---|
| A · Harbor (fictional) | Issued — Low attention | none |
| B · Moonkit (fictional) | **Withheld** | market cap, mint, freeze, honeypot, locked-liquidity % |
| C · Quarry (fictional) | Issued — Moderate, with caveats | honeypot check |

Additional tests added after review: GeckoTerminal attribution present in memo
HTML/Markdown/JSON; MOONCAT churn ratio locked to 8.73× from exact source
values; unknown fields carry endpoint + fetch-time provenance; follow-up
trace/log wording matches run / failed / not-run states.
