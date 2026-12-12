import { useMemo, useRef, useState } from 'react'
import { parseTransfers } from './lib/parse'
import { summarize, isAddress } from './lib/stats'
import { buildSampleCsv, SAMPLE_ME } from './lib/sample'
import { fmtDay, fmtUsd, shortAddr } from './lib/format'
import { DailyChart, Histogram } from './components/Charts'

const EXPLORER = 'https://testnet.arcscan.app'

export default function App() {
  const [text, setText] = useState('')
  const [me, setMe] = useState('')
  const [raw, setRaw] = useState(false)
  const [copied, setCopied] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const parsed = useMemo(() => parseTransfers(text, raw), [text, raw])
  const summary = useMemo(() => summarize(parsed.rows, me), [parsed, me])
  const meOk = isAddress(me)

  function loadSample() {
    setText(buildSampleCsv())
    setMe(SAMPLE_ME)
    setRaw(false)
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f) return
    const reader = new FileReader()
    reader.onload = () => setText(String(reader.result ?? ''))
    reader.readAsText(f)
    e.target.value = ''
  }

  function summaryText(): string {
    if (!summary) return ''
    const lines = [
      `Transfers: ${summary.count} (${fmtDay(summary.firstTs)} to ${fmtDay(summary.lastTs)}, ${summary.activeDays} active days)`,
      `Volume: ${fmtUsd(summary.volume)} USDC`,
      `Median: ${fmtUsd(summary.median)}  P90: ${fmtUsd(summary.p90)}  Largest: ${fmtUsd(summary.max)}`,
    ]
    if (summary.direction) {
      lines.push(
        `In: ${fmtUsd(summary.direction.inflow)} (${summary.direction.inCount})  Out: ${fmtUsd(summary.direction.outflow)} (${summary.direction.outCount})  Net: ${fmtUsd(summary.direction.net)}`,
      )
    }
    if (summary.outliers.length) lines.push(`Unusual transfers flagged: ${summary.outliers.length}`)
    return lines.join('\n')
  }

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summaryText())
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      /* clipboard may be blocked; nothing else to do */
    }
  }

  return (
    <div className="page">
      <header className="top">
        <span className="brand">Arc Cashflow Notebook</span>
        <span className="net">Arc Testnet · USDC</span>
      </header>

      <section className="intro">
        <h1>Read your USDC transfers like a dataset.</h1>
        <p>
          Paste or upload a transfer list for any Arc Testnet address. The page works out volume, who you trade with, how
          big the typical payment is and which ones look odd. It all runs in your browser, nothing is uploaded.
        </p>
      </section>

      <section className="input">
        <div className="cell">
          <div className="cell-head">
            <span className="cell-tag">In [1]</span>
            <div className="cell-actions">
              <button type="button" className="link" onClick={loadSample}>
                Load sample data
              </button>
              <button type="button" className="link" onClick={() => fileRef.current?.click()}>
                Upload CSV
              </button>
              {text && (
                <button type="button" className="link" onClick={() => setText('')}>
                  Clear
                </button>
              )}
              <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,text/csv" hidden onChange={onFile} />
            </div>
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            placeholder={'timestamp,from,to,value\n2026-12-01 10:22:33,0x…,0x…,25.00'}
            aria-label="Transfer list as CSV"
          />
          <p className="note">
            Any CSV with a time column and an amount column works. From and to columns unlock direction and
            counterparties. Commas, semicolons and tabs are detected on their own.
          </p>
        </div>

        <div className="options">
          <label className="opt">
            <span>Your address</span>
            <input
              value={me}
              onChange={(e) => setMe(e.target.value)}
              placeholder="0x… (optional)"
              spellCheck={false}
              className="mono"
            />
            {me && !meOk && <em className="bad">Not a valid 0x address, direction analysis is off.</em>}
          </label>
          <label className="opt">
            <span>Amounts are</span>
            <select value={raw ? 'raw' : 'usdc'} onChange={(e) => setRaw(e.target.value === 'raw')}>
              <option value="usdc">Plain USDC (25.50)</option>
              <option value="raw">Raw units, 6 decimals (25500000)</option>
            </select>
          </label>

          {text && (
            <div className="detected">
              <span className="cell-tag">Detected</span>
              <dl>
                <div>
                  <dt>time</dt>
                  <dd>{parsed.columns.time ?? 'none'}</dd>
                </div>
                <div>
                  <dt>amount</dt>
                  <dd>{parsed.columns.amount ?? 'none'}</dd>
                </div>
                <div>
                  <dt>from</dt>
                  <dd>{parsed.columns.from ?? 'none'}</dd>
                </div>
                <div>
                  <dt>to</dt>
                  <dd>{parsed.columns.to ?? 'none'}</dd>
                </div>
              </dl>
              <p className="note">
                {parsed.rows.length} rows read{parsed.skipped ? `, ${parsed.skipped} skipped` : ''}.
              </p>
              {parsed.warnings.map((w) => (
                <p key={w} className="note bad">
                  {w}
                </p>
              ))}
            </div>
          )}
        </div>
      </section>

      {summary ? (
        <section className="results">
          <div className="cell-head">
            <span className="cell-tag">Out [1]</span>
            <button type="button" className="link" onClick={copySummary}>
              {copied ? 'Copied' : 'Copy summary'}
            </button>
          </div>

          <dl className="kpis">
            <div>
              <dt>Transfers</dt>
              <dd>{summary.count}</dd>
            </div>
            <div>
              <dt>Volume</dt>
              <dd>{fmtUsd(summary.volume)}</dd>
            </div>
            <div>
              <dt>Median</dt>
              <dd>{fmtUsd(summary.median)}</dd>
            </div>
            <div>
              <dt>Largest</dt>
              <dd>{fmtUsd(summary.max)}</dd>
            </div>
            <div>
              <dt>Active days</dt>
              <dd>{summary.activeDays}</dd>
            </div>
          </dl>
          <p className="note">
            {fmtDay(summary.firstTs)} to {fmtDay(summary.lastTs)} (UTC). Mean {fmtUsd(summary.mean)}, ninetieth percentile{' '}
            {fmtUsd(summary.p90)}.
          </p>

          <h2>Volume per day</h2>
          {summary.direction && (
            <p className="legend">
              <span className="sw sw-in" /> in <span className="sw sw-out" /> out
            </p>
          )}
          <div className="scroll"><DailyChart daily={summary.daily} directional={!!summary.direction} /></div>
          {summary.trimmedDays && <p className="note">Showing the last 120 days.</p>}

          <div className="two">
            <div>
              <h2>Transfer sizes</h2>
              <Histogram data={summary.histogram} />
              <p className="note">Count of transfers per size bucket, in USDC.</p>
            </div>
            <div>
              <h2>Cashflow</h2>
              {summary.direction ? (
                <dl className="flow">
                  <div>
                    <dt>Received</dt>
                    <dd className="in">{fmtUsd(summary.direction.inflow)}</dd>
                    <span>{summary.direction.inCount} transfers</span>
                  </div>
                  <div>
                    <dt>Sent</dt>
                    <dd className="out">{fmtUsd(summary.direction.outflow)}</dd>
                    <span>{summary.direction.outCount} transfers</span>
                  </div>
                  <div>
                    <dt>Net</dt>
                    <dd>{fmtUsd(summary.direction.net)}</dd>
                    <span>{summary.direction.net >= 0 ? 'more in than out' : 'more out than in'}</span>
                  </div>
                </dl>
              ) : (
                <p className="note">Enter your address above to split received and sent.</p>
              )}
            </div>
          </div>

          <h2>{summary.direction ? 'Top counterparties' : 'Busiest addresses'}</h2>
          {summary.counterparties.length ? (
            <div className="scroll"><table>
              <thead>
                <tr>
                  <th>Address</th>
                  <th className="num">Transfers</th>
                  <th className="num">Volume</th>
                  {summary.direction && <th className="num">In</th>}
                  {summary.direction && <th className="num">Out</th>}
                </tr>
              </thead>
              <tbody>
                {summary.counterparties.map((c) => (
                  <tr key={c.addr}>
                    <td className="mono">
                      <a href={`${EXPLORER}/address/${c.addr}`} target="_blank" rel="noreferrer">
                        {shortAddr(c.addr)}
                      </a>
                    </td>
                    <td className="num">{c.count}</td>
                    <td className="num">{fmtUsd(c.volume)}</td>
                    {summary.direction && <td className="num">{fmtUsd(c.inflow)}</td>}
                    {summary.direction && <td className="num">{fmtUsd(c.outflow)}</td>}
                  </tr>
                ))}
              </tbody>
            </table></div>
          ) : (
            <p className="note">No from/to columns, so there is nothing to group.</p>
          )}

          <h2>Unusual transfers</h2>
          {summary.outliers.length ? (
            <div className="scroll"><table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th className="num">Amount</th>
                  <th>From</th>
                  <th>To</th>
                  <th className="num">Score</th>
                </tr>
              </thead>
              <tbody>
                {summary.outliers.map((o, i) => (
                  <tr key={`${o.hash}-${i}`}>
                    <td className="mono">{fmtDay(o.ts)}</td>
                    <td className="num">
                      {o.hash ? (
                        <a href={`${EXPLORER}/tx/${o.hash}`} target="_blank" rel="noreferrer">
                          {fmtUsd(o.amount)}
                        </a>
                      ) : (
                        fmtUsd(o.amount)
                      )}
                    </td>
                    <td className="mono">{shortAddr(o.from)}</td>
                    <td className="mono">{shortAddr(o.to)}</td>
                    <td className="num">{o.z > 0 ? '+' : ''}{o.z.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          ) : (
            <p className="note">Nothing stands out. Needs at least eight transfers with some spread in size.</p>
          )}
          <p className="note">
            Score is a modified z-score on the logarithm of the amount, using the median and the median absolute deviation
            so a few huge payments do not hide themselves. Anything beyond 3.5 either way is listed.
          </p>
        </section>
      ) : (
        <section className="empty">
          <p>
            Nothing to show yet. Load the sample to see what the notebook produces, or paste a list of transfers from the{' '}
            <a href={EXPLORER} target="_blank" rel="noreferrer">
              Arc Testnet explorer
            </a>
            .
          </p>
        </section>
      )}

      <footer className="foot">
        Everything is computed locally in this page. No wallet, no server, no custom contracts.
      </footer>
    </div>
  )
}
