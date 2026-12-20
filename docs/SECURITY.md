# Security and data handling

[Handbook](README.md) · [Wallet integration](engineering/wallet.md) · [Deployment](DEPLOYMENT.md)

## Current boundary

The shipped application reads market prices and can connect to a wallet for public balances. The frontend implements no custody, real entry transfer, contract settlement or payout transaction. In sample flows the browser computes the result and stores editable local state. A displayed receipt, balance, alias or XP value is insufficient evidence of entitlement.

| Input or store | Exposure | Review rule |
| --- | --- | --- |
| Public clock and candles | Third-party responses, downtime, stale or mismatched windows | Validate time, interval and OHLC. Leave settlement pending when verification fails. |
| Providers and relay | Account identifiers, network changes, pairing material | Validate chain and address after connection and updates. Never treat a displayed address as authenticated identity. |
| RPC reads | Endpoints receive the queried public address | Do not include an address in unrelated requests or diagnostics. Suppress stale balance responses. |
| URL and text input | Referral parameter, names, aliases, searches | Treat browser input as untrusted. Check escaping in HTML-building helpers and keep personal filters out of history state. |
| Local and session storage | Same-origin scripts can access local records. The user can edit them. | Keep fixtures separate from wallet data. Test missing storage, invalid records and changed accounts. |
| Service worker | Persistent shell assets and offline fallback | Keep the exact allowlist in [worker.js](../src/fast/worker.js). Exclude wallet parameters, relay traffic, RPC and live market requests. |

## Support and incident handling

Never commit private keys, seed phrases, access tokens, session topics or pairing URIs. Redact wallet QR codes, addresses and browser storage in reports. Configure the public WalletConnect client identifier for intended origins. Deployment credentials belong in the deployment platform’s secret store.

When investigating an unexpected signing prompt, stop the flow. Record the route, release, wallet, browser, time and redacted reproduction. Check the delivered assets against the approved revision. Escalate through the project owner and use the [recovery procedure](DEPLOYMENT.md) if a release is implicated.

## Before any real-funds release

Keep the existing review requirements separate from UI approval. Specify lifecycle and failure rules, oracle provenance and staleness, economic invariants, refunds, precision and double-claim protection. Review transaction simulation, abuse controls, reentrancy, independent contract audit, deployment bytecode, chain IDs and applicable legal requirements. These reviews have no completion claim in this milestone.
