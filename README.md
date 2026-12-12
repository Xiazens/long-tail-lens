# Long Tail Lens — Token Due-Diligence Memo Agent
> AI agent that produces token due-diligence memos using CoinGecko on-chain data.
- **Live Demo:** https://xiazens.github.io/long-tail-lens/ (no key needed)
- **Demo video (3 min):** https://youtu.be/GAJt4mP9uUw
- **Try it key-less:** Samples A–C (fictional) + **Verified Live Snapshot** (real MOONCAT data, fetched 2026-12-12T07:09Z, verdict withheld)
- **Live mode:** bring your own CoinGecko Analyst key (BYOK, tab session only) — browser calls the API directly, no proxy
- **APIs used:** `GET /onchain/search/pools` · `GET /onchain/networks/solana/tokens/{address}?include=top_pools` · `GET /onchain/networks/solana/tokens/{address}/info`
- **Read-only, NFA:** no trading, no wallet connection, no buy/sell calls — evidence, flags, open questions. Not financial advice.

Built for the **CoinGecko API × Superteam “Long Tail”** hackathon (AI Agents track).
**Not a safety-score screener.** Screeners always output a number. This agent
branches on what it finds, explains each branch in an Agent Trace + investigation
log, and — when the data is too thin to support a conclusion — **withholds its
verdict**, shows exactly which fields are missing, and lists what would unblock one.
Memos export as Markdown or structured JSON (`long-tail-lens/memo@1`) for other agents.

![Long Tail Lens — HOLD, verdict withheld on the MOONCAT verified live snapshot](docs/screenshot-hold.png)

![Long Tail Lens — Agent Trace branching across three CoinGecko on-chain endpoints](docs/screenshot-trace.png)

![Long Tail Lens — static BYOK architecture, no shared key and no server proxy](docs/screenshot-architecture.png)

*Demo stills from the submission video; MOONCAT figures are a verified live
snapshot fetched 2026-12-12T07:09Z.*

## The problem

Most Solana tokens never reach a CoinGecko listing page. They live and die in DEX
pools, where a trader's “research” is usually a chart, a hype thread, and a prayer.
The data needed for a basic sanity check exists — liquidity depth, holder
concentration, mint/freeze authority, GT Score — but it is scattered across pool
pages and explorers, and nobody assembles it under time pressure.

## The solution

Paste a token mint (or search by name/symbol). The agent:

1. **Resolves** the token (mint address, or pool search → base token).
2. **Fetches** CoinGecko on-chain (GeckoTerminal) token + pool + security data.
3. **Cross-checks** derived ratios: liquidity vs. market cap/FDV, 24h volume churn
   vs. liquidity, buy/sell balance, pool age, locked liquidity.
4. **Branches on what it finds** (and logs why):
   - Top-10 holder share > 35% → in live mode the agent actually runs a follow-up
     top-traders lookup (`GET /onchain/networks/solana/tokens/{address}/top_traders`,
     address labels included) and reports what that call returned — labelled wallets
     vs. unlabelled, or the failure reason. On sample/snapshot data no call is made
     and the trace says “Follow-up Required · Not Run”. *Concentration observed* and
     *wallet identity unconfirmed* (CEX / treasury / LP / team?) are reported as two
     separate facts, never merged into one scary number.
   - Mint / freeze / honeypot status unknown → escalated verification; an unknown
     control is an open risk, never a pass.
   - Locked-liquidity % missing → LP-pull risk marked unverifiable.
   - Clean, complete data → investigation ends; the log says no further lookups
     were triggered, and why.
5. **Applies published risk rules** — every flag shows the number and threshold
   behind it (thin liquidity, violent price moves, holder concentration, retained
   mint/freeze authority, honeypot flag, developer holding, low GT Score, …).
6. **Issues — or withholds — a verdict**, then drafts the memo: summary, agent
   investigation log, key metrics, risk flags, next checks, disclaimer.
   Copy as Markdown, copy as structured JSON for other agents, or download `.md`.

### The verdict-withheld rule

