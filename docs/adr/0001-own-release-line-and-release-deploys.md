# 0001: Own release line, deployed by GitHub releases

Date: 2026-12-14

## Status

Accepted

## Context

This repo is a fork of frzyc/genshin-optimizer. Upstream releases Zenless Optimizer with a pipeline of its own:

1. a manual workflow opens a PR labelled `zo-release`
2. merging that PR builds the site
3. a deploy key pushes the build to a separate repo's `gh-pages` branch
4. beta builds and per-PR previews go to further repos

The fork inherited that pipeline. It never ran here, because its repo variables and deploy key were never set, and the deploy workflow was disabled. The fork's GitHub Pages URL still served a stale upstream Genshin Optimizer build carrying upstream's ads.

The fork also inherited about 600 upstream tags. These include Genshin Optimizer's `1.0.0` to `10.40.0` and Zenless Optimizer's `1.0.0+zo` to `1.15.0+zo`. Upstream keeps creating new `X.Y.Z+zo` tags. At the time of this decision, the fork was 459 commits past `1.15.0+zo`.

The owner releases with a generic `/release` skill. It picks a version, bumps it, tags it and publishes a GitHub release.

## Decision

- The fork has its own version line, tagged `vX.Y.Z` and starting at `v1.0.0`. Tags without the `v` prefix are upstream history and are ignored. `apps/zzz-frontend/package.json` goes from `1.15.0+zo` to `1.0.0`.
- Publishing a GitHub release deploys that tag to this repo's own GitHub Pages through GitHub Actions (`deploy-site.yml`). There is no `gh-pages` branch, beta site or PR preview.
- The upstream release, beta, PR-preview and deploy workflows are removed. CI keeps a production build check.
- `RELEASING.md` holds the process, so the `/release` skill follows it.

## Alternatives considered

- **Continue upstream's `+zo` numbering.** The fork's `1.16.0+zo` and upstream's `1.16.0+zo` would name different commits. That breaks fetching upstream tags and confuses which release came last.
- **A bare `1.0.0`.** That tag already exists: Genshin Optimizer's first release. Deleting all inherited tags would free it, but any clone that still has them could push them back.
- **Drive upstream's `zo-release` PR flow from `/release`.** That needs a second repo and a deploy key, and it duplicates the tag and release steps the skill already does.
- **Deploy on every push to `master`.** Simpler, but the live site would no longer match a published release with notes.

## Consequences

- The live site always shows the latest published release. Its home page shows that release's notes, and its footer links to the release.
- Version numbers go backwards relative to upstream's (`1.15.0+zo` → `1.0.0`). Anyone comparing with upstream must compare by tag name, not by number.
- Tag-triggered deploys need the `github-pages` environment to allow `v*` tags.
- Testing before release happens locally, with the dev server and the local preview, because there is no beta site.
