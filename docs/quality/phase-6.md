# Phase 6 · Home release · 23 December 2026

[Approved interface](https://github.com/CryptoArenaFun/WebSite/pull/125) · [Figma handoff](https://www.figma.com/design/5rKwp9vnJOHsIlN0QMfWwU/CryptoArena?node-id=191-2009) · [Build ownership](../DECISIONS/0004-home-snapshot.md)

Historical record. For the current home promotion see [27 December](home-143.md).

## Release boundary

The production snapshot contains the approved Arena, account, entry flow and feedback styles. Production keeps its home-scoped service worker, wallet return, invitation URL and browser keys. The old home, approved preview and unrelated routes are preserved at [fb2b60c](https://github.com/CryptoArenaFun/WebSite/commit/fb2b60c18bd712d5d93d921aefe2760a4c971c36). The practice ledger remains local. Wallet reads and simulated approval are separate flows.

## Evidence from the release build

| Check | Observation |
| --- | --- |
| Full build | Node 24, 106 passing Node tests, TypeScript, Vite, 196 protected files, home identity and preview assertions. Two existing hook dependency warnings for dismiss remain in the legacy recent-round views. |
| Source and artifact scope | The original digest was verified before promotion. The new digest was set after inspecting the file diff. Only root HTML, root worker and its asset bundles changed. The previous and candidate versioned apps, historical targets and effects output matched byte for byte. |
| Browser matrix | Chromium, Firefox and WebKit at 320, 390, 768, 960, 1440 and 1920 CSS px. Confirmed one practice entry, locked amount, navigated all four tabs and opened the preview in the same tab. No horizontal document overflow, page exceptions or inherited reservation. |
| Rendering | Compared all four account tabs between home and preview at 390, 959 and 1440 px using the same sample clock. Identical pixels after masking timers and checking the deployment-specific invitation link separately. |
| Touch and navigation | 24 repetitions each of browser Back, in-app Back and swipe return with an immediate row tap. All 72 opened the intended item. Verified all six isolated highlights, the shared-row control, header Close text and notice dismissal. |
| Practice and account | Exercised 14 paths each at 390 and 1440 px, including referral directory, payout selection, claim outcomes, verification, XP, simulated approval, cancellation, failure, retry and entry details. Used simulated exchange data and an injected provider fixture. |
| Cache upgrade | Installed the previous worker, served the new build on the same origin and closed old clients. Only the new home cache remained after activation. The offline shell reopened with the new entry bundle. Live prices still require connectivity. |
| Resource sample | Initial HTML-linked assets totaled 210,839 gzip bytes versus 203,783 previously. Chromium reported about 6.8 MB of used JS heap after the sample tab tour. Local measurements exclude production latency and real wallet pairing. |

Use [the acceptance matrix](checks.md) for reproduction. Emulated viewport checks do not certify physical Android or iOS wallet handoffs. Test OS return behavior with installed wallets separately. No signature, payment or production trading was tested.

## Recovery

Revert the Phase 6 promotion as one reviewed change including the old digest, or restore a verified prior deployment. The backup branch is `backup/pre-phase6-home-2026-12-23-fb2b60c`. Check the root canonical, manifest, shell, invitation path and preview isolation again. Wait until old tabs close before checking the active worker. The editable design backup is [page 186:1909](https://www.figma.com/design/5rKwp9vnJOHsIlN0QMfWwU/CryptoArena?node-id=186-1909), with full-file version `2435997428643841481`.