Ten core fields gate the verdict: DEX liquidity, verified market cap, 24h volume,
holder count, top-10 share, mint authority, freeze authority, honeypot check,
GT Score, locked-liquidity %. **If 3 or more are unknown — or liquidity itself is
unreadable — the agent withholds its verdict.** Numbers may exist; they just do
not add up to a defensible conclusion yet. The memo then leads with what is
missing and what would unblock a verdict. Unknown never counts as “safe”
(covered by tests, see below).

When a verdict is issued it is a **diligence-attention rating** (Low / Moderate /
High) — a triage signal for how much checking a token needs, explicitly **not** a
safety score and not a recommendation. Every memo carries its source line:
`Data: CoinGecko Onchain API (Solana)` with the fetch time for live runs, or a
clear **FICTIONAL sample fixture** label for the built-in samples.

## How CoinGecko API is used

Base URL (Analyst plan): `https://pro-api.coingecko.com/api/v3`
Auth header: `x-cg-pro-api-key: <key>`

| Step | Endpoint | What it powers |
|---|---|---|
| Resolve name/symbol | `GET /onchain/search/pools?query={q}&network=solana&include=base_token,quote_token,dex` | Find pools by token name, symbol or address; take the base token mint |
| Token + top pool | `GET /onchain/networks/solana/tokens/{address}?include=top_pools` | Price, market cap, FDV, `total_reserve_in_usd` (liquidity across pools), 24h volume; top pool reserve, age, price-change %, buy/sell counts, locked-liquidity % |
| Security / holders | `GET /onchain/networks/solana/tokens/{address}/info` | GT Score + verified badge, holder count & top-10 distribution, mint/freeze authority, honeypot flag, developer holding, websites/socials |
| Follow-up (conditional, live only) | `GET /onchain/networks/solana/tokens/{address}/top_traders?traders=10&sort=token_balance_desc&include_address_label=true` | Only when top-10 holder share > 35%: top traders + address labels, so the memo can say which wallets are identified and which remain unconfirmed. Failure is recorded in the memo, never hidden |

Notes from the official docs (docs.coingecko.com):

- On-chain endpoints use **GeckoTerminal network IDs** (`solana`), not CoinGecko
  asset-platform IDs — see “Querying Onchain Data”.
- Token liquidity = `total_reserve_in_usd`; pool liquidity = `reserve_in_usd`.
- Token Info is the security endpoint (GT scores, holder distribution,
  mint/freeze authority). Holder data is **beta**; metadata is unvetted unless
  `gt_verified` is true. Unverified market cap returns `null`.
- Analyst-and-above plans use the Pro base URL with the `x-cg-pro-api-key` header;
  the free Demo plan uses `api.coingecko.com` with `x-cg-demo-api-key`.
- Top-traders data is **beta** (Analyst plan and above); labels may be absent, in
  which case wallet identity stays explicitly unconfirmed.

