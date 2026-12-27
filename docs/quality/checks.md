# Verification matrix

[Handbook](../README.md) · [Interface contract](../design/interface.md) · [Release procedure](../DEPLOYMENT.md)

[Account acceptance cases](../ACCOUNT-REVIEW.md) cover read-only wallets, practice history, empty states and recovery.

## Repeatable checks

From the repository root, install from the lockfile with `npm ci`. Run `npm run check`. Use `npm run preview` to inspect the built site. Development mode alone does not exercise all output transforms.

| Command | Coverage | Limit |
| --- | --- | --- |
| `npm run lint` | ESLint rules in [eslint.config.js](../../eslint.config.js) | Warnings can remain on a passing run. |
| `npm test` | Node tests under [tests](../../tests), including clocks, gestures, practice settlement, account navigation, list input and wallet handling | Browser mocks and fixtures cannot prove physical wallet return. |
| `npm run build` | TypeScript project build and all Vite targets | A successful build alone cannot verify the served route. |
| `node ver02/firstTap.qa.mjs --home` | [Chromium first-tap check](../../ver02/firstTap.qa.mjs) on the built root. Omit `--home` for the preview. | Requires Playwright 1.48+ and Chromium. Uses market fixtures and an instrumented clipboard. Repeat UI-05 on physical devices. |
| `node qa/ver02.mjs` | [Preview assertions](../../qa/ver02.mjs) for both versions, manifests, scripts, assets, worker, storage, URLs and cache header | Does not exercise the final root page. Run after the full build. |

## Recheck the promoted build

[27 December release record](home-143.md). After the full build, with Playwright and its three engines installed, run the following from the repository root.

```sh
set -e
node --test ver02/listInput.test.mjs ver02/localTime.test.mjs
node ver02/firstTap.qa.mjs
node ver02/firstTap.qa.mjs --home
for engine in chromium firefox webkit
do
  node ver02/viewport.qa.mjs "$engine"
  for suite in resume reliability
  do
    node "ver02/$suite.qa.mjs" "$engine"
    node "ver02/$suite.qa.mjs" "$engine" --home
  done
done
```

Check return after backgrounding, a silent socket, offline then online and a round change. Confirm the selected practice stake exactly once, then test Back, Forward and refresh with filtered history. The deployed root and preview should have equivalent geometry and independent invitation URLs and storage keys.

**Phase 6 · 23 December 2026** · [Results and limitations](phase-6.md)

**Earlier baseline result · 20 December 2026**
Source [dbd8cab](https://github.com/CryptoArenaFun/WebSite/commit/dbd8cabf24916cbe3e14effe418b01aa1a3fe133) passed the complete check locally with Node 24.24.0, npm 11.21.3 and lockfile dependencies installed offline with lifecycle scripts disabled. All 91 tests passed. ESLint reported two existing `react-hooks/exhaustive-deps` warnings for `dismiss` in [src/home/RecentRounds.tsx](../../src/home/RecentRounds.tsx) and [test5/RecentRounds.tsx](../../test5/RecentRounds.tsx). The documentation change leaves both sources untouched.

Root output inspection also confirmed indexable HTML, canonical URL, manifest scope, home cache prefix, home storage markers, app pairing prefix and root referral URL. These are local build results. The manual scenarios below are a test plan, with no new device certification implied.

## Manual acceptance

| ID | Setup and action | Pass condition |
| --- | --- | --- |
| UI-01 | Compare 390 × 844 and 1440 × 900 with specs 01, 07, 08 and 18. Check 320, 959 and 960 px widths. | No clipped actions or horizontal document scroll. Account navigation switches once. Header controls stay aligned. |
| UI-02 | Open Rounds. Filter by status and custom dates, then search a nonexistent ID. | One mobile date selector in the list. Both selectors measure 118 × 42. The desktop toolbar stays intact. |
| UI-03 | Expand history and referral lists. Enter details, use Back and immediately tap another row during a refresh. | The list retains its place. Only the intended row opens once. Desktop sidebar and panel stay aligned. |
| UI-04 | Swipe partway, cancel, then commit a swipe. Repeat using reduced motion, vertical scrolling, keyboard controls and Close. | No overlapping panes or accidental selection. Focus and Back return to the expected view. |
| UI-05 | Swipe from Rounds to Referrals, immediately tap Copy Link and paste into a blank field. Repeat after returning from My Referrals and from Share & QR. Check desktop click, Enter and Space. | One copy per activation. The invitation starts with `https://cryptoarena.fun/?ref=` on home and `https://cryptoarena.fun/ver02/?ref=` on the preview. Vertical scrolling and canceled drags never copy. |
| MKT-01 | Compare the current chart to recent rounds, lose network, restore it, then cross a quarter-hour boundary. | Provisional data cannot finalize a result. The next valid closed candle matches its UTC interval. |
| PR-01 | Open `/?practice=1`. Review, cancel, then confirm a valid entry. Repeat near the cutoff. | Cancellation reserves zero. Confirmation locks the stake once. A late or duplicate entry fails. |
| PR-02 | Open `/?practice=1&pool=awaiting` and attempt an entry. | The pool check stops the entry. No practice funds are reserved. |
| PR-03 | Inspect win, loss and tie details and compare the Binance candle. Complete one available claim. | The OHLC ordering follows spec. A refund returns principal. Reopening claims cannot pay the same item twice. |
| ACC-01 | Filter Overview, directory and earnings. Save an alias. Inspect XP activity, then reload. | Earnings exclude pending rewards. Search finds the alias when local storage is enabled. XP and commission stay distinct. |
| WAL-01 | Test injected wallet, QR, mobile app, rejection, wrong chain, stale response and disconnect. | Match the [wallet matrix](../engineering/wallet.md). Never use a real payment to verify the sample. |
| ISO-01 | Visit `/`, `/ver01/` and `/ver02/` in one browser. Compare history, preferences, manifest, app return and invitation URLs. | Each build retains its own scope. The root links to the root. |

For defects provide the revision, pathname, viewport, input method, UTC interval when relevant, reproducible steps and redacted evidence. Use the same sample state and fixed clock for geometry comparisons. Exclude changing prices and IDs from pixel comparisons.
