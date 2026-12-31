# ver04 performance preview

This route starts from the ver02 interface at 8d7810e. Keep the existing layout, visible motion, gesture thresholds and account actions. Its manifest, service worker cache, wallet storage, history, practice data, view preferences and sample invitations use the ver04 scope. No state migration is required.

## Rendering

- Keep receiving quotes while the account covers Arena. Skip only the covered price pulse and digit transitions. A back gesture can reveal Arena.
- A height-only phone resize leaves row observation intact. Width changes and desktop flex layout changes still trigger measurement.
- When the mobile panel is idle at the top, prepare up to two adjacent tabs, one at a time. These inert, hidden panes have zero height and no active IDs or row observers. Preparation reads local data only. Recheck freshness before revealing a pane, refresh the timer and price, and fall back to building it on demand if needed.
- Resume interrupted preparation after the account becomes visible, a modal closes, the search loses focus, a touch ends or scrolling returns to the top. A 500 ms idle timeout still checks for active gestures, scrolling, focus and hidden pages. Leaving during a drag discards that gesture, including any delayed release. Accepted visits stay in history.
- A synchronous mobile tab switch at the top retains the outgoing layer until the animation finishes. Reuse tab geometry for this handoff only. A horizontal drag reveals an inert preview with no live IDs. After synchronous navigation accepts the visit, the same pane can become interactive if the wallet, mode, practice revision, play state and round still match. Restore IDs, update live values and enroll rows for hit testing. Keep both layers in place while reading scroll state. No preview is saved in history. A new tab visit drops any unused panes.
- A canceled gesture discards the preview. A reversal uses the other destination. Missing or stale data, full-page slides, history restoration and deferred updates retain the fresh render path. During a drag, update only the two changing labels after direction lock.
- Compute local date boundaries once per filter pass. Keep the exchange clock and candle IDs unchanged.

## Verification

Run `npm run check` for the whole site. Use `npm run dev:ver04` for local work and `npm run build:ver04` to build this route alone. The following optional checks use Playwright with the built files and simulated responses.

```sh
node ver04/firstTap.qa.mjs
node ver04/resume.qa.mjs chromium
node ver04/reliability.qa.mjs chromium
node ver04/viewport.qa.mjs chromium
```

Compare the previous and current ver04 builds at the same viewport and motion preference. The first-tap suite checks idle preparation, cold swipes, pane identity, live controls, a simulated candle rollover during a swipe, cancellation, history and the DOM fallback for older browsers. Check the tab strip mid-slide, interruption by another tap, detail Back, search and Show More. With an active feed and sample history open, compare the cost of style recalculation during the same scroll gesture. Confirm that the visible price still updates on return. Compare existing output files byte for byte before releasing.
