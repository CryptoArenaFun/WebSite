# Home release · 27 December 2026

[User guide](../product/guide.md) · [UI source at promotion](https://github.com/CryptoArenaFun/WebSite/tree/829f9d5636d4144383a23eea4cf66b2c4e9a4bc6/ver02) · [Design register](../design/catalog.md) · [Previous release](phase-6.md)

## What reached the root

The production snapshot now includes the approved preview through [#143](https://github.com/CryptoArenaFun/WebSite/pull/143). The snapshot preserves the first-tap work already at home. Development in ver02 can continue independently.

| Area | Behavior to preserve | Production owner |
| --- | --- | --- |
| Phone and tablet | Adapt to visual viewport, keyboard and orientation changes. Keep the amount editor usable on the first tap and preserve the desktop columns. | [Viewport](../../home-ui/viewport.js), [amount picker](../../home-ui/arena/useAmountPicker.ts) |
| Market | Format large prices and local axis times. Keep absolute candle identifiers and wait for fresh exchange data after suspension. | [Chart](../../home-ui/arena/live-chart.ts), [labels](../../home-ui/arena/chartLabels.ts) |
| Account | Show local dates, inclusive filters, the offset on detail and UTC verification. Center time and the entered-card arrow. Show the stake in detail and history. | [Account](../../home-ui/account.js), [local calendar](../../home-ui/localTime.ts) |
| Touch | Feather control lighting through the inner edge. Retain list boundaries and tab motion. | [Feedback](../../home-ui/feedback.js), [press styles](../../home-ui/list-feedback.css) |
| Practice | Acknowledge a direct confirmation once. Keep the simulated approval path separate. Check estimates, outcomes and modal focus. | [Entry](../../home-ui/entry.js), [Arena](../../home-ui/arena/main.tsx) |
| History | Back traverses steps and dismisses the picker. Restore sample filters and scroll. Forward cannot replay a transaction. | [Navigation](../../home-ui/navigation.js), [wallet adapter](../../home-ui/Wallet.jsx) |

## Release evidence

- Compared all 22 promoted source files with the preview. The build supplies distinct URLs, metadata, history, session storage, wallet pairing and cache keys. The preview runtime stays unchanged.
- The full check passed with 106 tests, plus six list and local-time tests. Two pre-existing hook warnings remain in historical targets. The protected output check covers 196 files.
- Compared 230 files in each build. Only home HTML, the root service worker and eight fingerprinted asset replacements differed. All other paths, including ver01, ver02 and effects, matched byte for byte.
- Compared 12 screen steps at 390 × 844 and 1440 × 900 in Chromium, Firefox and WebKit. Visible control geometry matched at all 72 checkpoints. Referral paths differ by design and live chart pixels can change between captures.
- Exercised resume and reliability on both destinations with simulated market responses. Checked first tap and the installed-worker upgrade in Chromium. After the last old client closed, the new shell loaded offline and the preview cache remained intact.
- Browser automation does not certify physical keyboards, device suspension policies, wallet app return or exchange availability. Repeat those checks on devices. No live transfer is part of this release.

## Restore the previous home

The [backup branch](https://github.com/CryptoArenaFun/WebSite/tree/backup/before-home-ver02-829f9d5) points to [829f9d5](https://github.com/CryptoArenaFun/WebSite/commit/829f9d5636d4144383a23eea4cf66b2c4e9a4bc6). Revert the promotion commit on a recovery branch, including the Vite scopes and protected digest. Preserve later changes. Run the [checks](checks.md) and review the output diff before merging. For an immediate incident, the preceding Cloudflare version was 417, ID `883cfdc8-821f-49fa-9430-507e399ef675`. A Worker rollback affects the whole artifact. Check intervening releases before using it. Reconcile source and deployment, then check a fresh session and a previously installed shell. See [operations](../DEPLOYMENT.md).
