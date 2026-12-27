# Interface contract

[Handbook](../README.md) · [All 78 specifications](catalog.md) · [Acceptance matrix](../quality/checks.md)

The reference page in Figma is **ver02 · Product & handoff**. The [Phase 6 handoff](https://www.figma.com/design/5rKwp9vnJOHsIlN0QMfWwU/CryptoArena?node-id=191-2009) supplements the original PR 94 layouts. PR 95 promoted the same UI to the root. Start in **00 · Start here | CryptoArena** for engineering links. Earlier Homepage and My Account studies preserve exploration history.

## Home and preview behavior · 27 December 2026

- [Current frames](catalog.md) use device-local time. Preserve the UTC comparison interval and detail offset. Keep the entered card height stable by showing only the direction under Your entry. Center the clock group and trailing chevron vertically. The entered card opens live detail.
- Keep the focused amount and payout visible as the keyboard moves. Preserve independent phone and desktop layouts. Use the actual visual viewport when browser chrome changes.
- Feather the light on buttons, selectors, text actions and entered cards to transparent at the inner edge. Retain the peak intensity and the separate list effect. Never add a ripple to Glide tabs.
- A direct practice confirmation gives immediate feedback and consumes its intent once. On return from suspension, stale prices keep entry unavailable while the feed recovers. See [market behavior](../LIVE_MARKET_DATA.md).

## Layout and typography

Use CSS pixels. Figma’s 390 × 844 phone and 1440 × 900 desktop show two reference sizes. Inspect 959 and 960 px separately when testing the account breakpoint. The Arena has its own responsive rules.

| Account element | Below 960 px | 960 px and above |
| --- | --- | --- |
| Navigation | Overview, Rounds, Referrals, XP tabs. Preserve horizontal swipe and vertical scrolling. | Persistent sidebar with the same four groups, active parent for details and privacy in the footer. |
| Layout | Stacked cards, full-width history heading, viewport-aware sheets | Maximum width 1,536 px. Sidebar takes 21.25% of the layout track space. Body uses dynamic viewport height and caps tall panels. |
| Rounds | Search next to status. Date control inside the list opposite the first date. Both selectors are 118 × 42, including empty results. | One history toolbar with search, date and status. Scroll results inside the panel. |
| Wallet chip in account | Focus the wallet card on Overview | Open the desktop wallet sheet |
| Initial history batch | 10 round rows | 7 round rows |

Use Inter Variable with the existing fallback stack. The account base is 14 px with 1.45 line height. Desktop text uses `clamp(14px, min(1.38vw, 1.95dvh), 21px)`. The shared header keeps branding, notifications and wallet access in stable positions. Preserve the desktop sidebar height as lists expand.

| Account token | Mobile | Desktop page body |
| --- | --- | --- |
| Background / foreground | `#0E1722` / `#F2F5FA` | `#0E1722` / `#F2F5FA` |
| Panel / divider | `#17232F` / `#314152` | `#162430` / `#364858` |
| Secondary text / action | `#AFBECF` / `#77B7FF` | `#AFBECF` / `#79C3FF` |
| Gain / loss | `#32E594` / `#FF7584` | `#21E6A3` / `#FF6975` |

Read [base panel CSS](../../ver01/panel.css), [mobile overrides](../../home-ui/mobile.css) and [desktop overrides](../../home-ui/desktop.css) in that order. The `.page-body` desktop overrides do not automatically apply to every dialog. For the Arena inspect [fast.css](../../src/fast/fast.css) and [arena.css](../../ver01/arena.css).

## State and copy

- **Arena** distinguishes the live chart from next-round entry. Keep the amount locked after confirmation and preserve the in-place entry state.
- **Rounds** is the navigation label. The sample heading is **My Round History** on mobile and **Round History** on desktop. The current card remains present even without an entry. Use compact **Show More** inside the list.
- **Round Details** uses the round number. High sits above Low in the first column. The higher of Open and Close sits first in the second column, with Open first on a tie. Identify live selections with direction and color. Keep finished picks neutral. The candle difference is independent of account profit.
- **Payouts** distinguishes a list from one payout or refund. Overview uses **View Payouts** when funds are available. The Rounds action reads **Claim rewards** on mobile and **View Payouts** on desktop. Preserve the actual context when comparing copy.
- **Lists** retain filters, expanded rows and scroll when returning from details. The directory adds 25 records per batch. A search with no matches keeps the controls accessible.

## Input and motion

The wallet button uses the [ver01 header styles](../../ver01/panel.css) across Arena and account screens. Its width × height and Inter size are 132 × 32 at 11 px up to 370 px, 146 × 32 at 12 px through mobile, and 178 × 43 at 14 px from 960 px. A wide connected address may extend into the mobile side padding without reducing the type size or icon spacing.

The connected wallet chip on the Arena and the chip in Overview (spec 07) share the same press treatment. Allow 135 ms of feedback before replacing the Arena header. With reduced motion, show a static color change. Keep the guest picker’s own launch timing and immediate provider clicks.

[Gesture code](../../ver01/gestures.js) reserves a 12 px gap between adjacent panes. The [touch wrapper](../../home-ui/feedback.js) keeps travel under 12 px pending before delegating to the 7 px gesture threshold. Horizontal movement must exceed 1.25 times vertical movement. A completed swipe normally crosses 27% of the width or passes 24 px with speed above 0.5 px/ms. Cancellation and a recent reverse flick can veto the change.

[Sheet dismissal](../../src/fast/geometry.ts) accepts travel over 70 px or a recent downward flick over 24 px and 0.55 px/ms, subject to cancellation and reversal checks. Keep an explicit **Close** control. Respect reduced motion, preserve soft press feedback and verify the first tap after Back. [List input](../../home-ui/listInput.js) must reject a stale row or canceled press when market data refreshes.

### Phase 6 interaction details

- [Glide](../../home-ui/pager.js) scales the selected label to 108% and updates the indicator over 255 ms for a full-width move. Under reduced motion the destination appears immediately.
- [Row press](../../home-ui/list-feedback.css) runs for 260 ms with a 28% opacity peak. Preserve list boundaries. Feather all four sides over 4 px on the referral record, level progress, verification guide, referral guide, XP rules and referred wallet actions. Only the Close label grows to 14 px.
- Arena Classic uses Inter Regular 14 px at 1.35 line height, 11 × 18 px padding and a 12 px radius. Keep the message at least 70 px above the safe area and 6 px clear of the Arena dock. Announce as status, pass taps through and clear after 2.5 seconds.
