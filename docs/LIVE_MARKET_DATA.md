# Market data and practice settlement

[Handbook](README.md) · [Account metrics](product/scope.md) · [Verification](quality/checks.md)

## Data paths

All market requests below refer to Binance Spot BTCUSDT. The UTC round length is 900 seconds. The chart and countdown accept seconds at some interfaces. The practice book and REST interval bounds use **milliseconds**.

| Consumer | Source | Handling |
| --- | --- | --- |
| [Clock](../src/home/round-clock.ts) | GET `/api/v3/time` on `data-api.binance.vision` | Estimate offset from the midpoint of the request using the monotonic clock. Tick every 250 ms, resync after 60 s, retry after 5 s and refresh on visibility or network return. |
| [Chart](../home-ui/arena/live-chart.ts) | REST klines at 1s and 15m, plus `wss://data-stream.binance.vision/ws/btcusdt@aggTrade` | Request up to 900 seconds and one round candle. The feed can report Waiting at 5 s without updates and reconnect at 10 s. Inspecting the last 10 seconds changes the viewport only. |
| [Recent rounds](../home-ui/arena/RecentRounds.tsx) | 15m klines ending before the requested boundary | Paginate completed market intervals. This list can include rounds the visitor never entered. |
| [Practice](../home-ui/market.js) | Exact 15m klines with start, inclusive end and count | Seed sample history, load opening prices and resolve manual entries. A live trade cannot finalize a result. |

## Timing and state

The [fixture clock](../ver01/sample.js) assigns round 128457 to 16 December 2026 at 12:15 UTC. The client calculates `128457 + floor((timeMs - anchorMs) / 900000)`. This identifier belongs to the preview.

| State | Entry condition | Exit condition |
| --- | --- | --- |
| Queued | Next slot, before its start. Validate a unique entry, side, integer cents, sufficient balance, ready book and fresh exchange offset. | Exchange time reaches the start. |
| Live | Start inclusive until end exclusive. The opening quote and provisional price can arrive asynchronously. | End of the 900,000 ms slot. |
| Settling | The interval ended. Reserve at least 3 seconds for candle completion. | A valid matching candle arrives while the clock is fresh. Failure leaves the round unresolved. |
| Won / Lost / Tied | Compare close with open, then compare direction with the user pick. Equal prices tie. | A win or tie can be claimed once. Loss has zero payout. |

Clock freshness for practice is under 120 seconds since offset synchronization. Seeding and settlement use a 30-second failure retry delay. Manual refresh clears the backoff. The fetch timeout is 10 seconds. Validate the returned count, exact start and end, finite positive OHLC values, high at least max(open, close), and low at most min(open, close).

The initial sample contains **248** historical candles. Sides and stakes are generated. The first historical cutoff is retained within the tab. Manual entries and claims are restored from session storage with validation. Live updates do not manufacture a new history of bets.

## Worked example

The funded sample starts with 475 USDT Up and 500 USDT Down. Calculations use integer cents. Let `e` be the stake, `T = 97500 + e`, and `W = (Up ? 47500 : 50000) + e` for the chosen side. The winning payout is `max(e, round(e × T × 95 / (W × 100)))`. The 95% multiplier reflects the displayed 5% practice fee.

For **25 USDT Up**, the total is 1,000 USDT and the chosen pool is 500 USDT.

| Result | Payout including stake | Round profit/loss | After claim |
| --- | ---: | ---: | --- |
| Up wins | 47.50 | +22.50 | Paid |
| Down wins | 0.00 | −25.00 | No claim |
| Tie | 25.00 | 0.00 | Refunded |

A confirmed entry reserves the stake. On claim, the book checks selection uniqueness, previous claims and exact amounts. Referral rewards have a separate grouped sample item. A claim releases the eligible amount to the practice balance and leaves profit unchanged. A blocked one-sided entry reserves nothing. In the canceled-round scenario after entry, the book marks the amount Refunded with zero profit and no claim. The reservation cannot be replayed after reload.

## Time display and resuming a tab

[Local time](../home-ui/localTime.ts) formats chart ticks, detail intervals and inclusive calendar filters in the device zone. A calendar day can last 23 or 25 hours. Detail shows both offsets when they differ. The exchange clock, IDs, 900-second boundaries and comparison API use absolute timestamps.

The [chart controller](../home-ui/arena/live-chart.ts) watches visibility, page restore, focus, resume and network changes. A previously live frame can be stale. On return, reuse a fresh connection, avoid concurrent bootstraps and replace stale feeds. The watchdog handles silent streams and stalled requests. The last curve stays visible during recovery. Ignore obsolete callbacks and late trades. Resume display with recent data and the official opening price for the correct interval.

## Reproduce a price comparison

In Round Details open **Verify on Binance** and read `startTime` from **View exact candle data** as `t`. Query the [Spot API](https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=15m&startTime=1797423300000&endTime=1797424199999&limit=1) with `symbol=BTCUSDT`, `interval=15m`, `startTime=t`, `endTime=t+899999` and `limit=1`. The link uses the anchor interval. Compare fields 0 through 6 for start, open, high, low, close, volume and end. Use the raw returned prices for comparison. The displayed change is close minus open. A market candle cannot establish wallet ownership or payment.
