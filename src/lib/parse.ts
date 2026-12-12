export interface Transfer {
  ts: number
  from: string
  to: string
  amount: number
  hash: string
}

export interface ParseResult {
  rows: Transfer[]
  skipped: number
  columns: { time: string | null; from: string | null; to: string | null; amount: string | null; hash: string | null }
  warnings: string[]
}

const ALIASES = {
  time: ['timestamp', 'time', 'datetime', 'date', 'blocktimestamp', 'utctime', 'dateutc', 'datetimeutc', 'unixtimestamp', 'txndate', 'blocktime'],
  from: ['from', 'sender', 'fromaddress', 'fromaddr', 'src'],
  to: ['to', 'recipient', 'toaddress', 'toaddr', 'dst'],
  amount: ['value', 'amount', 'valueusdc', 'usdc', 'quantity', 'tokenvalue', 'valuein', 'tokenamount', 'amountusdc'],
  hash: ['hash', 'txhash', 'transactionhash', 'txnhash', 'tx'],
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

function detectDelimiter(text: string): string {
  const first = text.split(/\r?\n/).find((l) => l.trim() !== '') ?? ''
  const counts: Array<[string, number]> = [
    ['\t', first.split('\t').length],
    [';', first.split(';').length],
    [',', first.split(',').length],
  ]
  counts.sort((a, b) => b[1] - a[1])
  return counts[0][1] > 1 ? counts[0][0] : ','
}

export function parseCsv(text: string): { table: string[][]; delimiter: string } {
  const delimiter = detectDelimiter(text)
  const table: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false

  const pushRow = () => {
    row.push(field)
    field = ''
    if (row.some((x) => x.trim() !== '')) table.push(row)
    row = []
  }

  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else inQuotes = false
      } else field += c
    } else if (c === '"') inQuotes = true
    else if (c === delimiter) {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      pushRow()
    } else field += c
  }
  pushRow()
  return { table, delimiter }
}

function findColumn(headers: string[], aliases: string[]): number {
  const n = headers.map(norm)
  for (const a of aliases) {
    const i = n.indexOf(a)
    if (i >= 0) return i
  }
  for (const a of aliases) {
    const i = n.findIndex((h) => h.includes(a))
    if (i >= 0) return i
  }
  return -1
}

export function parseTime(raw: string): number {
  const s = raw.trim()
  if (!s) return NaN
  if (/^\d+(\.\d+)?$/.test(s)) {
    const n = Number(s)
    if (n > 1e12) return n
    if (n > 1e9) return n * 1000
    return NaN
  }
  // "2026-12-01 10:22:33" has no zone: treat as UTC so results do not depend on the viewer's locale
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(s)) return Date.parse(s.replace(' ', 'T') + 'Z')
  return Date.parse(s)
}

export function parseAmount(raw: string, delimiter: string): number {
  let s = raw.replace(/[^0-9eE+\-.,]/g, '')
  if (!s) return NaN
  if (s.includes('.') && s.includes(',')) s = s.replace(/,/g, '')
  else if (s.includes(',')) s = delimiter === ',' ? s.replace(/,/g, '') : s.replace(',', '.')
  const n = Number(s)
  return Number.isFinite(n) ? n : NaN
}

export function parseTransfers(text: string, rawUnits: boolean): ParseResult {
  const clean = text.replace(/^﻿/, '')
  const warnings: string[] = []
  const empty: ParseResult = {
    rows: [],
    skipped: 0,
    columns: { time: null, from: null, to: null, amount: null, hash: null },
    warnings,
  }
  if (!clean.trim()) return empty

  const { table, delimiter } = parseCsv(clean)
  if (table.length < 2) {
    warnings.push('Need a header row and at least one data row.')
    return empty
  }

  const headers = table[0].map((h) => h.trim())
  const ti = findColumn(headers, ALIASES.time)
  const fi = findColumn(headers, ALIASES.from)
  const oi = findColumn(headers, ALIASES.to)
  const ai = findColumn(headers, ALIASES.amount)
  const hi = findColumn(headers, ALIASES.hash)

  const columns = {
    time: ti >= 0 ? headers[ti] : null,
    from: fi >= 0 ? headers[fi] : null,
    to: oi >= 0 ? headers[oi] : null,
    amount: ai >= 0 ? headers[ai] : null,
    hash: hi >= 0 ? headers[hi] : null,
  }

  if (ti < 0) warnings.push('No time column found. Expected a header like timestamp, time or date.')
  if (ai < 0) warnings.push('No amount column found. Expected a header like value or amount.')
  if (ti < 0 || ai < 0) return { rows: [], skipped: table.length - 1, columns, warnings }
  if (fi < 0 || oi < 0) warnings.push('No from/to columns found, so direction and counterparty analysis is limited.')

  const rows: Transfer[] = []
  let skipped = 0
  for (let r = 1; r < table.length; r++) {
    const line = table[r]
    const ts = parseTime(line[ti] ?? '')
    let amount = parseAmount(line[ai] ?? '', delimiter)
    if (!Number.isFinite(ts) || !Number.isFinite(amount) || amount < 0) {
      skipped++
      continue
    }
    if (rawUnits) amount = amount / 1_000_000
    rows.push({
      ts,
      from: (fi >= 0 ? line[fi] ?? '' : '').trim().toLowerCase(),
      to: (oi >= 0 ? line[oi] ?? '' : '').trim().toLowerCase(),
      amount,
      hash: (hi >= 0 ? line[hi] ?? '' : '').trim(),
    })
  }
  rows.sort((a, b) => a.ts - b.ts)
  return { rows, skipped, columns, warnings }
}
