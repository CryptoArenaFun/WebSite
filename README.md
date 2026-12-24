# CryptoArena

[Open Arena](https://cryptoarena.fun/) · [Explore the sample account](https://cryptoarena.fun/?preview=1) · [Engineering handbook](docs/README.md) · [Design specifications](docs/design/catalog.md)

CryptoArena is a responsive BTC/USDT prediction interface. Each 15-minute round uses Binance Spot prices. Visitors can explore an account, practice a prediction for the next round and inspect the candle that determined the result.

**Phase 6 · 23 December 2026**

The root ships a pinned copy of the interface approved through [PR #125](https://github.com/CryptoArenaFun/WebSite/pull/125), including the [first-tap fix](https://github.com/CryptoArenaFun/WebSite/pull/127) promoted on 25 December. See the [Phase 6 release record](docs/quality/phase-6.md), [Figma interaction states](https://www.figma.com/design/5rKwp9vnJOHsIlN0QMfWwU/CryptoArena?node-id=191-2009) and [practice mode](https://cryptoarena.fun/?practice=1). Further work in `ver02/` stays isolated from the production source snapshot.

**Previous milestone · 20 December 2026**
The mobile and desktop interface from [#94](https://github.com/CryptoArenaFun/WebSite/pull/94) became the default experience at `/` in [#95](https://github.com/CryptoArenaFun/WebSite/pull/95). That application baseline was [dbd8cab](https://github.com/CryptoArenaFun/WebSite/commit/dbd8cabf24916cbe3e14effe418b01aa1a3fe133). The design milestone covers presentation and practice flows. Real-money execution remains outside this release.

| What you see | Where it comes from |
| --- | --- |
| Clock, chart and closed candles | Binance Spot public data |
| Connected wallet balances | Read-only BNB Smart Chain queries for BNB and USDT |
| Entries, pool, profit/loss, claims and fees | Browser simulation using practice funds |
| Referral activity, commission and XP | Sample records and practice events |

## Run locally

Use Node.js 22.12+ or 24 LTS and npm with the committed lockfile. Start at the repository root.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. Append `?preview=1` for the sample account. Market access is needed for practice history and settlement. A wallet is optional.

```sh
npm run check
npm run preview
```

The check runs lint, Node tests, the complete multi-entry build and preview isolation assertions. See [verification](docs/quality/checks.md) for root checks and [deployment](docs/DEPLOYMENT.md) for release recovery.

## Find your starting point

| Task | Start with |
| --- | --- |
| Understand what shipped | [Product scope](docs/product/scope.md) · [Change history](CHANGELOG.md) |
| Trace code or data | [Architecture](docs/ARCHITECTURE.md) · [Market and practice rules](docs/LIVE_MARKET_DATA.md) |
| Inspect a design | [Responsive layout and interaction](docs/design/interface.md) · [Frame register](docs/design/catalog.md) |
| Investigate wallet behavior | [Wallet integration](docs/engineering/wallet.md) · [Trust boundaries](docs/SECURITY.md) |
| Prepare a change | [Contributing](CONTRIBUTING.md) · [Decisions](docs/DECISIONS/README.md) · [Open questions](docs/ROADMAP.md) |

The root app starts in [home-ui/arena/main.tsx](home-ui/arena/main.tsx). Several files under `test/` and `ver01/` also ship at the root. Check the [build map](docs/ARCHITECTURE.md) before treating a directory as obsolete.
