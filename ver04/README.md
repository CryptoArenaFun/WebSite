# ver04 performance preview

This route starts from the ver02 interface at 8d7810e. Keep the existing layout, visible motion, gesture thresholds and account actions. Its manifest, service worker cache, wallet storage, history, practice data, view preferences and sample invitations use the ver04 scope. No state migration is required.

## Rendering

- Keep receiving quotes while the account covers Arena. Skip only the covered price pulse and digit transitions. A back gesture can reveal Arena.
- A height-only phone resize leaves row observation intact. Width changes and desktop flex layout changes still trigger measurement.
- A synchronous mobile tab switch at the top retains the outgoing layer until the animation finishes. Reuse tab geometry for this handoff only. The destination controls use the current data. Full-page slides, history restoration and deferred updates use the complete render.
- Compute local date boundaries once per filter pass. Keep the exchange clock and candle IDs unchanged.

## Verification

Run `npm run check` for the whole site. Use `npm run dev:ver04` for local work and `npm run build:ver04` to build this route alone. The following optional checks use Playwright with the built files and simulated responses.

```sh
node ver04/firstTap.qa.mjs
node ver04/resume.qa.mjs chromium
node ver04/reliability.qa.mjs chromium
node ver04/viewport.qa.mjs chromium
```

Compare ver02 and ver04 at the same viewport and motion preference. Check the tab strip mid-slide, interruption by another tap, detail Back, search and Show More. With an active feed and sample history open, compare the cost of style recalculation during the same scroll gesture. Confirm that the visible price still updates on return. Compare existing output files byte for byte before releasing.
