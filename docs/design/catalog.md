# Figma frame register

[Handbook](../README.md) · [Interface contract](interface.md) · [Quality checks](../quality/checks.md)

## Home and ver02 · 27 December 2026

[Account navigation and time](https://www.figma.com/design/5rKwp9vnJOHsIlN0QMfWwU/CryptoArena?node-id=201-2151) · [Practice and network recovery](https://www.figma.com/design/5rKwp9vnJOHsIlN0QMfWwU/CryptoArena?node-id=201-2172) · [Release map](../quality/home-143.md)

| Supplemental state | Phone | Desktop |
| --- | --- | --- |
| Entered current round with a link to live details | [Entered card](https://www.figma.com/design/5rKwp9vnJOHsIlN0QMfWwU/CryptoArena?node-id=201-2193) | [Entered card](https://www.figma.com/design/5rKwp9vnJOHsIlN0QMfWwU/CryptoArena?node-id=201-2458) |
| Stale chart with entry disabled | [Reconnecting](https://www.figma.com/design/5rKwp9vnJOHsIlN0QMfWwU/CryptoArena?node-id=201-2688) | [Reconnecting](https://www.figma.com/design/5rKwp9vnJOHsIlN0QMfWwU/CryptoArena?node-id=201-3069) |
| Compare the UTC candle and device time | [Verify](https://www.figma.com/design/5rKwp9vnJOHsIlN0QMfWwU/CryptoArena?node-id=163-8836) | [Verify](https://www.figma.com/design/5rKwp9vnJOHsIlN0QMfWwU/CryptoArena?node-id=163-8869) |

The original screen IDs are retained. The local-time examples use UTC+00:00. Repeat the checks in a different zone and across a DST transition. Timing, recovery and browser history require the running build. Earlier release notes below describe their original capture.

## Earlier handoff

[Phase 6 interaction handoff](https://www.figma.com/design/5rKwp9vnJOHsIlN0QMfWwU/CryptoArena?node-id=191-2009) · 23 December 2026. Spec 39 retains its frame IDs and now includes Preview wallet approval. The supplementary pairs below are outside the original register.

25 December 2026 · [Account input](../quality/checks.md) · The arriving account controls accept a native tap during the glide. Frame IDs, resting layouts and visual states are unchanged.

| Added state | Mobile | Desktop |
| --- | --- | --- |
| Entry confirmed notice | 189:1911 | 189:2348 |
| Wallet simulation | 189:2235 | 189:2671 |
| Practice scenarios | 189:2257 | 189:2692 |
| Pending | 189:2270 | 189:2704 |
| Request declined | 189:2282 | 189:2715 |
| Failed | 189:2294 | 189:2725 |
| Canceled | 189:2306 | 189:2735 |
| Offline | 189:2325 | 189:2753 |
| Pool imbalance | 189:2337 | 189:2764 |
| Referral record press | 191:2039 | 191:2187 |
| Level progress press | 191:2369 | 191:2590 |
| Referred wallet press | 191:2837 | 191:2876 |

**78 specs · 23 paired views · 55 overlay patterns · 155 distinct viewport frames**

Open the project file and select **00 · Start here | CryptoArena**. On **ver02 · Product & handoff** (`159:2`), use the screen index (`167:1882`) for 01–23 and the dialog index (`167:1883`) for 24–78. Search by **Spec NN**. The IDs below come from the actual links on each specification. They identify nodes within that file. Access stays with the design team.

Spec 33 points to the Overview wallet card on mobile. That frame is already counted under 07. The desktop sheet has its own frame. Design examples of transaction and failure states describe simulated flows.

| Design resource | Node | Design resource | Node |
| --- | --- | --- | --- |
| Foundations and color | `168:4209` | Responsive construction | `168:4276` |
| Controls, cards and lists | `168:4298` | Motion and input | `168:4320` |
| Data, amounts and trust | `168:4342` | Handoff and verification | `168:4364` |
| Interface controls | `169:1880` | Icon masters | `171:1931` |

## Arena and entry

For the wallet button in specs 01 and 07, see **Header  /  Wallet states · ver01** (`185:1931`) for connected and preview examples. Use the [shared header measurements](interface.md#input-and-motion) from ver01.

[Arena](../../home-ui/arena/main.tsx) · [Amount picker](../../home-ui/arena/useAmountPicker.ts) · [Chart](../../home-ui/arena/live-chart.ts)

| Spec | State | Specification ID | Phone | Desktop |
| --- | --- | --- | --- | --- |
| 01 | BTC Up / Down | `168:1940` | `163:5463` | `163:5839` |
| 02 | Arena · Down selected | `168:2330` | `163:6214` | `163:6590` |
| 03 | Amount editor | `168:2360` | `163:7712` | `163:8119` |
| 04 | Market chart · Point inspection | `168:2390` | `163:6965` | `163:7339` |
| 05 | Practice arena | `168:2420` | `165:1560` | `165:1940` |
| 06 | Entry reserved | `168:2450` | `165:2319` | `165:2691` |

## Overview and history

For the Won and Lost shortcuts, exchange time recovery and connected balance states, see the [account review](../ACCOUNT-REVIEW.md).

[Account panel](../../home-ui/account.js) · [List input](../../home-ui/listInput.js) · [Mobile filters](../../home-ui/mobile.css)

| Spec | State | Specification ID | Phone | Desktop |
| --- | --- | --- | --- | --- |
| 07 | Account overview | `168:1910` | `163:82` | `163:268` |
| 08 | Round history | `168:1880` | `162:2` | `162:267` |
| 09 | Show More · Rounds | `168:2270` | `163:4685` | `163:5099` |
| 10 | No matching rounds | `168:2240` | `163:4216` | `163:4326` |

## Round state and payouts

[Practice book](../../home-ui/market.js) · [Round detail and claims](../../home-ui/account.js)

| Spec | State | Specification ID | Phone | Desktop |
| --- | --- | --- | --- | --- |
| 11 | Round details · Queued | `168:2480` | `165:3062` | `165:3179` |
| 12 | Round details · Live | `168:2510` | `165:3329` | `165:3446` |
| 13 | Round details · Settling | `168:2540` | `165:3596` | `165:3714` |
| 14 | Round details · Lost | `168:1970` | `163:462` | `163:608` |
| 15 | Round details · Won | `168:2000` | `163:3538` | `163:3693` |
| 16 | Round details · Tied | `168:2030` | `163:3882` | `163:4032` |
| 17 | Claim rewards | `168:2210` | `163:3292` | `163:3397` |

## Referrals, earnings and XP

[Directory](../../home-ui/directory.js) · [Sample data](../../ver01/sample.js) · [Account panel](../../home-ui/account.js)

| Spec | State | Specification ID | Phone | Desktop |
| --- | --- | --- | --- | --- |
| 18 | Invite & referrals | `168:2060` | `163:788` | `163:958` |
| 19 | My referrals | `168:2090` | `163:1520` | `163:1928` |
| 20 | Wallet search · Mina | `168:2300` | `163:4468` | `163:4557` |
| 21 | Referral details | `168:2120` | `163:1162` | `163:1323` |
| 22 | Earnings history | `168:2150` | `163:2375` | `163:2576` |
| 23 | XP & level | `168:2180` | `163:2816` | `163:3040` |

## Dates and filters

[Filters](../../home-ui/account.js) · [Desktop layout](../../home-ui/desktop.css)

| Spec | State | Specification ID | Phone | Desktop |
| --- | --- | --- | --- | --- |
| 24 | Round dates | `168:2570` | `163:8525` | `163:8551` |
| 25 | Round status | `168:2600` | `163:8576` | `163:8617` |
| 26 | Custom date range | `168:2630` | `163:8657` | `163:8675` |
| 27 | Account period | `168:3459` | `164:2683` | `164:2709` |

## Market information

[Market](../../home-ui/arena/main.tsx) · [Archive](../../home-ui/arena/RecentRounds.tsx)

| Spec | State | Specification ID | Phone | Desktop |
| --- | --- | --- | --- | --- |
| 28 | How it works | `168:3309` | `164:2195` | `164:2208` |
| 29 | Estimated payout | `168:3369` | `164:2329` | `164:2335` |
| 30 | Estimated profit | `168:3399` | `164:2341` | `164:2347` |
| 31 | Recent rounds | `168:3429` | `164:2353` | `164:2514` |

## Wallet, alerts and privacy

[Wallet picker](../../test/WalletButton.tsx) · [Panel](../../home-ui/account.js)

| Spec | State | Specification ID | Phone | Desktop |
| --- | --- | --- | --- | --- |
| 32 | Connect wallet | `168:3339` | `164:2221` | `164:2275` |
| 33 | Desktop wallet | `168:3290` | `163:82` | `164:2147` |
| 34 | Notifications | `168:3200` | `164:1974` | `164:2018` |
| 35 | Alert settings | `168:3230` | `164:2061` | `164:2087` |
| 36 | Privacy & local data | `168:3260` | `164:2112` | `164:2131` |
| 37 | Reset preferences | `168:3759` | `165:4007` | `165:4023` |

## Practice and verification

[Market validation](../../home-ui/market.js) · [Receipts and comparison](../../home-ui/account.js)

| Spec | State | Specification ID | Phone | Desktop |
| --- | --- | --- | --- | --- |
| 38 | Practice introduction | `168:3669` | `165:3865` | `165:3881` |
| 39 | Confirm practice | `168:3699` | `165:3896` | `165:3929` |
| 40 | Entry transaction | `168:2660` | `163:8692` | `163:8729` |
| 41 | Settlement record | `168:2690` | `163:8764` | `163:8801` |
| 42 | Verify on Binance | `168:2720` | `163:8836` | `163:8869` |
| 43 | Price comparison | `168:3819` | `165:4073` | `165:4097` |
| 44 | Different prices | `168:3789` | `165:4038` | `165:4056` |
| 45 | Payout calculation | `168:3849` | `165:4119` | `165:4156` |

## Claim review and outcomes

[Claim dialogs](../../home-ui/account.js) · [Local claim recording](../../home-ui/market.js)

| Spec | State | Specification ID | Phone | Desktop |
| --- | --- | --- | --- | --- |
| 46 | Choose amounts | `168:2750` | `163:8901` | `163:8928` |
| 47 | Review claim | `168:2780` | `163:8954` | `163:8994` |
| 48 | Single payout | `168:3879` | `165:4192` | `165:4226` |
| 49 | Simulated approval | `168:3549` | `164:2800` | `164:2818` |
| 50 | Processing claim | `168:3639` | `164:2890` | `164:2901` |
| 51 | Claim confirmed | `168:3729` | `165:3961` | `165:3985` |
| 52 | Claim history | `168:2810` | `163:9033` | `163:9101` |
| 53 | Insufficient BNB | `168:3519` | `164:2771` | `164:2786` |
| 54 | Claim declined | `168:3579` | `164:2835` | `164:2849` |
| 55 | Claim failed | `168:3609` | `164:2862` | `164:2877` |

## Invitations and entry outcomes

[Invitation and entry actions](../../home-ui/account.js) · [Sample records](../../ver01/sample.js)

| Spec | State | Specification ID | Phone | Desktop |
| --- | --- | --- | --- | --- |
| 56 | Share invitation | `168:3489` | `164:2734` | `164:2753` |
| 57 | Referral definitions | `168:2840` | `163:9168` | `163:9195` |
| 58 | Referral invitation | `168:2870` | `164:1412` | `164:1438` |
| 59 | Existing referral | `168:3909` | `165:4259` | `165:4273` |
| 60 | Invitation pending | `168:3939` | `165:4286` | `165:4302` |
| 61 | No referral | `168:3969` | `165:4317` | `165:4333` |
| 62 | Pool check | `168:3999` | `165:4348` | `165:4365` |
| 63 | Entry stopped | `168:4029` | `165:4381` | `165:4395` |
| 64 | Sample entry review | `168:4059` | `165:4408` | `165:4438` |
| 65 | Entry declined | `168:4089` | `165:4467` | `165:4481` |
| 66 | Entry accepted | `168:4119` | `165:4494` | `165:4511` |

## Directory and rewards

[Directory filters](../../home-ui/directory.js) · [Commission detail](../../home-ui/account.js)

| Spec | State | Specification ID | Phone | Desktop |
| --- | --- | --- | --- | --- |
| 67 | Wallet filters | `168:2900` | `164:1463` | `164:1495` |
| 68 | Sort wallets | `168:2930` | `164:1526` | `164:1552` |
| 69 | Edit private alias | `168:2960` | `164:1577` | `164:1595` |
| 70 | Remove alias | `168:4149` | `165:4526` | `165:4542` |
| 71 | Referral record | `168:2990` | `164:1612` | `164:1637` |
| 72 | Reward status | `168:3020` | `164:1660` | `164:1683` |
| 73 | Commission detail | `168:3050` | `164:1705` | `164:1744` |
| 74 | Commission record | `168:4179` | `165:4557` | `165:4577` |

## Activity and levels

[XP calculations](../../home-ui/account.js) · [Activity fixtures](../../ver01/sample.js)

| Spec | State | Specification ID | Phone | Desktop |
| --- | --- | --- | --- | --- |
| 75 | Activity type | `168:3080` | `164:1782` | `164:1805` |
| 76 | XP rules | `168:3110` | `164:1827` | `164:1853` |
| 77 | Level progress | `168:3140` | `164:1878` | `164:1907` |
| 78 | Activity detail | `168:3170` | `164:1935` | `164:1955` |
