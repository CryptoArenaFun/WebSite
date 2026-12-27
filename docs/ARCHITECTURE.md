# Frontend architecture

[Handbook](README.md) · [Build and recovery](DEPLOYMENT.md) · [Decision 0002](DECISIONS/0002-root-interface.md)

## Runtime ownership

```mermaid
flowchart TD
  V["Vite home mode"] --> A["React Arena"]
  V --> B["Home wallet adapter"]
  A --> C["Exchange clock and chart"]
  B --> D["Account panel in shadow DOM"]
  B --> E["Wallet session"]
  E --> F["BNB Chain balance reads"]
  D --> G["Practice book"]
  C --> G
  G --> H["15-minute Spot candles"]
  G --> A
  D --> I["History and local preferences"]
```

| Boundary | Code | Responsibility |
| --- | --- | --- |
| Build | [Fast config](../vite.fast.config.ts) | Maps deployment mode to UI, base URL, aliases, public metadata, assets and worker cache. |
| Arena | [main.tsx](../home-ui/arena/main.tsx) · [chart](../home-ui/arena/live-chart.ts) · [recent rounds](../home-ui/arena/RecentRounds.tsx) | React 19 renders the market, amount controls and recent candles. Counters subscribe to time independently of the page. |
| Integration | [Wallet.jsx](../home-ui/Wallet.jsx) · [practice bridge](../src/fast/practice.ts) · [overlay bridge](../src/fast/overlayHistory.ts) | Mounts the account once, forwards address and formatted balances, and installs the practice book and history adapter. |
| Account | [account.js](../home-ui/account.js) · [directory](../home-ui/directory.js) · [list input](../home-ui/listInput.js) | Imperative rendering in an open shadow root. Owns routes, dialogs, delegated actions, filtering and sample state. |
| Shared behavior | [market](../home-ui/market.js) · [fixtures](../ver01/sample.js) · [gestures](../ver01/gestures.js) · [navigation](../home-ui/navigation.js) | Practice calculations, clock synchronization, fixtures, motion and browser history. The directory name predates the root release. |
| Wallet | [Picker](../test/WalletButton.tsx) · [providers](../test/providers.ts) · [relay](../test/relay.ts) · [balance](../test/balance.ts) | Connection lifecycle and public reads. The root imports these modules from the wallet experiment. |
| Hosting | [Wrangler](../wrangler.jsonc) · [worker](../src/fast/worker.js) | Cloudflare serves static output. The browser service worker manages the local shell. These are separate responsibilities. |

## Build map

[package.json](../package.json) runs TypeScript and several Vite builds into a shared `dist/`. The initial [multi-entry build](../vite.config.ts) writes historical routes and an intermediate index. The later fast build in **home** mode supplies the final root index. Running the first build alone produces a different site.

| URL | Development command | Effective UI | Output |
| --- | --- | --- | --- |
| `/` | `npm run dev` | home-ui snapshot of #143 | `dist/index.html` |
| `/ver02/` | `npm run dev:ver02` | ver02, preview scope | `dist/ver02/` |
| `/ver01/` | `npm run dev:ver01` | ver01 | `dist/ver01/` |
| `/test6/` | `npm run dev:test6` | Earlier fast preview | `dist/test6/` |

The home and preview builds use separate Arena entry points. [ADR 0004](DECISIONS/0004-home-snapshot.md) explains the release guard. The `/effects/` lab is independent.

The [wallet build](../vite.wallet.config.ts) targets `/test/` and `/test2/`. The [theme build](../vite.theme.config.ts) targets `/theme/`. The other test and motion studies are [historical references](archive/README.md).

## State isolation

| Domain | Home | ver02 | Lifetime |
| --- | --- | --- | --- |
| Practice ledger | `ca.home.practice.v1` | `ca.ver02.practice.v1` | Session storage for this tab, with in-memory fallback |
| Aliases and preferences | `ca.home.sample` | `ca.ver02.sample` | Local storage when available |
| Route marker | `caHome` | `caVer02` | Browser history plus an in-memory trail |
| Sample views | `ca.home.views.v1` | `ca.ver02.views.v1` | Up to 50 visit snapshots per tab |
| Pairing key | `cryptoarena.home.wc` | `cryptoarena.ver02.wc` | Wallet session handling |
| Shell cache prefix | `ca-home-shell-` | `ca-ver02-shell-` | Versioned browser cache |

The `account-scope` plugin rewrites source literals for each destination. Renaming a key or moving an imported module can silently break these transforms. Inspect the built outputs as well as the source. These namespaces prevent accidental crossover during normal use and share one web origin.

Use `?preview=1` for the sample account and `?practice=1` for practice. Browser history identifies the route and visit. [Navigation](../home-ui/navigation.js) restores validated sample filters, search text, expanded row count and scroll offsets by visit. Branching after Back starts a new visit. Dialog callbacks stay in memory. Forward navigation cannot approve an entry or a claim. Browser storage and history writes may fail, so the interface also supports local navigation.

[Viewport handling](../home-ui/viewport.js), [calendar conversion](../home-ui/localTime.ts) and [chart labels](../home-ui/arena/chartLabels.ts) live in the snapshot. See the [release map](quality/home-143.md) for ownership and checks.
