# Wallet connection preview

The main build runs unchanged. A second Vite build writes only to `dist/test/`. The page in `test/main.tsx` is a test-only snapshot of the arena using shared chart modules. Keep wallet imports out of the home entry point. Run `npm run check` and `npm run preview`, then open `/test/`. Use the production origin for testing the hosted TON manifest and WalletConnect origin restrictions.

- WalletConnect Sign Client creates a fresh pairing after Connect Wallet. It requests optional account namespaces with no signing or transaction methods. Discovery uses WalletGuide. Native links carry only the pairing URI. The QR code is generated locally. A pairing link contains session material and should never appear in logs or screenshots.
- EIP-6963/EIP-1193 and Wallet Standard provide direct browser connections. Additional choices use MetaMask Connect, TON Connect and Android Solana Mobile Wallet Adapter. A wallet must implement a supported protocol. Displayed addresses are unverified and must never be treated as authentication.
- The public project ID in `test/directory.ts` belongs in the client. Limit allowed origins to `https://cryptoarena.fun` in WalletConnect Dashboard. Do not commit administrative API keys.
- Only a WalletConnect topic is saved by this page for restoration. SDKs manage their own session storage. Disconnect removes the local connection and asks the remote SDK to disconnect where supported. Extension permissions may need separate revocation in wallet settings.
- No balance reads, predictions, transfers or signatures are enabled. All balances and pools are samples.

## Release check

Compare the existing build with the new one. Only the test directory should be added. Check the home page and its linked assets after deployment. On mobile, choose a wallet in the test page and confirm the pairing in the app. On desktop, scan the QR with a supported wallet. Check address, refresh, disconnect, cancellation, and account and network changes. Never use a funded account for testing.
