# Checking ZZZ performance

Run the [whole-search benchmark](../libs/zzz/solver/README.md#benchmarking-whole-searches-756) and the [database benchmark](../libs/zzz/db/README.md) from the repository root. See [the home page guide](../libs/zzz/page-home/README.md) for a startup graph check. Use the same Node version, hardware and build settings on both revisions.

## Production browser runs

Install rustup for the default Rust search. These PowerShell commands bundle the profiler into the ignored `tmp` directory. They use the normal Vite production build, intercepted local files and fixture release notes. The route and search checks use a fresh profile with four populated databases, one equipped W-Engine, a saved target and a conditional. No user storage, network service or running development server is needed.

```powershell
node node_modules/playwright-core/cli.js install chrome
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
node tmp/profile/run.cjs dist/apps/zzz-frontend grouped 500 1 1
node tmp/profile/run.cjs dist/apps/zzz-frontend filters 2000
```

Use the same bundled script on the comparison build. Use `6e9de215d` or later for grouped search because the original baseline can skip legal results. Match ranked scores and disc IDs before comparing speed. The argument after inventory size selects the number of repetitions. The default is nine, discarding the first two and reporting the median of seven. Use one for a smoke test. For a search, a further optional argument selects and verifies the worker count. Use a fixture large enough to keep that many workers busy.

For search runs the profiler serves the compiled nested worker script on a temporary loopback port. Chromium can bypass Playwright interception for that request. `workers` records the requested solver count and `created` counts page-level workers, including the coordinator. `dispatch` measures time from clicking Optimize to sending the first request. Grouped runs also cancel at the first opportunity and again after dispatch, checking for orphaned page workers and unwanted saves.

The following modes use temporary browser contexts.

- `partitioned` combines a four-piece Branch & Blade Song filter, rainbow off-pieces and three W-Engines including two identical copies. Compare the ranked W-Engine IDs, disc IDs and scores across worker counts and revisions. Two copies can tie with exactly the same six discs.
- `payload` records successful JavaScript responses in a fresh context for each route. It reports Home including release notes, followed by the additional files requested through each route's ready marker, including dynamic imports. The byte counts use the local files, with gzip level 6 applied separately to each file. It also counts attempts to overwrite an identical stored Drive Disc.
- `filters` populates only the active database. It alternates opening More filters and Add disc, closes each with Escape, and checks that the original slot count is still visible.

Run `node tools/scripts/measure-startup.mjs --check` to test the production dependency graph and detect accidental inclusion of a synthetic build environment value. Compare the entry graph and the graph including Home separately so deferring the Home route cannot hide a larger landing page.

- Route runs start a new context for each first visit. Home readiness includes patch notes and header counts. Direct navigation and the first Optimize visit check Anby's saved Turbo Volt target and frame. Discs includes the first drawer, duplicate dialog and editor opens. Times in milliseconds end at the next animation frame after the expected content appears. Blocking is the sum of long-task time above 50 ms.
- The grouped run toggles equipped discs ten times and cancels one search before repeating the timed searches. These initial interaction costs are single measurements. Each search goes from the Optimize click to worker readiness, the first message with nonzero completed or skipped work, and saving the five ranked results. The script checks termination on cancellation, reuse of idle workers on repeat searches, slots, set distribution, distinct builds and score order. `workers` counts workers initialized for the search and `created` counts new workers. This fixture uses the real agent formula. The separate setup benchmark uses a two-stat objective and stub workers.
- For Settings, upload a scanner export of the same inventory, toggle both options through all four combinations, then cancel. Confirm a fresh preview, reload, swap to a second database and back, and compare the export. In an isolated test profile also download a backup, delete the fixture, restore the download and reload. Check character equipment, team frames and disc IDs throughout.

The [built-site tests](../apps/zzz-frontend/README.md#testing-the-built-site) check restoring a downloaded backup into an empty slot and navigating Drive Disc and W-Engine cards by keyboard. Run `nx e2e zzz-frontend` to exercise these workflows.

These measurements describe one machine. CPU contention, browser caching and the selected number of workers all affect them. Keep timing thresholds out of correctness tests.

## Comparing the Search engines

Build the default Rust site and bundle the profiler as above. Use the same
release fixture for the TypeScript comparison build. Run these PowerShell
commands from the repository root.

```powershell
node tools/scripts/check-zzz-wasm.mjs
node tools/scripts/measure-startup.mjs --check --compare-wasm
$env:ZZZ_WASM='0'
Push-Location apps/zzz-frontend
node ../../node_modules/vite/bin/vite.js build --outDir ../../dist/apps/zzz-ts --emptyOutDir
Pop-Location
Remove-Item Env:ZZZ_WASM
node tmp/profile/run.cjs dist/apps/zzz-ts grouped 500 3 8 dist/apps/zzz-frontend
node tmp/profile/run.cjs dist/apps/zzz-ts rainbow 100 3 8 dist/apps/zzz-frontend
node tmp/profile/run.cjs dist/apps/zzz-ts partitioned 145 3 8 dist/apps/zzz-frontend
node tmp/profile/run.cjs dist/apps/zzz-ts five-hits 2000 1 8 dist/apps/zzz-frontend
node tmp/profile/run.cjs dist/apps/zzz-frontend five-hits 2000 3 8
```

With two directories, the profiler runs TypeScript first and Rust second
in fresh contexts. It checks the ranked builds including IDs, scores, order
and hit values. With one directory it expects Rust unless `ZZZ_WASM=0`.
The profiler checks for zero WASM requests before Search,
one per Rust coordinator across repeats, and none on TypeScript. It compares
Chrome worker target IDs across repeats, including nested workers.
`five-hits` uses the Node benchmark's five rows and counts. At 2,000 discs
and above it also stops a Search after a score arrives, checks for saved
partial results and an intact Rust pool, then cancels another active Search and
checks for orphaned workers and stale saves.

Compare `ready` (click through the first progress message, including dispatch,
worker startup and preparation) and `saved` (click through persistence).
The startup check compares all static imports through Home after normalizing
Vite's same-length JS filename hashes. Those hashes can change compressed
sizes slightly even when the code and raw sizes are identical.

## Drive Disc scrolling

After the build and setup above, run this from the repository root. It uses the seed-42 development generator and populates only the active database to isolate scrolling from the cost of restoring other databases.

```powershell
node tmp/profile/run.cjs dist/apps/zzz-frontend scroll 2000
```

`scroll` measures two consecutive round trips per fresh browser context at 1500 × 950. Each animation frame requests up to four rows of scrolling. Run this mode on both production builds with the same bundled script. The driver reports median results after two warm-ups and seven measured runs. Frame gaps are the 95th percentile per pass. Blocking sums the portion of each long task above 50 ms. Chromium supplies main-thread task duration, retained JS heap and DOM node counts. Garbage collection runs after timing each pass.
