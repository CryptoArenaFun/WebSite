# Wallet integration

[Handbook](../README.md) · [Storage keys](../ARCHITECTURE.md) · [Security](../SECURITY.md)

## Returning to the account

Back should close the open picker before leaving the underlying step. Check Escape and the on-screen Close action too. Returning from a wallet can also wake a suspended chart. Verify chain and balances independently of market freshness. Home returns to the root and preview to its own path. [State isolation](../ARCHITECTURE.md#state-isolation) lists both prefixes. Practice approval is a separate simulation.

## Connection lifecycle

1. The [account adapter](../../home-ui/Wallet.jsx) opens the shared [picker](../../test/WalletButton.tsx). The [warmup](../../src/fast/feedback.ts) can load relay and QR modules on user intent. Pairing requires an explicit action.
2. [Injected providers](../../test/providers.ts) use EIP-6963 discovery and EIP-1193 requests. The client requests accounts, reads the chain and can request a switch to BNB Smart Chain. A valid session requires chain 56 and a 20-byte hex address.
3. [WalletConnect](../../test/relay.ts) supplies the [directory namespace](../../test/directory.ts) as an optional namespace with `eip155:56`, account and chain events, and an empty methods list. The session must yield a supported account. A connection is insufficient to authenticate ownership.
4. App pairing supplies a universal return URL. QR pairing may involve a second device and omits the redirect. [Return metadata](../../test/return.ts) and session prefixes depend on the target build. The wallet and OS control whether the browser reopens automatically.
5. The adapter sends the address and formatted funds to the account panel. Account changes invalidate previous wallet views. Disconnect, unsupported network changes, expired sessions and rejected pairing must leave the user able to retry.

## Balance reads

[balance.ts](../../test/balance.ts) batches three public RPC methods. It verifies `eth_chainId = 0x38`, reads native BNB with `eth_getBalance` and uses `eth_call` for USDT `balanceOf` at the contract configured in that module. The method prefix is part of the JSON-RPC interface. The requested network is BNB Smart Chain.

The reader checks the response IDs and hex shapes, uses bigint base units with 18 decimals, tries two endpoints with a 10-second timeout each and refreshes every 30 seconds while visible. A new address cancels the previous read. The account adapter formats up to eight BNB and six USDT decimal places. A missing read must remain distinguishable from a zero balance.

## Review scenarios

| Action | Expected result |
| --- | --- |
| Connect on another network | Switch to chain 56 or show a recoverable failure. Never label an unsupported balance as BNB. |
| Scan a QR from a different device | The initiating browser retains the account context. No forced redirect on the scanner. |
| Return from a mobile wallet | Resume the initiating deployment. Test manual app switching when the wallet ignores the return link. |
| Change account mid-read | Suppress stale funds and load the replacement address. |
| Disconnect or lose the session | Clear the connection UI. Confirm the preview fixtures remain separate. |
| Inspect a sample claim | No signature or transaction request. The simulated BNB fee is illustrative. |

For a support report include OS, browser, wallet version, deployment path and the last visible step. Redact addresses and never attach a pairing QR, URI, session topic or recovery phrase.
