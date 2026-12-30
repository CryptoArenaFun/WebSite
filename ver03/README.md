# CryptoArena desktop preview

The Vite target `ver03` serves [/ver03/](https://cryptoarena.fun/ver03/) and the [practice account](https://cryptoarena.fun/ver03/?preview=1). It builds into `dist/ver03/`. The page shares the approved interaction primitives, phone styles and current quote safeguards from the #145 preview. The homepage retains its pinned sources. Keep the release guard and compare all older bundles whenever build configuration changes.

## Layout and interactions

- Below 960 CSS pixels the existing phone layout and in-page pool section remain.
- Every desktop viewport from 960 CSS pixels uses the same workspace, including browsers requesting a 980 px desktop site. The chart and prediction columns use compact spacing up to 1099 px. The amount editor grows in normal flow. Pool details open in the native modal layer. The chart and zoom button share the ten-second view and retry logic.
- On tall desktops (height at least 1170 px and aspect ratio at most 9:10), the full-width chart sits above recent rounds and the entry form. Account navigation runs across the top. Rounds and XP start with up to 24 rows and retain Show More.
- The account uses the same header and content margins as the Arena. Balance and claimable amounts remain separate. Period filters affect results, never the wallet balance. Referral earnings, round outcomes and XP retain their individual actions.
- At 1280 px and above a history row opens an inspection panel. The dedicated detail action opens the complete record. Back restores list state. Narrower screens go directly to the record.
- Completed-round mini charts use the Binance Spot one-minute close sequence plus the opening price. Only a sequence matching the verified 15-minute endpoints can appear. A missing sequence leaves the original OHLC evidence available. Mini charts have no settlement role.

## Adding a game or network

`catalog.ts` defines games, networks and allowed pairings. Each release selects one supported offering. The only active pair is BTC/USDT 15-minute direction on BNB Smart Chain (56). Entries, fees and payouts are simulated. No URL can select an RPC, token or signer.

1. Give each rule version and network a stable identifier. The pair scopes practice entries, account settings, navigation and history restoration. Preserve old identifiers when rolling out new rules.
2. A new game needs its own rules, time source, market validation, precision, payout/refund tests, entry and record views. The current engine explicitly expects the existing 15-minute slot.
3. A new chain needs an approved wallet adapter, asset configuration, RPC validation, balance formatting and wallet return tests. Keep chain checks in the adapter. The current wallet rejects unsupported networks.
4. Only then add the tested pair to the offering list. A future switcher must invalidate pending confirmations, stop subscriptions and mount the chosen pair in its own scope. Never reuse a quote or draft across pairs.

## Verification and rollback

Run `npm ci`, `npm run check` and the two scripts below with Playwright available. The first suite covers panel geometry, history navigation and controls. The second covers clock and market failures, local times, prices, practice confirmations and wallet-modal history. Both use local fixtures. Repeat for firefox and webkit. Optional `SCREEN_DIR` enables local screen captures for the desktop suite.

```sh
node ver03/desktop.qa.mjs chromium
node ver03/reliability.qa.mjs chromium
```

For isolated development use `npm run dev:ver03` or `npm run build:ver03`. To withdraw this preview, revert its introducing commit in a new change, rebuild and verify the prior routes. Preserve later releases and never promote this design to the homepage implicitly.
