# Checking ZZZ performance

Run the grouped setup benchmark in [the solver guide](../libs/zzz/solver/README.md) and the [database benchmark](../libs/zzz/db/README.md) from the repository root. See [the home page guide](../libs/zzz/page-home/README.md) for a startup graph check. Use the same Node version, hardware and build settings on both revisions.

## Production browser runs

These PowerShell commands create an isolated test installation under the ignored `tmp` directory. They use the normal Vite production build, intercepted local files and fixture release notes. The route and search checks use a fresh profile with four populated databases, one equipped W-Engine, a saved target and a conditional. No user storage, network service or running development server is needed.

```powershell
npm install --prefix tmp/profile --no-audit --no-fund playwright-core@1.65.1
node tmp/profile/node_modules/playwright-core/cli.js install chromium
node_modules/.bin/esbuild.cmd tools/scripts/profile-zzz.mjs --tsconfig=tsconfig.base.json --bundle --platform=node --external:playwright-core --outfile=tmp/profile/run.cjs
$env:NX_URL_GITHUB_API_GO_RELEASES='http://localhost/release/'
Push-Location apps/zzz-frontend
node ../../node_modules/vite/bin/vite.js build
Pop-Location
node tmp/profile/run.cjs dist/apps/zzz-frontend routes 2000
node tmp/profile/run.cjs dist/apps/zzz-frontend payload 2000
foreach ($size in 500,1000,2000) { node tmp/profile/run.cjs dist/apps/zzz-frontend grouped $size }
node tmp/profile/run.cjs dist/apps/zzz-frontend rainbow 100
node tmp/profile/run.cjs dist/apps/zzz-frontend partitioned 85 1 1
node tmp/profile/run.cjs dist/apps/zzz-frontend partitioned 85 1
node tmp/profile/run.cjs dist/apps/zzz-frontend partitioned 145 5 8
node tmp/profile/run.cjs dist/apps/zzz-frontend workspace 2000
node tmp/profile/run.cjs dist/apps/zzz-frontend grouped 500 1 1
node tmp/profile/run.cjs dist/apps/zzz-frontend locales 20
node tmp/profile/run.cjs dist/apps/zzz-frontend wengines 500
node tmp/profile/run.cjs dist/apps/zzz-frontend backup 8500
node tmp/profile/run.cjs dist/apps/zzz-frontend filters 2000
```

Use the same bundled script on the comparison build. Use `6e9de215d` or later for grouped search because the original baseline can skip legal results. Match ranked scores and disc IDs before comparing speed. The argument after inventory size selects the number of repetitions. The default is nine, discarding the first two and reporting the median of seven. Use one for a smoke test. For a search, a further optional argument selects and verifies the worker count. Use a fixture large enough to keep that many workers busy.

For search runs the profiler serves the compiled nested worker script on a temporary loopback port. Chromium can bypass Playwright interception for that request. `workers` records the requested solver count and `created` counts page-level workers, including the coordinator. `dispatch` measures time from clicking Optimize to sending the first request. Grouped runs also cancel at the first opportunity and again after dispatch, checking for orphaned page workers and unwanted saves.

The following checks use temporary browser contexts.

- `partitioned` combines a four-piece Branch & Blade Song filter, rainbow off-pieces and three W-Engines including two identical copies. Compare the ranked W-Engine IDs, disc IDs and scores across worker counts and revisions. Two copies can tie with exactly the same six discs.
- `workspace` navigates the target picker with the keyboard and dismisses it without changing the saved target. It checks that an owned W-Engine and one with an active conditional share a specialty formula chunk and load their individual UI sheets. Show all loads the remaining specialty groups and the third UI sheet. It starts a search, switches to Setup and verifies the saved results on returning to Optimize. It opens the first build’s stat changes and full calculation sheet, equips the build, then uses Undo from Setup and checks that the original stat changes return. Finally, it searches the Add Character dialog, dismisses it with Escape and opens the same saved target in the roster editor.
- `locales` visits Home and every main route in English and German. It verifies the inventory label, checks for missing resources and duplicate release requests, and allows only the active team's generated text and German common strings over HTTP before hover. It also checks that the build omits bundled and unused locale files.
- `payload` checks that Home requests the Markdown renderer while the release fetch is pending, that hover and keyboard focus prefetch routes, and that a direct roster link loads its editor alongside validation without fetching W-Engine UI. It then records successful JavaScript responses in a fresh context for each route. It reports Home including release notes, followed by the additional files requested through each route's ready marker, including dynamic imports. The byte counts use the local files, with gzip level 6 applied separately to each file. It also counts attempts to overwrite an identical stored Drive Disc.
- `wengines` jumps to the final equipment card and checks Tab and Shift+Tab through the previous Edit button, the final name button and the owner field. It assigns Anby with the keyboard, checks the lock button’s pressed state before and after a phone resize, then opens the editor. It reopens the selection modal and verifies that the search survived.
- `filters` populates only the active database. It alternates opening More filters and Add disc, closes each with Escape, and checks that the original slot count is still visible.
- `backup` downloads at least 2 MB of JSON, restores it in a fresh browser context, reloads and compares disc IDs, stats, agents, W-Engines, teams and a saved build with all six disc references. It checks that an uploaded file stays out of the paste field.

Run `node tools/scripts/measure-startup.mjs --check` to test the production dependency graph and detect accidental inclusion of a synthetic build environment value. Compare the entry graph and the graph including Home separately so deferring the Home route cannot hide a larger landing page.

- Route runs start a new context for each first visit. Home readiness includes patch notes and header counts. Direct navigation and the first Optimize visit check Anby's saved Turbo Volt target and frame. Discs includes the first drawer, duplicate dialog and editor opens. Times in milliseconds end at the next animation frame after the expected content appears. Blocking is the sum of long-task time above 50 ms.
- The grouped run toggles equipped discs ten times and cancels one search before repeating the timed searches. These initial interaction costs are single measurements. Each search goes from the Optimize click to worker readiness, the first message with nonzero completed or skipped work, and saving the five ranked results. The script checks termination on cancellation, reuse of idle workers on repeat searches, slots, set distribution, distinct builds and score order. `workers` counts workers initialized for the search and `created` counts new workers. This fixture uses the real agent formula. The separate setup benchmark uses a two-stat objective and stub workers.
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
