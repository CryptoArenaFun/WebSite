# Product scope and user flows

[Handbook](../README.md) · [Design register](../design/catalog.md) · [Open questions](../ROADMAP.md)

The approved interface supports a guest, a connected wallet and a sample account. The same browser may hold both a wallet connection and practice activity. The active mode determines which balances and actions are displayed.

| Surface | Guest or connected wallet | Sample account |
| --- | --- | --- |
| Arena | BTC/USDT, current chart, recent candles, next-round estimate and wallet entry point | Practice amount, confirmation and reserved entry |
| Overview | Wallet status, balances when connected, unavailable personal metrics | Practice balance, claimable amounts, period totals and shortcuts |
| Rounds | Current market context, personal history unavailable | Current card, history, filters, individual result and verification |
| Referrals | Personal invitation and earnings unavailable | Example invitation, directory, aliases, detail and earnings |
| XP | Personal tracking unavailable | Activity, rules, progress and level history |
| Payouts | No real claims | Selection, review, simulated approval, outcome and claim history |

[Step-by-step guide](guide.md) · [Return to the browser](guide.md#returning-to-the-browser)

## Follow one entry

1. Open [the sample account](https://cryptoarena.fun/?preview=1). Wait for market history, then start or resume practice. The current chart and the next entry refer to different intervals.
2. Select Up or Down and a positive amount in USDT. Review the round ID, local time window, direction, stake and possible payout. Canceling leaves the practice balance intact.
3. Confirm once while the window is open. Check the acknowledgment and round number. The Arena stays visible. The confirmed direction and amount replace the editable selection. Open **View entry** to inspect the reservation.
4. In **Rounds**, follow Queued → Live → Settling. A closed candle resolves to Won, Lost or Tied. A delayed response leaves settlement pending.
5. In Round Details, compare the entry record with the settlement record. Use **Verify on Binance** to compare the matching 15-minute Spot candle. The candle verifies a price interval only.
6. For a win or tie, inspect the payout or refund, review the selected amounts and complete the simulated claim. A loss has no claimable amount. Claiming changes the available balance without adding the same earnings again.

## Practice approval

**Preview wallet approval** opens a simulated request. Rejecting, closing while pending, losing connectivity or changing accounts leaves the stake unreserved. An entry canceled after acceptance is automatically refunded once. The sample transaction and cancellation paths are available under **Try other outcomes**. See [entry states](../../home-ui/entry.js).

## Read the account correctly

| Metric | Definition in the sample |
| --- | --- |
| Round profit/loss | Payout including returned stake minus entry. A tie yields zero. |
| Win rate | Wins divided by wins plus losses. Ties and unresolved rounds are excluded. |
| Referral earnings | Non-pending commissions in the selected period. A pending reward is shown separately. |
| Total profit/loss | Round profit/loss plus referral earnings before network fees. |
| Claimable balance | Outstanding payouts, refunds and eligible referral amounts. Returned principal can make this larger than profit. |
| XP | 25 for a settled non-tie, zero for a refund and 50 per sample confirmed invitation. Level is the whole number of 1,000-point blocks. |

[Sample fixtures](../../ver01/sample.js) create 3,564 directory rows, including 64 pending invitations. The example commission detail uses 1%. The sample BNB display starts at 0.0374 and decreases by 0.00001 per recorded claim. A private alias is stored on the current browser. No real referral graph, ownership claim or reward entitlement follows from these records.

See [account rendering and actions](../../home-ui/account.js), [market arithmetic](../LIVE_MARKET_DATA.md) and [wallet behavior](../engineering/wallet.md).
