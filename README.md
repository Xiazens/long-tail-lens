# Long Tail Lens — Token Due-Diligence Memo Agent

> AI agent that produces token due-diligence memos using CoinGecko on-chain data.

Built for the **CoinGecko API × Superteam “Long Tail”** hackathon (AI Agents track).
Read-only research tooling for Solana's long tail: no trading, no wallet connection,
no buy/sell calls — evidence, risk flags, and open questions.

**Not a safety-score screener.** Screeners always output a number. This agent
branches on what it finds, explains each branch in an investigation log, and —
when the data is too thin to support a conclusion — **withholds its verdict**,
shows exactly which fields are missing, and lists what would unblock one.

<!-- TODO: add screenshots before submission (memo with verdict withheld, agent log).
     ![Long Tail Lens — verdict withheld](docs/screenshot-withheld.png) -->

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
   - Top-10 holder share > 35% → deepened holder check. *Concentration observed*
     and *wallet identity unconfirmed* (CEX / treasury / LP / team?) are reported
     as two separate facts, never merged into one scary number.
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
   Copy or download as Markdown.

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

## How CoinGecko data is used

Base URL (Analyst plan): `https://pro-api.coingecko.com/api/v3`
Auth header: `x-cg-pro-api-key: <key>`

| Step | Endpoint | What it powers |
|---|---|---|
| Resolve name/symbol | `GET /onchain/search/pools?query={q}&network=solana&include=base_token,quote_token,dex` | Find pools by token name, symbol or address; take the base token mint |
| Token + top pool | `GET /onchain/networks/solana/tokens/{address}?include=top_pools` | Price, market cap, FDV, `total_reserve_in_usd` (liquidity across pools), 24h volume; top pool reserve, age, price-change %, buy/sell counts, locked-liquidity % |
| Security / holders | `GET /onchain/networks/solana/tokens/{address}/info` | GT Score + verified badge, holder count & top-10 distribution, mint/freeze authority, honeypot flag, developer holding, websites/socials |

Notes from the official docs (docs.coingecko.com):

- On-chain endpoints use **GeckoTerminal network IDs** (`solana`), not CoinGecko
  asset-platform IDs — see “Querying Onchain Data”.
- Token liquidity = `total_reserve_in_usd`; pool liquidity = `reserve_in_usd`.
- Token Info is the security endpoint (GT scores, holder distribution,
  mint/freeze authority). Holder data is **beta**; metadata is unvetted unless
  `gt_verified` is true. Unverified market cap returns `null`.
- Analyst-and-above plans use the Pro base URL with the `x-cg-pro-api-key` header;
  the free Demo plan uses `api.coingecko.com` with `x-cg-demo-api-key`.

## Run it

No build step, no dependencies — static HTML/CSS/JS. You need Python 3 (or any
static file server) and a browser; Node is only needed for the tests.

```bash
cd coingecko-long-tail
python3 -m http.server 8000
# open http://localhost:8000
```

- **Without an API key:** three fictional sample tokens run the full pipeline on
  fixture data, so judges can evaluate the memo logic offline:
  A “Harbor” (verdict issued, Low), B “Moonkit” (**verdict withheld** — numbers
  exist but core fields are unknown), C “Quarry” (verdict issued, Moderate, with
  an explicit caveat). Samples are labelled fictional in the UI and in every memo.
- **With a key:** paste your own CoinGecko Analyst API key in the UI, then enter
  any Solana mint or search term for a live memo. The key is kept in the tab's
  `sessionStorage` only and sent solely to `pro-api.coingecko.com` as the
  `x-cg-pro-api-key` header.
- **Tests:** `node --test tests/logic.test.js` (7 tests, no network, no key) —
  including “unknown never becomes safe” and the branching behaviour.
- **Key handling:** see [`.env.example`](.env.example) for the server-side proxy
  deployment shape. **Never commit a real key** — not to this repo, not to an
  issue, screenshot, or demo video. `.env` is git-ignored.

Live end-to-end verification against a real long-tail token (fields, thresholds,
fetch time, and the generated memo) is recorded in
[`VERIFICATION.md`](VERIFICATION.md).

## Limitations & safety

- **Browser key exposure:** entering an API key in a web page is fine for a local
  demo, not for production. A public deployment should proxy CoinGecko requests
  through a small serverless function and keep the key server-side.
- **CORS / plan gating:** live calls depend on CoinGecko allowing browser-origin
  requests for the key's plan; if blocked, the same code works unchanged behind a
  proxy. (The data pipeline was verified end-to-end against live CoinGecko
  responses — see `VERIFICATION.md` — through a local helper using the same
  endpoints and the app's own memo code.)
- **Data caveats:** holder distribution includes CEX/treasury wallets; GT Score is a
  composite signal, not an audit; pool price-change/txn stats describe the top pool,
  not every venue. Sample fixtures are fictional and labelled as such.
- **Not financial advice.** Memos are automated research triage. Long-tail tokens
  can go to zero; nothing here is a recommendation to buy, sell, or hold.

## Roadmap

- Serverless proxy + hosted live demo with rate limiting and response caching.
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
- `examples/live-memo-snapshot.md` — memo generated from live data (snapshot)
- `.env.example` — key template for a server-side proxy (placeholder only)
- `DEMO_SCRIPT.md` — 3-minute demo video outline

## Sources

- Querying Onchain Data — https://docs.coingecko.com/docs/querying-onchain-data
- Token Data by Token Address — https://docs.coingecko.com/reference/token-data-contract-address
- Token Info by Token Address — https://docs.coingecko.com/demo/reference/token-info-contract-address
- Search Pools — https://docs.coingecko.com/reference/search-pools.md
