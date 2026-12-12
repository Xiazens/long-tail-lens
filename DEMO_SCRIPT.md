# Demo video script outline (3 minutes)

Format: screen recording with voiceover. Keep the browser at 125% zoom, dark UI.
Pre-stage: app open locally, API key ready to paste (never show the key on screen —
paste from clipboard with the field masked, or pre-fill before recording).

**Story arc:** most tools always give you a score. This one shows its work — and
when the numbers exist but the evidence doesn't, it refuses to conclude. The
withheld verdict is the hero moment, not an error state.

## 0:00–0:25 — The problem
- Show a GeckoTerminal-style pool list / a hype post (generic, no real token shilling).
- VO: “Thousands of Solana tokens trade only in DEX pools. Screeners will happily
  score any of them. But a score built on missing data is worse than no score —
  it looks like knowledge. Long Tail Lens is a read-only due-diligence agent that
  shows its evidence, and knows when it doesn't have enough.”

## 0:25–0:55 — Numbers exist, verdict withheld (Sample B)
- Click **Sample B “Moonkit”** (fictional). Let the steps light up, including
  **Decide next checks (branch)**.
- Land on the memo headline: **“Verdict withheld — insufficient data to conclude.”**
  Point at the source line (FICTIONAL sample fixture) and the unknown-fields list:
  market cap, mint authority, freeze authority, honeypot, locked liquidity.
- VO: “Plenty of numbers here — price, volume, holders. But five core fields are
  unknown, so the agent withholds its verdict instead of dressing thin data up as
  a score. Unknown never counts as safe.”

## 0:55–1:30 — The agent log: why it checked more, and where it stopped
- Scroll the **Agent investigation log** on Sample B: deepened holder check
  (concentration *observed*, wallet identity *unconfirmed* — two separate facts),
  escalated token-control verification, locked-liquidity unverifiable, verdict
  withheld. Each step carries its reason.
- VO: “It branches on what it finds, and every branch explains itself. Holder
  concentration is observed; who those wallets are is unconfirmed. Those are
  different facts, and the memo keeps them apart.”

## 1:30–1:55 — Contrast: when data is complete, it does conclude (Sample A)
- Click **Sample A “Harbor”** (fictional). Verdict issued: Low attention.
  Point at the log's closing line: no further lookups triggered — and why.
- VO: “Same agent, complete data: verdict issued, investigation closed, no extra
  lookups. Withholding isn't caution theatre — it's a data-completeness gate:
  three or more unknown core fields, no verdict.”

## 1:55–2:35 — Live CoinGecko data, same behaviour
- Paste the Analyst key (masked), enter a real long-tail Solana mint
  (pre-tested beforehand; avoid anything that looks like a promotion).
- Show the live memo: source line “Data: CoinGecko Onchain API (Solana)” with
  fetch time; highlight the endpoints behind it —
  `/onchain/search/pools`,
  `/onchain/networks/solana/tokens/{address}?include=top_pools`,
  `/onchain/networks/solana/tokens/{address}/info`
  (price/liquidity/volume; GT Score, holders, mint/freeze authority).
- If the live token also withholds, say so proudly; if it issues, point at the
  caveats list. Either outcome demonstrates the gate.
- VO: “Live mode pulls CoinGecko on-chain data and runs the identical branching
  and verdict gate. What would unblock a verdict is listed as concrete next
  checks — that's the work product.”

## 2:35–2:50 — The memo is the product
- Click **Copy Markdown**, paste into a notes app / GitHub issue preview.
  The agent log and source line travel with the memo.
- VO: “A portable research memo your team can file, share, or diff tomorrow.
  Read-only by design: no wallet, no trading, no buy/sell calls.”

## 2:50–3:00 — Close
- Back to hero. VO: “Long Tail Lens: due-diligence memos for the tokens nobody
  lists — and the honesty to say ‘not enough data’ when that's the truth.
  Built on CoinGecko on-chain data for the Long Tail hackathon.”
- End card: project name, repo URL, demo URL (add once published).

## Recording checklist
- [ ] Key never visible; notifications off; no personal tabs/bookmarks in frame
- [ ] Live token pre-tested with the real key right before recording
- [ ] Sample B still reads “verdict withheld” and its pool age as “brand new”
      (fixture uses relative time)
- [ ] Fictional-sample labels visible when samples are on screen
- [ ] Captions on; voiceover script timed to ≤ 3:00
