# Checking ZZZ performance

Run the grouped setup benchmark in [the solver guide](../libs/zzz/solver/README.md) and the [database benchmark](../libs/zzz/db/README.md) from the repository root. See [the home page guide](../libs/zzz/page-home/README.md) for a startup graph check. Use the same Node version, hardware and build settings on both revisions.

## Production browser runs

These PowerShell commands create an isolated test installation under the ignored `tmp` directory. They use the normal Vite production build, synthetic analytics configuration, intercepted local files and fixture release notes. The route and search checks use a fresh profile with four populated databases, one equipped W-Engine, a saved target and a conditional. No user storage, network service or running development server is needed.

```powershell
npm install --prefix tmp/profile --no-audit --no-fund playwright-core@1.65.1
node tmp/profile/node_modules/playwright-core/cli.js install chromium
node_modules/.bin/esbuild.cmd tools/scripts/profile-zzz.mjs --tsconfig=tsconfig.base.json --bundle --platform=node --external:playwright-core --outfile=tmp/profile/run.cjs
$env:NX_GA_TRACKINGID='G-LOCALTEST'
$env:NX_URL_GITHUB_API_GO_RELEASES='http://localhost/release/'
Push-Location apps/zzz-frontend
node ../../node_modules/vite/bin/vite.js build
Pop-Location
node tmp/profile/run.cjs dist/apps/zzz-frontend routes 2000
foreach ($size in 500,1000,2000) { node tmp/profile/run.cjs dist/apps/zzz-frontend grouped $size }
node tmp/profile/run.cjs dist/apps/zzz-frontend rainbow 100
```

Use the same bundled script on the comparison build. Use `6e9de215d` for grouped search because the original baseline can skip legal results. Match ranked scores before comparing speed. The final optional argument selects the number of repetitions. The default is nine, discarding the first two and reporting the median of seven. Use one for a smoke test.

- Route runs start a new context for each first visit. Home readiness includes patch notes and header counts. Direct navigation and the first Optimize visit check Anby's saved Turbo Volt target and frame. Discs includes the first drawer, duplicate dialog and editor opens. Times in milliseconds end at the next animation frame after the expected content appears. Blocking is the sum of long-task time above 50 ms.
- The grouped run toggles equipped discs ten times and cancels one search before repeating the timed searches. These initial interaction costs are single measurements. Each search goes from the Optimize click to worker readiness, the first message with nonzero completed or skipped work, and saving the five ranked results. The script observes real browser workers, checks that they terminate, and verifies slots, set distribution, distinct builds and score order. This fixture uses the real agent formula. The separate setup benchmark uses a two-stat objective and stub workers.
- For Settings, upload a scanner export of the same inventory, toggle both options through all four combinations, then cancel. Confirm a fresh preview, reload, swap to a second database and back, and compare the export. In an isolated test profile also download a backup, delete the fixture, restore the download and reload. Check character equipment, team frames and disc IDs throughout.

These measurements describe one machine. CPU contention, browser caching and the selected number of workers all affect them. Keep timing thresholds out of correctness tests.

## Drive Disc scrolling

After the build and setup above, run these checks from the repository root. Both use the seed-42 development generator and populate only the active database to isolate scrolling from the cost of restoring other databases.

```powershell
node tmp/profile/run.cjs dist/apps/zzz-frontend inventory 2000
node tmp/profile/run.cjs dist/apps/zzz-frontend scroll 2000
```

`inventory` is a correctness check. It walks the list in both directions, checks for gaps and repeated cards, and compares a slot-filtered walk with the original cards. It exercises End and Home, resizes from four columns to two to one and back, and checks Tab and Shift+Tab after scrolling away from the focused disc. It equips, locks and edits that disc, verifies focus and position on return, then filters to equipped discs and reloads in German. The picker should show “Inventar” and the saved agent. Agent names currently fall back to English.

`scroll` measures two consecutive round trips per fresh browser context at 1500 × 950. Each animation frame requests up to four rows of scrolling. If a batch stops advancing for 12 frames, the driver backs up one screen and crosses the loading trigger again. Run this mode on both production builds with the same bundled script. The driver reports median results after two warm-ups and seven measured runs. Frame gaps are the 95th percentile per pass. Blocking sums the portion of each long task above 50 ms. Chromium supplies main-thread task duration, retained JS heap and DOM node counts. Garbage collection runs after timing each pass.

### Local results for 2,000 discs

The #106 production baseline and the integrated grid at `020451869` ran on the same Windows machine with Node 26.15.0, Playwright Core 1.65.1 and headless Chromium 159.0.8154.6. Both builds used the same bundled driver. The integrated build includes other #106 improvements, so the heap figures include changes to the rest of the app.

| Metric                 | Baseline first | Grid first | Baseline repeat | Grid repeat |
| ---------------------- | -------------: | ---------: | --------------: | ----------: |
| Frame gap p95 (ms)     |            117 |         50 |              50 |          50 |
| Blocking (ms)          |          2,828 |         18 |             221 |           4 |
| Main-thread tasks (ms) |         13,967 |      9,922 |          10,635 |       8,874 |
| Retained JS heap (MiB) |            544 |         24 |             544 |          24 |
| DOM nodes              |        182,437 |      3,510 |         182,437 |       3,510 |

The first pass avoided the long pauses from loading successive batches. The repeat pass used less main-thread time, with the same 50 ms frame gap at p95. Cards outside the viewport buffer mount again on return. The grid keeps the last focused card and its keyboard neighbors available, and shares the translated agent list across pickers. Further work to replace the individual picker controls was deferred to preserve their native focus and selection behavior. Browser find-in-page can only search mounted cards, so use the inventory filters to search the full list.
