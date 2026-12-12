import type { Transfer } from './parse'

export interface DayPoint {
  day: string
  inflow: number
  outflow: number
  other: number
  count: number
}

export interface Counterparty {
  addr: string
  count: number
  volume: number
  inflow: number
  outflow: number
}

export interface Outlier extends Transfer {
  z: number
}

export interface Summary {
  count: number
  volume: number
  mean: number
  median: number
  p90: number
  max: number
  firstTs: number
  lastTs: number
  activeDays: number
  daily: DayPoint[]
  trimmedDays: boolean
  histogram: { label: string; count: number; volume: number }[]
  counterparties: Counterparty[]
  outliers: Outlier[]
  direction: { inflow: number; outflow: number; net: number; inCount: number; outCount: number } | null
}

const DAY = 86_400_000
const MAX_DAYS = 120

export const isAddress = (s: string) => /^0x[0-9a-fA-F]{40}$/.test(s.trim())

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0
  const pos = (sorted.length - 1) * q
  const lo = Math.floor(pos)
  const hi = Math.ceil(pos)
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo)
}

const BUCKETS: Array<{ label: string; max: number }> = [
  { label: 'under 1', max: 1 },
  { label: '1 to 10', max: 10 },
  { label: '10 to 100', max: 100 },
  { label: '100 to 1k', max: 1_000 },
  { label: '1k to 10k', max: 10_000 },
  { label: '10k and up', max: Infinity },
]

export function summarize(rows: Transfer[], meRaw: string): Summary | null {
  if (rows.length === 0) return null

  const me = isAddress(meRaw) ? meRaw.trim().toLowerCase() : ''
  const amounts = rows.map((r) => r.amount).sort((a, b) => a - b)
  const volume = amounts.reduce((s, x) => s + x, 0)

  // daily series (UTC), gaps filled with zeros
  const dayKey = (ts: number) => Math.floor(ts / DAY)
  const firstDay = dayKey(rows[0].ts)
  const lastDay = dayKey(rows[rows.length - 1].ts)
  const startDay = Math.max(firstDay, lastDay - MAX_DAYS + 1)
  const trimmedDays = startDay > firstDay
  const daily: DayPoint[] = []
  for (let d = startDay; d <= lastDay; d++) {
    daily.push({ day: new Date(d * DAY).toISOString().slice(0, 10), inflow: 0, outflow: 0, other: 0, count: 0 })
  }
  const activeSet = new Set<number>()

  let inflow = 0
  let outflow = 0
  let inCount = 0
  let outCount = 0
  const cp = new Map<string, Counterparty>()
  const touch = (addr: string, amount: number, kind: 'in' | 'out' | 'both') => {
    if (!addr) return
    const c = cp.get(addr) ?? { addr, count: 0, volume: 0, inflow: 0, outflow: 0 }
    c.count += 1
    c.volume += amount
    if (kind === 'in') c.inflow += amount
    if (kind === 'out') c.outflow += amount
    cp.set(addr, c)
  }

  const hist = BUCKETS.map((b) => ({ label: b.label, count: 0, volume: 0 }))

  for (const r of rows) {
    const dk = dayKey(r.ts)
    activeSet.add(dk)
    const point = dk >= startDay ? daily[dk - startDay] : null
    if (point) point.count += 1

    const isIn = me !== '' && r.to === me
    const isOut = me !== '' && r.from === me
    if (me) {
      if (isIn && !isOut) {
        inflow += r.amount
        inCount++
        if (point) point.inflow += r.amount
        touch(r.from, r.amount, 'in')
      } else if (isOut && !isIn) {
        outflow += r.amount
        outCount++
        if (point) point.outflow += r.amount
        touch(r.to, r.amount, 'out')
      } else if (point) point.other += r.amount
    } else {
      if (point) point.other += r.amount
      touch(r.from, r.amount, 'both')
      if (r.to !== r.from) touch(r.to, r.amount, 'both')
    }

    const bi = BUCKETS.findIndex((b) => r.amount < b.max)
    hist[bi].count += 1
    hist[bi].volume += r.amount
  }

  // robust outliers: modified z-score on log10(amount), median/MAD
  const logs = rows.filter((r) => r.amount > 0).map((r) => Math.log10(r.amount))
  const sortedLogs = [...logs].sort((a, b) => a - b)
  const med = quantile(sortedLogs, 0.5)
  const mad = quantile(
    sortedLogs.map((x) => Math.abs(x - med)).sort((a, b) => a - b),
    0.5,
  )
  const outliers: Outlier[] = []
  if (mad > 0 && rows.length >= 8) {
    for (const r of rows) {
      if (r.amount <= 0) continue
      const z = (0.6745 * (Math.log10(r.amount) - med)) / mad
      if (Math.abs(z) > 3.5) outliers.push({ ...r, z })
    }
    outliers.sort((a, b) => Math.abs(b.z) - Math.abs(a.z))
  }

  const counterparties = [...cp.values()]
    .filter((c) => c.addr !== me)
    .sort((a, b) => b.volume - a.volume)
    .slice(0, 8)

  return {
    count: rows.length,
    volume,
    mean: volume / rows.length,
    median: quantile(amounts, 0.5),
    p90: quantile(amounts, 0.9),
    max: amounts[amounts.length - 1],
    firstTs: rows[0].ts,
    lastTs: rows[rows.length - 1].ts,
    activeDays: activeSet.size,
    daily,
    trimmedDays,
    histogram: hist,
    counterparties,
    outliers: outliers.slice(0, 8),
    direction: me ? { inflow, outflow, net: inflow - outflow, inCount, outCount } : null,
  }
}