**Attribution:** On-chain data powered by [GeckoTerminal](https://www.geckoterminal.com).
The same credit appears next to the metrics in the app and in every exported
Markdown/JSON memo, per CoinGecko's attribution guide.

## How Solana is used

Long Tail Lens is built specifically for the Solana long tail: tokens that trade
only in Solana DEX pools and may never reach a centralized listing.

- Every lookup is scoped to Solana: pool search passes `network=solana`, and
  token data is read from `/onchain/networks/solana/tokens/{mint}` using the
  token's Solana mint address.
- The risk rules are Solana-pool aware: pool age, reserve depth across Solana
  pools, top-10 holder concentration, and Solana token controls (mint
  authority, freeze authority) decide whether the agent runs a follow-up lookup, issues a
  verdict, or withholds it.
- It is read-only with respect to Solana: no wallet connection, no signing, no
  transactions, no trading. Solana is the data surface under investigation,
  never a place the agent acts.

## Run it

No build step, no dependencies — static HTML/CSS/JS. You need Python 3 (or any
static file server) and a browser; Node is only needed for the tests.

```bash
git clone https://github.com/Xiazens/long-tail-lens.git
cd long-tail-lens
python3 -m http.server 8000
# open http://localhost:8000
```

- **Without an API key:** three fictional sample tokens run the full pipeline on
  fixture data, so judges can evaluate the memo logic offline:
  A “Harbor” (verdict issued, Low), B “Moonkit” (**verdict withheld** — numbers
  exist but core fields are unknown), C “Quarry” (verdict issued, Moderate, with
  an explicit caveat). Samples are labelled fictional in the UI and in every memo.
  Plus the **Verified Live Snapshot**: real MOONCAT on-chain data fetched
  2026-12-12T07:09Z (see `examples/live-memo-snapshot.md`), frozen at fetch time
  and clearly distinguished from the fictional samples — a genuine long-tail
  result with the verdict withheld, no key required.
- **With a key:** paste your own CoinGecko Analyst API key in the UI, then enter
  any Solana mint or search term for a live memo. The key is kept in the tab's
  `sessionStorage` only and sent solely to `pro-api.coingecko.com` as the
  `x-cg-pro-api-key` header.
- **Tests:** `node --test tests/logic.test.js` (14 tests, no network, no key) —
  including “unknown never becomes safe” and the branching behaviour.
- **Key handling:** BYOK only — the key field is `type="password"`,
  `autocomplete="off"`, kept in the tab's `sessionStorage`, never placed in the
  URL, and sent only to `pro-api.coingecko.com`. **Never commit a real key** —
  not to this repo, not to an issue, screenshot, or demo video. `.env` is
  git-ignored; [`.env.example`](.env.example) is a placeholder for local tooling
  only, the static demo does not read it.

Live end-to-end verification against a real long-tail token (fields, thresholds,
fetch time, and the generated memo) is recorded in
[`VERIFICATION.md`](VERIFICATION.md).

## Limitations & safety

- **BYOK by design, no proxy:** live mode uses the visitor's own key, entered in
  the browser and sent directly to CoinGecko. We deliberately do **not** run a
  server proxy holding a shared key — a public proxy key would be abused and
  revoked. Your key stays in your tab's `sessionStorage`; treat any key you
  paste into any web page as exposed to that page and rotate it if in doubt.
- **CORS verified:** CoinGecko's CORS preflight was measured live —
  `access-control-allow-origin: *` with `x-cg-pro-api-key` in
  `access-control-allow-headers` — so browser `fetch` live mode works without a
  proxy. If a live call still fails (401/429/timeout/network), the UI explains
  the cause and offers the verified snapshot / sample mode instead of a blank
  screen. The data pipeline was also verified end-to-end against live CoinGecko
  responses — see `VERIFICATION.md`.
- **Data caveats:** holder distribution includes CEX/treasury wallets; GT Score is a
  composite signal, not an audit; pool price-change/txn stats describe the top pool,
  not every venue. Sample fixtures are fictional and labelled as such.
- **Not financial advice.** Memos are automated research triage. Long-tail tokens
  can go to zero; nothing here is a recommendation to buy, sell, or hold.

## Roadmap

- Optional self-hosted proxy template for teams that want shared-key live mode
  behind their own rate limiting (never a public shared key).
- Watchlist mode: re-run memos on a schedule and diff what changed
  (liquidity pulled, holders concentrating, authority changes).
- Analyst-plan extras: top holders / top traders endpoints, pool OHLCV sparklines,
  megafilter-based “new pool” screening feed.
- Memo export to PDF / shareable link; Korean/English memo toggle.

## Files

- `index.html` — page structure and copy
- `styles.css` — styling (no framework)
- `app.js` — sample fixtures, CoinGecko fetch/normalisation, investigation
  branching + agent log, risk-rule engine, verdict gate, memo builder
  (HTML + Markdown), copy/download
- `tests/logic.test.js` — branching / verdict-withheld logic tests
- `VERIFICATION.md` — live verification record (token, fields, thresholds, time)
- `examples/live-memo-snapshot.md` — memo generated from live data (snapshot;
  also embedded in the app as the Verified Live Snapshot)
- `docs/screenshot-hold.png` / `docs/screenshot-trace.png` /
  `docs/screenshot-architecture.png` — demo stills from the submission video
- `.env.example` — key placeholder for local tooling only (demo does not read it)
- `DEMO_SCRIPT.md` — 3-minute demo video outline

## Sources

- Querying Onchain Data — https://docs.coingecko.com/docs/querying-onchain-data
- Token Data by Token Address — https://docs.coingecko.com/reference/token-data-contract-address
- Token Info by Token Address — https://docs.coingecko.com/demo/reference/token-info-contract-address
- Search Pools — https://docs.coingecko.com/reference/search-pools.md
