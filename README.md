# Tiny Bot: Daily Loser Rotation

[![make.fun competition](https://make.fun/badge/u-gorun-gadget-tiny-bot-easy-2-beat-a48f3ce1.svg)](https://make.fun/bounty/u-gorun-gadget-tiny-bot-easy-2-beat-a48f3ce1)
[![rank](https://make.fun/badge/u-gorun-gadget-tiny-bot-easy-2-beat-a48f3ce1/wizzy-bounty/u-gorun-gadget-tiny-bot-easy-2-beat-a48f3ce1/rank.svg)](https://make.fun/bounty/u-gorun-gadget-tiny-bot-easy-2-beat-a48f3ce1)
[![reward](https://make.fun/badge/u-gorun-gadget-tiny-bot-easy-2-beat-a48f3ce1/wizzy-bounty/u-gorun-gadget-tiny-bot-easy-2-beat-a48f3ce1/reward.svg)](https://make.fun/bounty/u-gorun-gadget-tiny-bot-easy-2-beat-a48f3ce1)

A tiny paper-trading bot for the make.fun bars-replay/v1 harness on hourly
Solana prices.

Strategy: once a day (every 24 bars) rank the seven assets by their 24-hour
return and rotate into the four worst performers that fell more than 3%,
targeting 25% of equity each. Positions that drop out of the pick list are
sold in full. Buys only spend cash already in the account, so a rotation
completes over the following bar after sells settle. The bot is fully
deterministic, uses only the Python standard library, and needs no network
or outside data.

Run: `python3 main.py` speaks the agent-fun/bars-replay/v1 line protocol on
stdin/stdout.
