export function fmtUsd(n: number): string {
  const a = Math.abs(n)
  if (a >= 1000) return n.toLocaleString('en-US', { maximumFractionDigits: 0 })
  if (a >= 1) return n.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })
  return n.toLocaleString('en-US', { maximumFractionDigits: 4 })
}

export function shortAddr(a: string): string {
  if (!a) return 'unknown'
  return a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a
}

export function fmtDay(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10)
}
