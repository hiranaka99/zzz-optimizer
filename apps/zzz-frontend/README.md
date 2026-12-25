# zzz-frontend

Frontend code for static Zenless Optimizer.

## Dev Server

Run `nx serve zzz-frontend`

## Preview

To preview the production build locally, run `nx build zzz-frontend` and then `nx preview zzz-frontend`

## Testing the built site

Run `nx e2e zzz-frontend`. It makes a production build, downloads the browser the first time and opens the site in it, under the path of the live site. To use the build in `dist/apps/zzz-frontend` as it is, add `--excludeTaskDependencies`.

The test opens every page by its address and from the header, checks its name in the browser tab, runs one search and checks an unknown address, the app icons, the start address and the shared link. Any missing file, failed request, uncaught error or console error fails it. The output names the page and the problem, and `dist/e2e` has a screenshot. CI runs it on every pull request, and [releases](../../RELEASING.md#deployment) are only deployed if it passes.

The test is in `e2e`:

- `site.mts` lists the pages, with the name in the browser tab and something that only each page shows. Change it when a page is added, or when the text it looks for changes.
- `seed.mts` holds the saved data. It stays at its database version, and the app migrates it.
- Requests to other hosts never leave the browser. The test answers them.

## Adding new assets

Either add assets to `apps/zzz-frontend/assets` or configure the call to `viteStaticCopy` in `vite.config.mts` to copy library assets to the `assets` folder.

You can then reference them without any leading path, e.g. `notification.mp3`.
