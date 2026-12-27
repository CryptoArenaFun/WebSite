# Changelog

[Engineering handbook](docs/README.md) · [Full history](https://github.com/CryptoArenaFun/WebSite/commits/main/)

## Home and preview parity · 27 December 2026

- Promote the full ver02 snapshot through #143 to the independent home build. Keep root metadata, referrals, wallet return, sessions and caches scoped to the production URL.
- Include viewport and amount editing fixes, chart labels, local time and date filters, current-round navigation, softer edge lighting, immediate practice confirmation, Back and Forward restoration and feed recovery.
- Add a [user guide](docs/product/guide.md), [design updates](docs/design/catalog.md) and [verification and rollback record](docs/quality/home-143.md).

## Account input · 25 December 2026

- Promote the [tested first-tap behavior](https://github.com/CryptoArenaFun/WebSite/pull/127) to the root. Keep the existing account layout, scroll restoration, wallet flow and production referral URLs.
- Extend the [browser check](ver02/firstTap.qa.mjs) to cover the home build with `--home`. See [UI-05](docs/quality/checks.md) for reproduction.
- For rollback, revert the promotion together with its protected output digest. The [pre-release snapshot](https://github.com/CryptoArenaFun/WebSite/commit/1d49d29a426bd3dcb1402ff3ab03aaef52456239) preserves the previous root and the fixed preview.

## Phase 6 · 23 December 2026

- Promote the [PR #125](https://github.com/CryptoArenaFun/WebSite/pull/125) Arena and account snapshot into `home-ui/`. Preserve production identity, returning sessions and the existing preview routes.
- Include practice approval scenarios, automatic sample refunds, Glide tabs, row highlights, Close label feedback and Arena Classic notices.
- Check the home URL, storage keys, service worker and wallet prefix on each build. [Verification and recovery](docs/quality/phase-6.md).

## Wallet appearance · 21 December 2026

Restored the ver01 header wallet button on the Arena and account screens, including Inter, icon gaps and button dimensions. Wide mobile addresses can use the side insets. Tap feedback and wallet actions are unchanged.

## Wallet feedback · 21 December 2026

The connected wallet button on the Arena now shows the account panel's existing tap feedback before navigation. Reduced motion uses a brief color change. Wallet connection requests retain their original timing.

## Account interactions · 20 December 2026

Open wins or losses for the selected period, retry exchange time on an initial failure, and retain the selected referral when clearing search filters. Connected wallet labels keep both ends visible and the desktop sheet follows balance updates. See the [account checks](docs/ACCOUNT-REVIEW.md).

## Documentation · 20 December 2026

Established a root guide, design-to-code register, verification matrix and decision log. Separated earlier experiments from the approved interface. No runtime or deployment configuration changes.

## Root release · [#95](https://github.com/CryptoArenaFun/WebSite/pull/95)

Promoted ver02 to `/` with root metadata, app return URLs, referral links and isolated practice, navigation and cache state. Retained both versioned paths.

## Visual baseline · [#94](https://github.com/CryptoArenaFun/WebSite/pull/94)

Moved the mobile date picker into the history card and aligned both selectors at 118 × 42 CSS pixels.

## Desktop account · [#90](https://github.com/CryptoArenaFun/WebSite/pull/90)–[#93](https://github.com/CryptoArenaFun/WebSite/pull/93)

Aligned the sidebar and cards, stabilized list scrolling and tall-screen height, and grouped filters and actions inside desktop cards. See [#91](https://github.com/CryptoArenaFun/WebSite/pull/91) and [#92](https://github.com/CryptoArenaFun/WebSite/pull/92) for sizing and scrolling.

## Versioned account · [#88](https://github.com/CryptoArenaFun/WebSite/pull/88) and [#89](https://github.com/CryptoArenaFun/WebSite/pull/89)

Introduced the optimized preview and preserved first taps during navigation and market refresh.

## Earlier milestones

- [#80](https://github.com/CryptoArenaFun/WebSite/pull/80) refined candle ordering and Rounds navigation.
- [#65](https://github.com/CryptoArenaFun/WebSite/pull/65) used Binance Spot candles for practice settlement.
- [#58](https://github.com/CryptoArenaFun/WebSite/pull/58) introduced the isolated account preview.
- [#44](https://github.com/CryptoArenaFun/WebSite/pull/44) scoped wallet connections and public balances to BNB Smart Chain.
- Initial public preview frontend and Cloudflare deployment configuration.
