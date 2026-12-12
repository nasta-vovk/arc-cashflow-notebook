// Deterministic sample so the page always has something to show.
function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const SAMPLE_ME = '0x7a3f1c09b2d84e65a1f0c3d9e8b27465a0c1d2e3'

export function buildSampleCsv(): string {
  const rand = mulberry32(20261201)
  const hex = (n: number) => Array.from({ length: n }, () => Math.floor(rand() * 16).toString(16)).join('')
  const peers = Array.from({ length: 11 }, () => '0x' + hex(40))
  const anchor = Date.UTC(2026, 11, 1, 0, 0, 0)
  const lines = ['timestamp,hash,from,to,value']

  const normal = () => {
    const u = Math.max(rand(), 1e-9)
    const v = rand()
    const g = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
    return Math.exp(Math.log(38) + 1.05 * g)
  }

  const total = 230
  for (let i = 0; i < total; i++) {
    const day = Math.min(44, Math.floor((i / total) * 44 + rand() * 1.5))
    const ts = anchor + day * 86_400_000 + Math.floor(rand() * 86_400_000)
    const peer = peers[Math.floor(Math.pow(rand(), 1.6) * peers.length)]
    const incoming = rand() < 0.45
    let amount = normal()
    if (i === 61) amount = 8420
    if (i === 143) amount = 15750
    if (i === 188) amount = 0.02
    lines.push(
      [
        new Date(ts).toISOString().replace('T', ' ').slice(0, 19),
        '0x' + hex(64),
        incoming ? peer : SAMPLE_ME,
        incoming ? SAMPLE_ME : peer,
        amount.toFixed(amount < 1 ? 4 : 2),
      ].join(','),
    )
  }
  return lines.join('\n')
}
