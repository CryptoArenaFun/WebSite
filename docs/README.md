# Engineering handbook

[Repository home](../README.md) · [Release history](../CHANGELOG.md) · [Contributing](../CONTRIBUTING.md)

**Home · 27 December 2026** · [User guide](product/guide.md) · [Promotion and rollback](quality/home-143.md) · [Previous release](quality/phase-6.md) · [Source isolation](DECISIONS/0004-home-snapshot.md)

**Earlier baseline** · [Root release #95](https://github.com/CryptoArenaFun/WebSite/pull/95) · [Visual reference #94](https://github.com/CryptoArenaFun/WebSite/pull/94) · Reviewed 20 December 2026

| Area | Document | Use it to answer |
| --- | --- | --- |
| 01 · Product | [Scope and flows](product/scope.md) | Which interactions are live, simulated or unavailable? |
| 02 · Design | [Interface contract](design/interface.md) | Which measurements, labels and gestures apply? |
| | [Figma register](design/catalog.md) | Which specification, frame pair and implementation describe a state? |
| 03 · Engineering | [Architecture](ARCHITECTURE.md) | Which entry point, module and namespace own a feature? |
| | [Market data and practice](LIVE_MARKET_DATA.md) | How does a candle become a result? How is a payout calculated? |
| | [Wallet](engineering/wallet.md) | How do account discovery, pairing, return and balance reads work? |
| 04 · Assurance | [Verification matrix](quality/checks.md) | What runs automatically and what needs a device or visual review? |
| | [Security and data handling](SECURITY.md) | Which inputs and records can be trusted? |
| 05 · Operations | [Build, deployment and recovery](DEPLOYMENT.md) | How do we verify an output and recover a release? |
| 06 · Decisions | [Decision records](DECISIONS/README.md) | Why does the current architecture look this way? |
| | [Unresolved scope](ROADMAP.md) | What remains for a later planning session? |
| 07 · History | [Archive index](archive/README.md) | Where are the earlier experiments, screenshots and incident records? |

## Evidence and maintenance

The source at the cited commit defines behavior. Figma’s measured frames define the visual reference. The data in a design frame is a snapshot. When these disagree, record the route, viewport, state and revision before changing either reference.

For a new visual release, update the baseline links here and in the root README, the affected product and design rows, tests, and changelog in one review. Keep existing specification numbers stable. Record a decision when the rationale or boundary changes. Preserve historical reports with their original scope.
