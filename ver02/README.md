# Arena preview · phase 2

The root is pinned to the approved #125 snapshot under `home-ui/`, including its own Arena entry. See the [Phase 6 release record](../docs/quality/phase-6.md). The preview owns its [Arena entry](arena/main.tsx), [account](account.js), [entry flow](entry.js) and [practice book](market.js). Shared styles, chart helpers and wallet discovery are read-only dependencies for preview development. If a change needs a different shared implementation, provide a preview-specific module.

- `npm run dev:ver02` serves the preview.
- `npm run build:ver02` clears and rebuilds only `dist/ver02/`.
- `npm run check` builds the full hosting artifact and checks the protected output against Phase 6. [The release guard](../qa/protected-output.mjs) covers paths and bytes for every file outside `dist/ver02/` and `dist/effects/`. A mismatch stops the build. Investigate it before publishing. Changing the protected baseline or promoting a preview requires explicit approval.
- The Cloudflare project serves one artifact. Check served HTML, scripts, styles, manifests and worker scope at the root and versioned URLs after release.

## Review on phone and desktop

The test route is [Arena practice](https://cryptoarena.fun/ver02/?practice=1). The connected address and public balances remain read-only. Practice confirmation uses only a local record in the current tab. The wallet preview never requests a signature or transfer.

| Action | Expected outcome |
| --- | --- |
| Open wallet, alerts and preferences | Connection or account opens according to mode. Changing alert categories affects the sample list. Close and Back return to the previous view. |
| Tap chart, help, estimates, pool, history | Toggle the ten-second view, review explanations or inspect a candle. Closing a detail returns to the list or Arena. |
| Choose Up or Down, use a preset or type an amount | Preserve the direction and amount through review. Reject nonpositive, excessive or over-precise practice inputs. |
| Predict, then Use practice USDT | Review the UTC slot, round number, selection, amount and payout. Cancel returns to the Arena. Confirm reserves the entry once and locks the input. |
| Preview wallet approval | Approve sample shows pending then returns to the Arena. Reject keeps the balance available for review. Close or Back while pending invalidates the request. |
| Try other outcomes | Simulate failure and retry. Simulate cancellation after entry and verify an immediate full refund, zero P/L and no duplicate claim, including after reload. |
| [One-sided pool](https://cryptoarena.fun/ver02/?pool=awaiting) | Stop before reserving funds. |
| Lose connectivity, change accounts or cross the deadline during approval | No debit. Retry reviews the same round. A closed window requires a new selection. |
| Follow a recorded round | View entry opens details. Queued becomes Live then Settling. A missing closing candle stays pending. Compare a final candle with Binance. |
| View outcome | A loss has no payout. A win or tie opens a payout or refund review. Interrupted claims leave the selected rewards available. Claiming twice is blocked. |

Automatic cancellation refunds in this preview are a simulation choice. Production economics, oracle rules, signing, settlement and transaction receipts remain outside phase 2.
