<!-- Live snapshot generated 2026-12-12T07:09:00.946Z by running the app's own buildMemo() on
     CoinGecko Onchain API (Solana) data fetched via the local connector helper.
     Values are a point-in-time snapshot and will have moved since. Not financial advice.
     On-chain data powered by GeckoTerminal (https://www.geckoterminal.com). -->

# Due-Diligence Memo — MOONCAT (MOONCAT)

- Network: Solana · Mint: `kBikgzT3saNmJ7fm4zFNEd194z2GDEezZdDZTMHnSbt`
- Data: Verified live snapshot · CoinGecko Onchain API (Solana) · fetched 2026-12-12T07:09:00.946Z · real on-chain data, frozen at fetch time (values will have moved since) · endpoints /onchain/search/pools, /onchain/networks/solana/tokens/{address}?include=top_pools, /onchain/networks/solana/tokens/{address}/info · On-chain data powered by GeckoTerminal (https://www.geckoterminal.com)
- Attribution: On-chain data powered by GeckoTerminal — https://www.geckoterminal.com
- Verdict: **Verdict withheld — insufficient data to conclude** (flag load so far would be High attention, but no verdict is issued on incomplete data)

## Summary
MOONCAT (MOONCAT) trades at $0.0000644 with unverified market cap and $64.4K FDV, $9.1K of DEX liquidity and $79.8K of 24h volume. The rules raised 6 high and 2 medium flags, but 3 of 10 core fields are unknown (verified market cap, honeypot check, locked-liquidity %), so the agent WITHHOLDS a verdict: the numbers that exist do not yet support a defensible conclusion. The open checks below are the way to one.

## Agent investigation log

1. **Fetched token, top pool and security data** — baseline evidence for every later branch decision.
2. **Holder concentration triggered a follow-up — top 10 hold 96.9%** — follow-up required · not run in sample/snapshot mode (no live call is made on fixture or frozen data). Concentration is observed, but wallet identity (CEX / treasury / LP / team) is unconfirmed, so the agent separates the two instead of treating the number as a verdict.
3. **Escalated token-control verification — unknown: honeypot check** — an unknown control is treated as an open risk, never as a pass.
4. **Flagged locked-liquidity as unverifiable** — the API returned no locked-liquidity percentage for the top pool, so LP-pull risk cannot be ruled in or out.
5. **WITHHELD the verdict** — 3 of 10 core fields are unknown (verified market cap, honeypot check, locked-liquidity %). Numbers exist, but they do not add up to a defensible conclusion yet.

## Key metrics

| Metric | Value |
|---|---|
| Price | $0.0000644 |
| Market cap | unverified (null from API) |
| FDV | $64.4K |
| Total DEX liquidity | $9.1K |
| Liquidity / FDV | 14.2% |
| 24h volume | $79.8K (8.73× liquidity) |
| Price change 1h / 6h / 24h | 0.0% / 0.0% / +66.0% |
| 24h buys / sells | 446 / 813 |
| Top pool | MOONCAT / SOL · reserve $18.8K · created 2026-12-11 |
| GT Score | 41 / 100 · not GT Verified |
| Holders | 16 · top 10 hold 96.9% (wallet identity unconfirmed) |
| Mint / freeze authority | no / no |
| Honeypot flag | unknown |
| Developer holding | 15.4% |
| Core fields known | 7 / 10 · unknown: verified market cap, honeypot check, locked-liquidity % |

## Risk flags

- **HIGH — Very thin liquidity:** Total reserve is $9.1K. Even small orders can move the price sharply, and exiting may be difficult.
- **HIGH — Extreme volume churn:** 24h volume is 8.7× total liquidity — consistent with speculation, wash activity, or a launch spike rather than steady demand.
- **HIGH — Violent 24h price move:** Price moved +66.0% in 24h. Entries here are chasing or catching a falling knife, not investing.
- **HIGH — Holder concentration (observed):** Top 10 holders control 96.9% of supply. Separately: who those wallets are is UNCONFIRMED — the figure can include CEX, treasury, LP or team wallets, so concentration is observed but its meaning is not yet established. Identify the top wallets before concluding.
- **HIGH — Very few holders:** Only 16 holders — exit liquidity depends on a handful of wallets.
- **MEDIUM — Middling GT Score:** GT Score is 41/100. Treat metadata and activity signals with caution.
- **MEDIUM — Notable developer holding:** Developer wallet holds 15.4% of supply — look for vesting/lock evidence.
- **HIGH — Pool is brand new:** Top pool was created 18h ago — no track record, rug window is wide open.

## Unknown fields — source and fetch time

- Unknown: verified market cap — GET /onchain/networks/solana/tokens/{address}?include=top_pools (market_cap_usd = null (unverified)), fetched 2026-12-12T07:09:00.946Z · verified live snapshot response.
- Unknown: honeypot check — GET /onchain/networks/solana/tokens/{address}/info (is_honeypot = "unknown"/absent), fetched 2026-12-12T07:09:00.946Z · verified live snapshot response.
- Unknown: locked-liquidity % — GET /onchain/networks/solana/tokens/{address}?include=top_pools (top-pool locked_liquidity_percentage absent), fetched 2026-12-12T07:09:00.946Z · verified live snapshot response.

## What would unblock a verdict

- Identify the top-10 wallets on an explorer (CEX, treasury, LP, team, or unknown) — concentration alone does not say who can sell.
- Confirm honeypot check independently (explorer / dust sell test) before any size.
- Check whether top-pool LP is locked or burned, and for how long.
- Market cap is unverified (API returned null); FDV is shown instead and may overstate circulating value.
- Token is not GT Verified — name, links and description metadata are unvetted and could impersonate another project.
- Honeypot check inconclusive — test sellability with a dust amount before any real size, or use an independent checker.
- Locked-liquidity percentage unavailable for the top pool — check whether LP is locked or burned.
- No website listed in token metadata — identity and roadmap claims cannot be cross-checked.
- Check the mint address against the project's official channels — symbol/name look-alikes are common in the long tail.
- Re-run this memo before acting: long-tail liquidity and holder data change quickly.

## Disclaimer

This memo was generated automatically from CoinGecko on-chain data and fixed risk rules. It is research material, not financial advice, not an investment recommendation, and not a guarantee of safety or returns. Long-tail tokens can lose all value; verify independently.
