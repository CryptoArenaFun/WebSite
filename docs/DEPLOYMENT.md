# Build, deployment and recovery

[Handbook](README.md) · [Build map](ARCHITECTURE.md) · [Verification](quality/checks.md) · [Incident history](archive/README.md)

[Home promotion and rollback](quality/home-143.md) · [Previous Phase 6 evidence](quality/phase-6.md) · [Source promotion policy](DECISIONS/0004-home-snapshot.md)

## Delivery configuration

| Setting | Repository reference |
| --- | --- |
| Repository and production branch | `CryptoArenaFun/WebSite` · `main` |
| Build working directory | Repository root |
| Install and build | `npm ci` then `npm run build` |
| Static assets | `./dist` with single-page application fallback |
| Cloudflare Worker | `cryptoarenawebsite` in [wrangler.jsonc](../wrangler.jsonc) |
| Deployment command on record | `npx wrangler deploy` in the authorized deployment environment |

A Git commit, passing build and active Cloudflare deployment are different observations. Verify the connected branch, trigger and revision in the hosting dashboard when releasing. The repository at #95 contains a pull request template and no committed GitHub Actions workflow. Check external build status independently.

## Preflight

1. Note the intended revision, affected routes and previous working deployment. Use a pull request and review the diff. Confirm any configured checks on that exact head.
2. Run `npm run check` with lockfile dependencies. Run the entire build in order. A single default Vite build leaves the intermediate homepage in place.
3. Start `npm run preview`. Open the final root, both versioned paths, the manifest and one hashed script from each HTML entry. Confirm the script response contains JavaScript. SPA fallback can return HTML with a successful HTTP status.
4. Inspect the root canonical and Open Graph URLs, absence of the preview robots restriction and `/` as manifest ID, scope and start URL. Check `/ver01/` and `/ver02/` for their own scope and `noindex,nofollow`.
5. Check wallet return, sample links and browser state against [the namespace table](ARCHITECTURE.md). Upload only the build output through the authorized release pipeline.

## Verify the served build

Compare the serving deployment revision and the asset names in the delivered HTML. Verify the paths with a fresh profile and with a previously installed service worker. Root navigation is network-first with cached fallback. Only the shell allowlist uses cached assets. The immutable rule in [public/_headers](../public/_headers) targets `/ver02/assets/*` specifically.

If a path still serves an older build, compare the custom domain with the Worker deployment, then check route precedence, the requested path, the worker scope and browser caches. The October incident involved an overriding route. Its old resource identifiers and commands are historical evidence. Revalidate ownership before making any infrastructure change.

## Recovery

Record the failing revision, routes, time and symptoms. Restore the last verified deployment through Cloudflare if authorized. Repeat the root and preview checks, then reconcile the source using a reviewed revert. Preserve unrelated workers, DNS and mail records. For a documentation-only correction, revert only the documentation change.

[PR 95](https://github.com/CryptoArenaFun/WebSite/pull/95) records the pre-promotion source reference as [496f533](https://github.com/CryptoArenaFun/WebSite/commit/496f533fb2b7e7636f8f021c8f6a23dfe6b8ac9d). That revision predates the new root UI. A source reference alone does not identify a live deployment version.
