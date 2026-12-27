# ADR 0004 · Pin the production UI independently

Accepted 23 December 2026. Updates [0002](0002-root-interface.md) for the root implementation. Practice and signing boundaries in [0003](0003-practice-boundary.md) still apply.

## Decision

Promote the approved Arena, styles and account modules as source under `home-ui/`. As of 27 December the chart controller, labels, amount picker, recent rounds, local time, viewport and navigation also travel with the snapshot. The builds still share foundation dependencies and wallet transport. Keep the account adapter, entry point and local book under separate source paths. Vite compiles the home copy for the root with its own URLs, wallet key, history marker and storage.

## Consequences

Changing the preview no longer implicitly changes the root. When promoting another revision, compare the selected sources, review all shared dependencies, build every target, and inspect the output diff before updating the protected digest. The digest excludes the preview and effects lab. A changed digest signals an investigation. Keep the old source ref and test an upgrade from its installed worker. See [current evidence](../quality/home-143.md) and [Phase 6](../quality/phase-6.md).
