# Arena preview · phase 2

The root retains the approved #125 layout with the #127 first-tap behavior under `home-ui/`, including its own Arena entry. See the [Phase 6 release record](../docs/quality/phase-6.md). The preview owns its [Arena entry](arena/main.tsx), [account](account.js), [entry flow](entry.js) and [practice book](market.js). Shared styles, chart helpers and wallet discovery are read-only dependencies for preview development. If a change needs a different shared implementation, provide a preview-specific module.

- `npm run dev:ver02` serves the preview.
- `npm run build:ver02` clears and rebuilds only `dist/ver02/`.
- `npm run check` builds the full hosting artifact and checks the protected output against Phase 6. [The release guard](../qa/protected-output.mjs) covers paths and bytes for every file outside `dist/ver02/` and `dist/effects/`. A mismatch stops the build. Investigate it before publishing. Changing the protected baseline or promoting a preview requires explicit approval.
- The Cloudflare project serves one artifact. Check served HTML, scripts, styles, manifests and worker scope at the root and versioned URLs after release.

## First tap after a swipe

The mobile pager takes ownership of a single horizontal drag only after direction lock. Browser scrolling, zoom and cancellation remain available. On a committed tab change or a return inside the account, the destination becomes live as it slides into place. The departing pane is inert. Back to Arena keeps the mounted chart and its existing scroll handoff. Copy, share, wallet and approval controls still require native activation.

Run `npm run build:ver02`, then `node --test ver02/listInput.test.mjs` and `node ver02/firstTap.qa.mjs`. Append `--home` to the browser command to check the production build and its invitation path. The browser check requires Playwright 1.48+ and Chromium, as a separate QA dependency. Set `CHROMIUM_PATH` to use an installed Chromium executable. It serves the local build in memory, supplies price fixtures and counts clipboard writes inside the test page.

