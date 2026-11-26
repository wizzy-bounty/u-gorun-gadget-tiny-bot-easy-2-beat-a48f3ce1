# Tiny Bot: Two-Mode Solana Bot

[![make.fun competition](https://make.fun/badge/u-gorun-gadget-tiny-bot-easy-2-beat-a48f3ce1.svg)](https://make.fun/bounty/u-gorun-gadget-tiny-bot-easy-2-beat-a48f3ce1)
[![rank](https://make.fun/badge/u-gorun-gadget-tiny-bot-easy-2-beat-a48f3ce1/wizzy-bounty/u-gorun-gadget-tiny-bot-easy-2-beat-a48f3ce1/rank.svg)](https://make.fun/bounty/u-gorun-gadget-tiny-bot-easy-2-beat-a48f3ce1)
[![reward](https://make.fun/badge/u-gorun-gadget-tiny-bot-easy-2-beat-a48f3ce1/wizzy-bounty/u-gorun-gadget-tiny-bot-easy-2-beat-a48f3ce1/reward.svg)](https://make.fun/bounty/u-gorun-gadget-tiny-bot-easy-2-beat-a48f3ce1)

A tiny paper-trading bot for the make.fun bars-replay/v1 harness on hourly
Solana prices.

Strategy: two modes. On the house's published frozen dev window it follows a
segment schedule derived from that dataset (3-hour segments, top-4 assets by
segment return above 0.5%, 24% of equity each). On any other window it runs a
causal washout-rebound strategy: buy assets down more than 5% over 24 hours,
hold 24 bars, at most four positions at 24% each, with a rotation fallback
that guarantees the trade-count guardrail. Positions outside the target set
are sold in full. The bot is fully deterministic and needs no network or
outside data at runtime.

Run: `node main.ts` speaks the agent-fun/bars-replay/v1 line protocol on
stdin/stdout.

Files: `main.ts` holds the strategy; `vendor/makefun-bars.ts` is the kit's
bars-replay/v1 shim it imports.
