# ADR 0002 · One UI with independent deployment state

**Status** · Implemented in [#95](https://github.com/CryptoArenaFun/WebSite/pull/95), recorded 20 December 2026  
[Decision log](README.md) · [Build map](../ARCHITECTURE.md)

## Context

The approved mobile and desktop screens in [#94](https://github.com/CryptoArenaFun/WebSite/pull/94) needed to become the default experience while existing version URLs remained usable. Copying assets from the preview would retain preview-specific paths, links, metadata and local keys.

## Decision

[The fast Vite configuration](../../vite.fast.config.ts) selects ver02 as the effective UI for home. The deployment mode still controls the base URL, canonical metadata, manifest, app return path, referral path, storage and shell cache. The older account preview retains its own adapter.

## Consequences

The UI has one active implementation. A change to a shared module can affect more than one route. Build-time string substitutions depend on exact source paths and values. Test the final root and versioned artifacts separately. PR 94 remains the design reference and PR 95 the deployment reference.
