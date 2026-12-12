import type { DayPoint, Summary } from '../lib/stats'
import { fmtUsd } from '../lib/format'

const INK = '#14213d'
const IN = '#2f6f5e'
const OUT = '#c98a12'
const GRID = '#d5d9d0'
const MUTED = '#6b7280'

function niceMax(v: number): number {
  if (v <= 0) return 1
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  const n = v / p
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10
  return step * p
}

export function DailyChart({ daily, directional }: { daily: DayPoint[]; directional: boolean }) {
  const W = 760
  const H = 230
  const padL = 52
  const padR = 8
  const padT = 10
  const padB = 26
  const innerW = W - padL - padR
  const innerH = H - padT - padB

  const totals = daily.map((d) => d.inflow + d.outflow + d.other)
  const max = niceMax(Math.max(...totals, 0))
  const slot = innerW / daily.length
  const bw = Math.max(1.5, Math.min(18, slot * 0.72))
  const y = (v: number) => padT + innerH - (v / max) * innerH

  const ticks = [0, 0.5, 1].map((t) => t * max)
  const labelIdx = Array.from(new Set([0, Math.floor((daily.length - 1) / 2), daily.length - 1]))

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Daily USDC volume" className="chart">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} />
          <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill={MUTED} fontFamily="var(--mono)">
            {t >= 1000 ? `${Math.round(t / 1000)}k` : Math.round(t)}
          </text>
        </g>
      ))}
      {daily.map((d, i) => {
        const x = padL + i * slot + (slot - bw) / 2
        let acc = 0
        const seg = (v: number, color: string) => {
          if (v <= 0) return null
          const top = y(acc + v)
          const h = y(acc) - top
          acc += v
          return <rect x={x} y={top} width={bw} height={Math.max(h, 0.6)} fill={color} />
        }
        return (
          <g key={d.day}>
            <title>{`${d.day}: ${fmtUsd(d.inflow + d.outflow + d.other)} USDC in ${d.count} transfers`}</title>
            {directional ? (
              <>
                {seg(d.inflow, IN)}
                {seg(d.outflow, OUT)}
                {seg(d.other, '#9aa3b2')}
              </>
            ) : (
              seg(d.other, INK)
            )}
          </g>
        )
      })}
      {labelIdx.map((i) => (
        <text
          key={i}
          x={padL + i * slot + slot / 2}
          y={H - 6}
          fontSize={11}
          fill={MUTED}
          fontFamily="var(--mono)"
          textAnchor={i === 0 ? 'start' : i === daily.length - 1 ? 'end' : 'middle'}
        >
          {daily[i].day}
        </text>
      ))}
    </svg>
  )
}

export function Histogram({ data }: { data: Summary['histogram'] }) {
  const max = Math.max(...data.map((d) => d.count), 1)
  return (
    <ul className="hist">
      {data.map((d) => (
        <li key={d.label}>
          <span className="hist-label">{d.label}</span>
          <span className="hist-track">
            <span className="hist-fill" style={{ width: `${(d.count / max) * 100}%` }} />
          </span>
          <span className="hist-num">{d.count}</span>
        </li>
      ))}
    </ul>
  )
}