On Android and iOS, use the [sample account](https://cryptoarena.fun/ver02/?preview=1). Swipe quickly from Rounds to Referrals and tap Copy link once as soon as it is visible. Paste into a blank field and check the preview URL and referral ID. Repeat after returning from My Referrals and inside Share & QR. Check filters, search, alerts and the chart after Back. A canceled swipe or vertical scroll must never copy, navigate or open a sheet. Repeat with reduced motion, then check mouse and keyboard on desktop.

## Review on phone and desktop

The test route is [Arena practice](https://cryptoarena.fun/ver02/?practice=1). The connected address and public balances remain read-only. Practice confirmation uses only a local record in the current tab. The wallet preview never requests a signature or transfer.

| Action | Expected outcome |
| --- | --- |
| Open wallet, alerts and preferences | Connection or account opens according to mode. Changing alert categories affects the sample list. Close and Back return to the previous view. |
| Tap chart, help, estimates, pool, history | Toggle the ten-second view, review explanations or inspect a candle. Closing a detail returns to the list or Arena. |
| Choose Up or Down, use a preset or type an amount | Preserve the direction and amount through review. Reject nonpositive, excessive or over-precise practice inputs. |
| Predict, then Use practice USDT | Review the local slot, round number, selection, amount and payout. Cancel returns to the Arena. Confirm reserves the entry once and locks the input. |
| Preview wallet approval | Approve sample shows pending then returns to the Arena. Reject keeps the balance available for review. Close or Back while pending invalidates the request. |
| Try other outcomes | Simulate failure and retry. Simulate cancellation after entry and verify an immediate full refund, zero P/L and no duplicate claim, including after reload. |
| [One-sided pool](https://cryptoarena.fun/ver02/?pool=awaiting) | Stop before reserving funds. |
| Lose connectivity, change accounts or cross the deadline during approval | No debit. Retry reviews the same round. A closed window requires a new selection. |
| Follow a recorded round | View entry opens details. Queued becomes Live then Settling. A missing closing candle stays pending. Compare a final candle with Binance. |
| View outcome | A loss has no payout. A win or tie opens a payout or refund review. Interrupted claims leave the selected rewards available. Claiming twice is blocked. |

Automatic cancellation refunds in this preview are a simulation choice. Production economics, oracle rules, signing, settlement and transaction receipts remain outside phase 2.

## Adaptive viewport preview

### Mobile parity with the root

Below 520 CSS px the resting Arena inherits the root typography, row heights and spacing. Transparent hit regions keep the compact links usable. The wallet title and Close stay pinned on scroll without displacing search. The keyboard can still move a focused field into the visual viewport.

In portrait, measure the unscrolled Amount field against the dock. When less than 6 px remain, tighten gaps before reducing chart height. The existing tablet sizing and the 960 px two-column breakpoint are unchanged.

Run the checks below against a full build. The browser test compares the root and preview at the same size and in the same wallet state. Include 393×739 with the bottom bar visible and ensure the payout card clears the dock. Compare again after opening and closing Amount, scrolling the wallet list and dismissing search.

To roll back, revert this change as one commit and run the release guard. The preview baseline is [#131](https://github.com/CryptoArenaFun/WebSite/commit/a60782c853ee4c658ab58f56859d39d0eecf3c21). No stored state changes.

### First click in the two-column amount editor

The [preview picker](arena/useAmountPicker.ts) is isolated from the shared hook at [#130](https://github.com/CryptoArenaFun/WebSite/commit/998f8a44c3678752c1c70b8f08ae8c3d8c1e5f69). Revert the amount editor fix as one commit to return to that revision. No data migration is needed.

Opening the picker on focus can move the input before release. A click on the shared control still belongs to the editor. Outside buttons retain their native click. Only the mouse focus transfer is canceled, so WebKit can deliver a touch click and the chosen action runs once.

Run the browser checks below. At 1440×900 with a mouse and 1180×820 with touch, press the center of Amount once and type a decimal without refocusing. Check that Close preserves the value. Reopen, select Down once, and verify that the direction changes and the editor closes. Open via the Amount label and press Escape. Retest the short phone viewports after any change to the picker.

### Short portrait and keyboard clearance

The rollback point for this follow-up is [c786215](https://github.com/CryptoArenaFun/WebSite/commit/c7862150bbd49f69b6057b8a367916e80b3f5e2d). Revert the follow-up squash commit and run the checks below. No persisted data or shared UI components changed.

- In portrait windows below 600 CSS px wide, compare the unscrolled amount field with the space above the fixed action. Only a collision shortens the chart. The axes follow the canvas and crowded price ticks yield to the live badge. Below 64 px of available chart height, the action scrolls with the content.
- When the amount picker reports a tight visual viewport, place Close alongside both labels and reduce vertical padding. The field, Close and percentage buttons retain their 44, 44 and 40 px heights.
- Recheck 360×540, 375×525 and 375×548 with browser controls expanded. Tap the bottom of Amount, enter a decimal value, then dismiss the keyboard. Repeat at 270 px of available height with both an overlay and a resizing keyboard. Verify the complete payout card, return position and original spacing at 375×667 and larger heights. The automated test models viewport events. Also check the native bars and keyboards on physical devices.

### Original adaptive release

This release is confined to the versioned preview. The previous revision is [e332f24](https://github.com/CryptoArenaFun/WebSite/commit/e332f248c24ec5fc8108ca271923d0ccb6df93fa). To undo this release, revert its squash commit in a new branch, run the release guard and deploy through the normal build. No storage migration is required.

| Surface | Behavior |
| --- | --- |
| Portrait phone | Retain the approved portrait chart and fixed action. Compact the spaces and choice row on short viewports. The lower cards remain scrollable. |
| Landscape phone | Offer portrait orientation once per rotation. The user can continue horizontally. The hint never requests orientation lock or interrupts a focused editor or open approval. |
| Tablet and desktop | Choose layout by available CSS width. Below 960 px the Arena is a centered column. From 960 px, market data and recent rounds appear beside the entry form. Pool details start folded for wide windows and respect an explicit toggle. The account keeps its desktop sidebar. |
| Keyboard | Use visual viewport dimensions for account fields and wallet search. Keep the existing amount picker in control of its own scrolling. Hide the mobile return bar during account text entry. |
| Account presses | Keep scale, ripple and native click handling. Avoid interpolating brightness when a press opens a sheet. The original filter transition triggered repeated failures in headless WebKit. |

Run the following checks after building. The browser checks use the separate Playwright installation described above. An optional CHROMIUM_PATH, WEBKIT_PATH or FIREFOX_PATH selects a compatible executable.

```sh
npm run check
node --test ver02/listInput.test.mjs
node ver02/firstTap.qa.mjs
node ver02/viewport.qa.mjs chromium
node ver02/viewport.qa.mjs webkit
node ver02/viewport.qa.mjs firefox
```

The test supplies deterministic candles and blocks external connections. Verify Safari and Chrome with their real software keyboards, collapsing browser bars, native wallet handoff and device rotation before promoting a preview to the root.

Device time is used for display and inclusive calendar filters only. Exchange timestamps and candle links stay absolute. Check Local against UTC in Verify on Binance. Run `node --test ver02/localTime.test.mjs` for midnight and DST cases.
