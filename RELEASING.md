# Releasing

A release is a published GitHub release on `hiranaka99/zzz-optimizer`. Publishing it deploys that release to the public site, https://hiranaka99.github.io/zzz-optimizer/. Nothing else deploys the site. The reasons are in [ADR 0001](docs/adr/0001-own-release-line-and-release-deploys.md).

## Versions and tags

- Tags are `v` plus the version, such as `v1.0.0`, `v1.0.1`, `v1.1.0`. The first release is `v1.0.0`.
- The repo also holds about 600 tags inherited from upstream frzyc/genshin-optimizer: Genshin Optimizer's `1.0.0` to `10.40.0`, and Zenless Optimizer's `1.0.0+zo` to `1.15.0+zo`. They are not releases of this fork. Ignore every tag without the `v` prefix when finding the last release, and never move or delete them.
- The `upstream` remote must not fetch tags, so upstream's new tags never mix in: `git config remote.upstream.tagOpt --no-tags`.

## Where the version lives

- `apps/zzz-frontend/package.json` `version` is the only version to bump. Write it without the `v`, such as `1.0.0`. The site shows it in the footer and uses it to load the release notes for the home page.
- Leave these alone, even though a search for the old version finds them:
  - the root `package.json` `version` (`10.40.0`), which is upstream's monorepo version
  - `optimizerVersion` values in `libs/zzz/db/src/lib/liveImport/examples/*.json`, which are protocol fixtures
- There is no changelog file. The GitHub release notes are the changelog.

## Release notes

Write them for players. The home page of the site shows the notes of the running release.

For `v1.0.0`, there is no earlier release of this fork. Describe what the fork offers compared with upstream Zenless Optimizer instead of listing commits: newer game content, Live Import with ZZZ-Fetcher, no ads, full calculation sheets. `apps/zzz-frontend/PRODUCT.md` lists the positioning.

## Build and checks

CI (`.github/workflows/ci.yml`) runs lint, test, format, typecheck, gen-file and the production build on every push to `master`, and [opens the built site in a browser](apps/zzz-frontend/README.md#testing-the-built-site). Wait for it to pass on the release commit before tagging. The local production build is `nx run zzz-frontend:build:production`. There is no Docker image and no release download.

## Deployment

Publishing the release starts **Deploy site** (`.github/workflows/deploy-site.yml`). It:

1. checks out the tag and fails if the tag is not `v` plus `apps/zzz-frontend/package.json` `version`
2. builds the site
3. opens the built site in a browser. If a page, file or search fails, the run stops here and the live site stays as it is. The run keeps screenshots as the artifact `built-site-screenshots`.
4. deploys it to GitHub Pages

A release is not finished until:

- the Deploy site run for its tag succeeds: `gh run list -R hiranaka99/zzz-optimizer --workflow deploy-site.yml`
- the live site serves the new version. Check that https://hiranaka99.github.io/zzz-optimizer/ loads and its footer shows the new version. Pages can take a few minutes to update after the run.

If the deploy fails for a transient reason, rerun it. To deploy an existing release again, run Deploy site by hand with its tag: `gh workflow run deploy-site.yml -R hiranaka99/zzz-optimizer -f tag=v1.0.0`. Releases up to `v1.3.0` don't contain the browser test, so their run skips it and says so in a notice.

## One-time repository setup

This setup is already done. It is recorded here so it can be checked or redone:

- Settings → Pages → Source is **GitHub Actions**. There is no `gh-pages` branch.
- The `github-pages` environment allows deployments from tags matching `v*`, because the release event runs on the tag.
