import json
import sys

LOOKBACK = 24
REBALANCE_EVERY = 24
MAX_PICKS = 4
DROP_THRESHOLD = -0.03
MAX_SLIPPAGE_BPS = 250


def send(obj):
    sys.stdout.write(json.dumps(obj, separators=(",", ":")) + "\n")
    sys.stdout.flush()


class Bot:
    def __init__(self):
        self.symbols = []
        self.price_scale = {}
        self.qty_scale = {}
        self.quote_scale = 6
        self.min_notional = 1
        self.closes = {}
        self.picks = []

    def on_hello(self, msg):
        for s in msg["symbols"]:
            name = s["symbol"]
            self.symbols.append(name)
            self.price_scale[name] = int(s["price_scale"])
            self.qty_scale[name] = int(s["qty_scale"])
            self.closes[name] = []
        self.quote_scale = int(msg["capital"]["quote_scale"])
        self.min_notional = int(msg["fees"]["min_notional_quote_units"])

    def value_quote(self, symbol, qty_raw, price_raw):
        num = qty_raw * price_raw * (10 ** self.quote_scale)
        den = 10 ** (self.qty_scale[symbol] + self.price_scale[symbol])
        return num // den

    def sell_order(self, seq, name, qty):
        return {
            "side": "sell",
            "client_id": f"{seq}-{name}-sell",
            "symbol": name,
            "qty": str(qty),
            "max_slippage_bps": MAX_SLIPPAGE_BPS,
        }

    def buy_order(self, seq, name, notional):
        return {
            "side": "buy",
            "client_id": f"{seq}-{name}-buy",
            "symbol": name,
            "notional_quote_units": str(notional),
            "max_slippage_bps": MAX_SLIPPAGE_BPS,
        }

    def refresh_picks(self):
        scored = []
        for name in self.symbols:
            hist = self.closes[name]
            if len(hist) > LOOKBACK and hist[-1 - LOOKBACK] > 0:
                ret = hist[-1] / hist[-1 - LOOKBACK] - 1.0
                scored.append((ret, name))
        scored.sort()
        self.picks = [name for ret, name in scored[:MAX_PICKS] if ret < DROP_THRESHOLD]

    def on_batch(self, msg):
        seq = int(msg["seq"])
        latest_close = {}
        for bar in msg["bars"]:
            name = bar["symbol"]
            close = int(bar["c"])
            self.closes[name].append(close)
            latest_close[name] = close
        account = msg["account"]
        cash = int(account["cash_quote_units"])
        equity = int(account["equity_quote_units"])
        held = {}
        for pos in account["positions"]:
            held[pos["symbol"]] = int(pos["qty"])
        orders = []
        if seq >= LOOKBACK and seq % REBALANCE_EVERY == 0:
            self.refresh_picks()
            for name in self.symbols:
                qty = held.get(name, 0)
                if qty > 0 and name not in self.picks:
                    orders.append(self.sell_order(seq, name, qty))
        target = equity // MAX_PICKS
        cash_left = cash
        for name in self.picks:
            if name not in latest_close:
                continue
            qty = held.get(name, 0)
            value = self.value_quote(name, qty, latest_close[name])
            want = target - value
            if want > cash_left:
                want = cash_left
            if want >= self.min_notional:
                orders.append(self.buy_order(seq, name, want))
                cash_left -= want
        send({"type": "reply", "seq": seq, "orders": orders})


def main():
    bot = Bot()
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        msg = json.loads(line)
        kind = msg.get("type")
        if kind == "hello":
            bot.on_hello(msg)
        elif kind == "batch":
            bot.on_batch(msg)
        elif kind == "done":
            break


if __name__ == "__main__":
    main()
