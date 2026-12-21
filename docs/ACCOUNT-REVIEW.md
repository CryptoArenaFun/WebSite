# Account UI acceptance review

Reviewed 20 December 2026 against the root and ver02 account implementation from [PR #95](https://github.com/CryptoArenaFun/WebSite/pull/95). The product plan calls this account design milestone phase one. It covers the interface and practice flows. Protocol decisions and live settlement have separate acceptance criteria.

## Entry and data states

| Context | Expected behavior | How to check |
| --- | --- | --- |
| Guest | Connect Wallet opens the BNB Smart Chain picker. No previous address is visible. | Open the Arena in a fresh browser session. |
| Connected | The wallet chip opens Overview. The short address retains both ends. Balance requests have loading, retry and read-only states. | With a test provider, block both balance endpoints, restore them and choose Retry. Switch accounts, disconnect and check forward navigation. |
| History unavailable | All four tabs keep unknown values separate from zero and sample history. | Inspect the tabs before choosing Explore with sample data. |
| Preview | Sample funds and referral records remain separate from the connected wallet. | Open the site with `?preview=1`. Switch from the connected account to the sample and back. |
| Exchange outage | Results wait for exchange time, then validated candles. Retry reuses the clock request guard. | Fail the initial time request, retry, fail the 248-candle request and retry again. Check for no invented results. |
| Empty results | An unmatched search offers Clear filters. A pending referral without commissions displays No rewards yet. A fully claimed practice balance displays All caught up. | Search for an absent ID, inspect a pending referral and approve a sample claim. |

A newly connected wallet has **unavailable** history until a personal data source exists. Only a successful query returning no records can establish an empty real account. A zero wallet balance alone cannot establish that state.

## Navigation checks

1. Select a period in Overview and open either outcome count. Verify the period and Won or Lost filter. Open a row, inspect Entry, Settlement and Verify on Binance, then return to the same filtered list. Back to Arena returns to the game.
2. Open Referrals, search for Mina, and open her earnings. Search for an absent record. Clear filters must preserve Mina. Only Clear wallet expands the ledger to all wallets.
3. Open XP, inspect an activity and level progress, then return to Overview. Reject a sample claim, review it again, and approve the simulation. Check the empty balance and claim history.
4. On mobile, swipe from Overview to Rounds. Confirm that the date and status controls both measure 118 × 42 CSS pixels. On desktop check that the sidebar and panel stay aligned and the open wallet sheet refreshes on balance changes.

## Evidence and boundaries

- Run `npm ci` and `npm run check`. The review build passed 96 tests, lint, type checking, builds and the preview isolation check. The clock and account regression tests are in [chart-motion.test.cjs](../tests/chart-motion.test.cjs) and [account-flows.test.cjs](../tests/account-flows.test.cjs).
- Local Chromium checks used controlled exchange responses, an injected test provider and simulated BNB Smart Chain RPC responses. Full navigation ran at 390 × 844 and 1440 × 900. Layout checks covered widths 320, 360, 390, 430, 768, 960, 1280, 1440 and 1920. Address checks also covered 374, 412 and 1024.
- The [design register](design/catalog.md) maps Overview, Rounds and wallet behavior to specifications 07, 08 and 33. Inspect both viewports for initial loading, a balance error and exchange clock recovery.
- No physical wallet pairing, production balance, on-chain payment, or real affiliate attribution was used in this review. A passing practice flow cannot establish those capabilities.
