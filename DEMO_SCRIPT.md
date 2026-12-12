# Demo video script (3 minutes)

Format: screen recording with voiceover, live demo at
https://xiazens.github.io/long-tail-lens/ (125% zoom, dark UI).

**Key safety — non-negotiable:** the API key must never appear on screen.
Pre-fill it before recording (field is masked, `type="password"`), or paste from
clipboard off-camera. No notifications, no personal tabs/bookmarks in frame.
If the live call fails on camera, do not panic-edit: the error panel explaining
the cause and offering the verified snapshot is itself a feature — use it.

**Story arc (conclusion first):** open on the verdict the agent refused to
give, then earn it — problem, live run, branching, the HOLD in detail,
architecture. Most tools always give you a score. This one shows its work,
and when the numbers exist but the evidence doesn't, it refuses to conclude.

## 0:00–0:13 — Hook: the conclusion first
- Open on the MOONCAT verified live snapshot with the **“HOLD — Verdict
  Withheld”** banner filling the frame. No title card, no preamble.
- VO: “This agent refused to score a token, because three core fields were
  unknown. Long Tail Lens is a read-only due-diligence agent for long-tail
  Solana tokens, built on CoinGecko on-chain data.”
- Caption: “This agent refused to score a token — because three core fields
  were unknown.”

## 0:13–0:38 — The problem
- Show the hero + a generic pool list (no real-token shilling).
- VO: “Thousands of Solana tokens trade only in DEX pools. Screeners will happily
  score any of them. But a score built on missing data is worse than no score —
  it looks like knowledge. Long Tail Lens is a read-only due-diligence agent
  that shows its evidence, and knows when it doesn't have enough.”

## 0:38–1:20 — Live run + the agent branches
- Key already set (masked, never shown). Enter a pre-tested real long-tail
  Solana mint and run. Narrate the **Agent Trace** lighting up:
  Fetch → Cross-check → Concentration Triggered → Deep Check · Top Traders (live) / Follow-up Required · Not Run (snapshot) → Verdict/HOLD.
- Point at the investigation log: each branch carries its reason. Holder
  concentration *observed* vs. wallet identity *unconfirmed* are two separate
  facts, and the memo keeps them apart.
- Show the attribution line “On-chain data powered by GeckoTerminal” under
  every data slide, plus the source line “Data: CoinGecko Onchain API
  (Solana)” + fetch time,
  and name the three endpoints behind it (`/onchain/search/pools`,
  `/onchain/networks/solana/tokens/{address}?include=top_pools`,
  `/onchain/networks/solana/tokens/{address}/info`).
- VO: “It doesn't run one fixed checklist. What it finds decides what it checks
  next — and every branch explains itself.”

## 1:20–2:05 — The HOLD in detail: numbers exist, verdict withheld
- Return to the **Verified Live Snapshot · MOONCAT** from the hook (real data,
  fetched 2026-12-12T07:09Z — say explicitly this is real, not a fictional
  sample). Now walk the evidence behind the opening HOLD.
- Land on **“HOLD — Verdict Withheld”** in the trace and the memo headline.
  Point at the unknown core fields (verified market cap, honeypot check,
  locked-liquidity %) and the “What would unblock a verdict” list.
- Contrast in one breath with Sample A “Harbor” (fictional): complete data →
  verdict issued, investigation closed, no extra lookups.
- VO: “Plenty of numbers here. But three core fields are unknown, so the agent
  withholds its verdict instead of dressing thin data up as a score. Unknown
  never counts as safe. Withholding isn't caution theatre — it's a
  data-completeness gate.”

## 2:05–2:40 — Architecture in 35 seconds
- Show README top (demo URL, APIs) and click **Copy JSON**, paste briefly:
  structured `long-tail-lens/memo@1` another agent can consume. Mention
  **Copy Markdown** for humans/teams.
- VO: “Static site, no build step. Live mode is bring-your-own-key: your key
  stays in your tab's session and the browser calls CoinGecko directly — CORS
  preflight verified, no server proxy holding a shared key to abuse. No key?
  Fictional samples and the verified live snapshot run the full pipeline.
  Read-only by design: no wallet, no trading, no buy/sell calls.”

## 2:40–2:57 — Close
- Back to hero. VO: “Long Tail Lens: due-diligence memos for the tokens nobody
  lists — and the honesty to say ‘not enough data’ when that's the truth.
  Built on CoinGecko on-chain data for the Long Tail hackathon.”
- End card: project name, https://xiazens.github.io/long-tail-lens/, repo URL.

## Recording checklist
- [ ] **Key never visible** — pre-filled/masked, clipboard paste off-camera,
      notifications off, no personal tabs/bookmarks
- [ ] Live token pre-tested with the real key right before recording;
      snapshot fallback rehearsed if the live call fails
- [ ] Fictional-sample labels visible for Samples A–C; snapshot called out as
      real data with its fetch time
- [ ] Agent Trace + HOLD headline readable at 125% zoom
- [ ] Captions on; voiceover timed to ≤ 3:00
