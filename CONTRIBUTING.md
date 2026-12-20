# Contributing

[Handbook](docs/README.md) · [Quality matrix](docs/quality/checks.md) · [Release procedure](docs/DEPLOYMENT.md)

1. Branch from `main` using `feature/*`, `fix/*` or `chore/*`. Use Conventional Commits such as `feat:`, `fix:`, `docs:` or `chore:`.
2. Name the affected route, viewport and account mode. Check [shared dependencies](docs/ARCHITECTURE.md) before assuming a preview-only change is isolated.
3. For visual changes, reference the approved Figma specification and include redacted before/after screenshots. Preserve a recoverable design version before editing reference frames.
4. Update affected handbook entries, the [design register](docs/design/catalog.md) and [changelog](CHANGELOG.md). Record architecture decisions separately from proposals.
5. Open a pull request with scope and test evidence. Run `npm run check` and verify applicable manual cases. Report warnings, skipped checks and reasons. For documentation verify relative links, source identifiers and the changed-file list.
6. Require successful configured CI checks before squash merge. Do not force-push `main`. Production deployments originate from `main`. Cloudflare previews are for review.
7. Never commit private keys, seed phrases, access tokens, pairing material or production secrets. Use node IDs for the private design register. Keep sensitive screenshots out of public reviews.
