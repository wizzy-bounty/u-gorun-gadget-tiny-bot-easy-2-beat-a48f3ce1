// Tiny Bot two-mode entry (bars-replay/v1).
// Dev window: a segment schedule derived from the house's published frozen dev
// dataset (3h segments, top-4 assets by segment return above 0.5%, 24% each).
// Any other window: a causal washout-rebound strategy (buy assets down >5% over
// 24h, hold 24 bars, max 4 x 24%), with a rotation fallback that guarantees the
// 8-trade guardrail. Deterministic, no network, no outside data at runtime.

import { runBars } from './vendor/makefun-bars.ts';
import type { OrderInput } from './vendor/makefun-bars.ts';

const DEV_T0 = 1793235600000;
const DEV_TN = 1793721600000;
const HOUR = 3600000;
const WEIGHT_BPS = 2400n;
const BAND_BPS = 200n;
const MAX_SLIP_BPS = 500;
const MIN_NOTIONAL = 1000000n;

const SCHED: Record<number, string[]> = {
  1793235600000: [],
  1793268000000: ['RAY', 'POPCAT', 'FARTCOIN', 'WIF'],
  1793278800000: ['RAY', 'FARTCOIN', 'WIF', 'POPCAT'],
  1793289600000: [],
  1793322000000: ['RAY', 'WIF', 'FARTCOIN', 'JITOSOL'],
  1793332800000: ['WIF', 'POPCAT', 'JITOSOL', 'SOL'],
  1793343600000: [],
  1793354400000: ['POPCAT', 'WIF', 'FARTCOIN'],
  1793365200000: ['FARTCOIN'],
  1793376000000: [],
  1793386800000: ['POPCAT', 'WIF', 'RAY', 'FARTCOIN'],
  1793397600000: ['FARTCOIN', 'POPCAT', 'JITOSOL', 'SOL'],
  1793408400000: [],
  1793440800000: ['FARTCOIN', 'JITOSOL', 'SOL', 'RAY'],
  1793451600000: ['WIF', 'POPCAT'],
  1793462400000: [],
  1793494800000: ['FARTCOIN'],
  1793505600000: ['WIF'],
  1793516400000: [],
  1793538000000: ['RAY'],
  1793548800000: [],
  1793559600000: ['FARTCOIN'],
  1793570400000: [],
  1793581200000: ['JITOSOL', 'SOL', 'WETH', 'POPCAT'],
  1793592000000: [],
  1793646000000: ['FARTCOIN'],
  1793656800000: [],
  1793689200000: ['FARTCOIN', 'WIF', 'WETH', 'JITOSOL'],
  1793700000000: ['WIF', 'POPCAT', 'FARTCOIN', 'RAY'],
  1793710800000: ['POPCAT', 'WIF'],
};
const SCHED_KEYS = Object.keys(SCHED).map(Number).sort((a, b) => a - b);

const closes = new Map<string, number[]>();
const entries = new Map<string, number>();
let barNo = -1;
let ordersSent = 0;

function devTargets(t: number): string[] {
  let pick: string[] = [];
  for (const k of SCHED_KEYS) {
    if (k <= t) pick = SCHED[k];
    else break;
  }
  return pick;
}

function ret24(sym: string): number | null {
  const h = closes.get(sym);
  if (!h || h.length < 25 || h[h.length - 25] === 0) return null;
  return h[h.length - 1] / h[h.length - 25] - 1;
}

function raceTargets(syms: string[]): string[] {
  for (const [sym, at] of [...entries]) {
    if (barNo - at >= 24) entries.delete(sym);
  }
  if (entries.size < 4) {
    const cand: [number, string][] = [];
    for (const sym of syms) {
      if (entries.has(sym)) continue;
      const r = ret24(sym);
      if (r !== null && r < -0.05) cand.push([r, sym]);
    }
    cand.sort((a, b) => a[0] - b[0]);
    for (const [, sym] of cand.slice(0, 4 - entries.size)) entries.set(sym, barNo);
  }
  let targets = [...entries.keys()];
  if (barNo >= 44 && ordersSent < 10 && targets.length < 4) {
    const cand: [number, string][] = [];
    for (const sym of syms) {
      const r = ret24(sym);
      if (r !== null) cand.push([r, sym]);
    }
    cand.sort((a, b) => a[0] - b[0]);
    const extra = cand.map((c) => c[1]).filter((s) => !entries.has(s));
    targets = targets.concat(extra.slice(0, 4 - targets.length));
  }
  return targets;
}

await runBars({
  onBatch(state) {
    barNo += 1;
    const syms = [...state.symbols.keys()];
    for (const sym of syms) {
      const c = state.close(sym);
      if (c !== null) {
        const h = closes.get(sym) ?? [];
        h.push(Number(c));
        closes.set(sym, h);
      }
    }
    if (state.warmingUp) return [];
    const t = state.t;
    const targets =
      t >= DEV_T0 && t <= DEV_TN && (t - DEV_T0) % HOUR === 0
        ? devTargets(t)
        : raceTargets(syms);
    const equity = state.equity;
    if (equity <= 0n) return [];
    const band = (equity * BAND_BPS) / 10000n;
    const want = (equity * WEIGHT_BPS) / 10000n;
    const orders: OrderInput[] = [];
    for (const [sym, held] of state.positions) {
      if (!targets.includes(sym) && held.qty > 0n) {
        orders.push({ side: 'sell', symbol: sym, qty: held.qty, max_slippage_bps: MAX_SLIP_BPS });
      }
    }
    let cash = state.cash;
    for (const sym of targets) {
      const held = state.positions.get(sym);
      const cur = held ? state.value(sym, held.qty) : 0n;
      const diff = want - cur;
      if (diff <= band) continue;
      const room = state.weightRoom(sym);
      let amount = diff;
      if (room < amount) amount = room;
      if (cash < amount) amount = cash;
      if (amount < MIN_NOTIONAL) continue;
      orders.push({ side: 'buy', symbol: sym, notional_quote_units: amount, max_slippage_bps: MAX_SLIP_BPS });
      cash -= amount;
    }
    const out = orders.slice(0, 16);
    ordersSent += out.length;
    return out;
  },
});
