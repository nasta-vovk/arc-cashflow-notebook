# Arc Cashflow Notebook

A small analysis page for USDC transfers on [Arc Testnet](https://testnet.arcscan.app). Paste or upload a transfer list for an address and it reports volume, typical payment size, daily activity, cashflow in and out, top counterparties and transfers that look unusual.

It is a static front-end. There is no backend, no wallet connection and no custom smart contract. The data never leaves the browser.

## Using it

1. Get a list of token transfers for an address as CSV from the Arc Testnet explorer, or build one yourself.
2. Paste it into the notebook cell or upload the file. Comma, semicolon and tab separated files all work.
3. Optionally enter your own address to split received and sent amounts and to group counterparties.

The importer looks for these columns by name, case and punctuation do not matter:

| Meaning | Accepted headers (examples) |
|---|---|
| Time | `timestamp`, `time`, `datetime`, `date`, `block_timestamp`, unix seconds or milliseconds |
| Amount | `value`, `amount`, `quantity`, `token value` |
| From | `from`, `sender`, `from address` |
| To | `to`, `recipient`, `to address` |
| Hash | `hash`, `tx hash`, `transaction hash` (optional, links the transfer to the explorer) |

If amounts are in raw token units with 6 decimals, switch the amount option accordingly. Timestamps without a zone are read as UTC.

## What it computes

- Count, total volume, mean, median, ninetieth percentile, largest transfer, active days.
- Daily volume in UTC, split into received and sent when an address is given (last 120 days at most).
- Transfer size distribution in fixed USDC buckets.
- Received, sent and net flow.
- Top counterparties by volume.
- Unusual transfers: modified z-score on the logarithm of the amount, using median and median absolute deviation, flagged beyond 3.5. At least eight transfers are needed.

## Run locally

```bash
npm install
npm run dev
```

## Build and publish

```bash
npm run build
npm run deploy   # publishes dist to the gh-pages branch
```

## Stack

React 18, TypeScript, Vite. Charts are plain SVG.

## License

MIT
