# Milestone status and open questions

[Handbook](README.md) · [Product scope](product/scope.md) · [Decision log](DECISIONS/README.md)

## Phase 6 · 23 December 2026

The approved [PR #125](https://github.com/CryptoArenaFun/WebSite/pull/125) interface is pinned at the root. [Release evidence](quality/phase-6.md) records the browser matrix and device limits. [Interaction handoff](https://www.figma.com/design/5rKwp9vnJOHsIlN0QMfWwU/CryptoArena?node-id=191-2009) covers practice approval and press feedback. The next planning milestone is agreement on round rules and economics before contract development. No token transfers or network claims are enabled.

## Accepted interface milestone · 20 December 2026

| Area | Evidence | Boundary |
| --- | --- | --- |
| Mobile and desktop | [Design register](design/catalog.md), [#94](https://github.com/CryptoArenaFun/WebSite/pull/94), [#95](https://github.com/CryptoArenaFun/WebSite/pull/95) | Approved presentation with separate preview routes |
| Market and practice | [Round model](LIVE_MARKET_DATA.md) | Public Spot data and simulated outcomes |
| Wallet | [BNB integration](engineering/wallet.md) | Connection and read-only public balances |
| Account | [Product flows](product/scope.md) | Sample history, payouts, referrals and XP |
| Engineering | [Checks](quality/checks.md) | Reproducible local checks, with device and hosting checks tracked separately |

## Reserved for planning

Round economics come first. They carry no schedule, budget, chain deployment or economics commitment.

- Which lifecycle, entry cutoff, pool imbalance, cancellation, refund, rounding and fee rules should apply to a real round? Who bears each network cost?
- What determines an authoritative price, finality, outage handling and dispute resolution? How should a user verify independent entry and settlement records?
- Which records belong on-chain, which can be derived from events, and which may remain local? How will history remain fast and recover after an indexing gap?
- What defines a referral, eligibility, attribution, abuse controls, privacy, nickname ownership and XP progression? Which sample values should change?
- What device support, accessibility checks, independent security review, legal review and operational evidence are required before enabling transactions?

The current interface remains the baseline while these questions await separate decisions.
