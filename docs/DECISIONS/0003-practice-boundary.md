# ADR 0003 · Read-only data and a local practice book

**Status** · Implemented for the interface milestone, recorded 20 December 2026  
[Decision log](README.md) · [Market model](../LIVE_MARKET_DATA.md) · [Wallet integration](../engineering/wallet.md)

## Context

The interface needs realistic prices, examples of a populated account and a way to inspect balances without requiring a transfer.

## Decision

Use a synchronized Spot clock and closed BTCUSDT candles for practice outcomes. Keep picks, claim records, sample referrals and XP under browser control. Read BNB Smart Chain balances through a separate adapter. Preserve unavailable personal-account states when real history is absent.

## Consequences

The same candle can be checked independently on Binance. A browser record can be modified or discarded. It cannot authorize withdrawals, prove ownership or settle a financial obligation. Practice fee percentages, network fee labels, level thresholds and example commissions remain simulation inputs. A future transaction system requires separate decisions and review.
