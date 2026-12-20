# Checking ZZZ performance

Run the grouped setup benchmark in [the solver guide](../libs/zzz/solver/README.md) and the [database benchmark](../libs/zzz/db/README.md) from the repository root. See [the home page guide](../libs/zzz/page-home/README.md) for a startup graph check. Use the same Node version, hardware and build settings on both revisions.

## Issue #355 results

The local comparisons use the same seed and production driver on Windows with Node 26.15.1 and Chromium 159.0.8154.6. The baseline is `ee1a45bed`. Timings depend on hardware and other work on the machine.

### Search

At `540a56cae`, all 11 search runs matched the original top five scores and ranked equipment IDs. The grouped setup benchmark also matched every allocation hash and combination total, including 18,911,707,035 combinations across 14,880 groups at 2,000 discs.

The [Sheer Force regression test](../libs/zzz/solver/src/solver.test.ts) documents a binary64 rounding difference outside those benchmarks. With a synthetic 10% combat ATK bonus, initial (ATK, HP) pairs (1000, 16700) and (1320, 15644) scored 2000 and 2000.0000000000002 at `ee1a45bed`. The old subtraction included rounding from the final ATK calculation. Computing combat gains directly preserves positive monotonicity and gives 2000 for both. With minimum and maximum filters set to 2000, one and eight workers return the same two IDs in input order. The old ranking can therefore change at the last bit.

Converting final ATK and HP directly also changes rounding. Across all 2,003,001 integer pairs with ATK from 1000 to 2000 and HP from 15000 to 17000 at that same bonus, it differed from the old result 520,981 times. Computing the gains directly differed 253,924 times and keeps the separate initial and combat contributions.

The table gives median milliseconds from clicking Optimize until the results were saved. Each search reused its workers after two warm-ups. The grouped rows use three measured runs each and the rainbow rows use five.

| Search | Workers | Baseline | Updated |
| --- | ---: | ---: | ---: |
| 4+2, 2,000 discs | 1 | 6,821 | 494 |
| 4+2, 2,000 discs | 8 | 1,128 | 290 |
| Unrestricted rainbow, 100 discs | 1 | 32 | 47 |
| Four-piece with rainbow off-pieces, three W-Engines, 145 discs | 8 | 54 | 59 |

Tighter bounds cost more up front. On the eight-worker 4+2 run, first progress took 164 ms, up from 105 ms. The two small rainbow searches also took longer overall. In a separate instrumented 2,000-disc run with one worker, the number of dynamic function compilations fell from 3,850 to 190.

### Inventory and imports

Two paired 2,000-disc scroll comparisons ran in baseline, updated, updated, baseline order. Main-thread task time on the first pass fell from 4,464 and 4,132 ms to 3,416 and 3,183 ms. The grid retains the focused card and its keyboard neighbors.

At `d284c0df8`, the 4,000-disc scanner import benchmark measured 11.68 ms for a warm preview and 5.29 ms for a Keep missing toggle, down from 34.98 and 14.05 ms. The 8,500-disc cold preview took 41.76 ms. The duplicate and preview checks passed at each size.

At `23f96a003`, a synthetic Live Import test repeated the unequipped disc from example 01 with distinct remote IDs. Toggling the last disc's lock wrote three values in sandbox storage, totaling 389 UTF-8 bytes for the disc, database metadata and session header. This held at 500, 2,000 and 8,500 discs. The 235,900-byte ID map at 8,500 discs stayed unchanged and the reloaded inventory matched.

### Startup and route loading

At `d9372f9ad`, the static entry graph shrank from 15 chunks to eight. JavaScript fell from 806,316 to 777,750 bytes, or from 258,335 to 247,548 gzipped. The startup check excluded the Live Import client, reconciliation, wire decoder and gzip codec. It checked 342 lazy sheets and seven W-Engine formula groups. Persisted records still use Zod at startup.

Each row counts cumulative JavaScript bytes from a fresh browser context through Home and one destination. The fixture has a saved optimization target. Home includes release notes. The profiler measures English strings bundled into JavaScript here and checks HTTP locale requests separately.

| Destination | Baseline raw | Updated raw | Baseline gzip | Updated gzip |
| --- | ---: | ---: | ---: | ---: |
| Home | 992,629 | 964,678 | 316,966 | 306,634 |
| Home then Characters | 1,174,440 | 1,156,836 | 379,650 | 376,693 |
| Home then W-Engines | 1,281,439 | 1,260,482 | 407,604 | 404,368 |
| Home then Discs | 1,268,317 | 1,232,414 | 409,184 | 401,328 |
| Home then Settings | 1,110,311 | 1,101,950 | 356,701 | 356,389 |
| Home then Optimize | 1,644,939 | 1,663,765 | 514,994 | 522,576 |

With Home cached, only Discs needed fewer additional raw JavaScript bytes. Optimize also grew overall. English and German navigation completed without missing resources, and Optimize deferred the tooltip dictionary until interaction.

### Scanner

In the same build the scanner profiler measured first preview at 91.5 ms for uploads and 87.0 ms for simulated captures, down from 213.6 and 199.9 ms. The fixtures checked decoded values, warnings and overlay geometry, including the 1440p, 4K, ultrawide and header fallback cases. Preview encoding and OCR cropping changed pixel hashes and some box counts. The capture test uses a canvas stream.

## Issue #328 results

The production comparisons used `33c3e2072` as the baseline on Windows with Node 26.15.1 and Chromium 159.0.8154.6. Both builds used the same seeded driver and local fixtures. Other validation ran on the same machine, so treat timings as local measurements.

### Search

At `6aff14331`, the browser ran each search five times with eight workers and discarded the first two runs. Times are medians in milliseconds from clicking Optimize until the top five were saved. The repeated searches include reuse of the coordinator and solver workers.

| Search | Baseline | Updated |
| --- | ---: | ---: |
| 4+2, 500 discs | 183 | 121 |
| 4+2, 1,000 discs | 783 | 309 |
| 4+2, 2,000 discs | 4,812 | 1,130 |
| Unrestricted rainbow, 100 discs | 173 | 46 |
| Four-piece filter, rainbow off-pieces, three W-Engines, 145 discs | 873 | 50 |

Every ranked score and equipment ID matched exactly. Separate one-worker runs also matched at all three 4+2 sizes and with 85 and 145 discs in the multi-W-Engine search. The 2,000-disc run dispatched its first worker request in 13 ms, down from 99 ms. First progress moved from 150 to 109 ms. At 500 discs, first progress took 121 ms, up from 105 ms. Cancelling as soon as the button appeared and again on a fresh run after dispatch left no saved builds or active page workers.

### Startup and storage

The production graph check at `6aff14331` measured 806,316 bytes of statically reachable JavaScript, or 258,335 gzipped, down from 1,313,502 and 343,091. The check also walked all 342 lazy formula and UI sheet entry points.

The browser measured these cumulative JavaScript bytes from a cold start through the first visit to each page with a saved target. Home includes release notes. The separate `payload` rows below in the #124 results use route deltas.

| Destination | Baseline raw | Updated raw | Baseline gzip | Updated gzip |
| --- | ---: | ---: | ---: | ---: |
| Home | 1,499,591 | 992,629 | 401,557 | 316,966 |
| Home then Characters | 1,694,769 | 1,174,440 | 462,727 | 379,650 |
| Home then Optimize | 2,289,398 | 1,644,939 | 635,056 | 514,994 |

After Home, Characters requested 181,811 additional bytes, down from 195,178. Its compressed size grew by 1,514 bytes to 62,684. The character picker remains available immediately when opened. Optimize requested 652,310 bytes, down from 789,807, or 198,028 versus 233,499 gzipped. The saved-target index lets Characters check names and allowed dimensions before loading calculator tags.

Some code moved to other routes. After Home, W-Engines requested 30,685 more raw bytes, Discs 5,492 more and Settings 1,408 more. Cumulative loads including Home fell on all three. Clean startup rewrote zero unchanged discs. The backup check restored 8,500 discs from a 2,341,269-byte export.

At `d17a9821d`, the populated database benchmark ran in baseline, updated, updated, baseline order with four saved inventories of 2,000 discs each. Each number below is a median of seven mounts after two warm-ups.

| Operation (ms) | Baseline runs | Updated runs |
| --- | ---: | ---: |
| Synchronous mount | 7.34, 7.20 | 7.28, 6.99 |
| Flush an unchanged backup | 3.18, 4.06 | 0.01, <0.01 |

Mount times were close. Skipping the backup comparison for clean data made the largest difference. This fixture measures a clean flush separately from mounting and does not time the compression of an edited inventory.

### Inventory

The 2,000-disc browser fixture at `f26e4668a` spent 3,216 ms on main-thread tasks during the first scroll and 3,045 ms during the repeat, down from 4,711 and 4,930 ms. The filter drawer opened in 33 ms and the disc editor in 40 ms, down from 41 and 55 ms. In a separate 500-W-Engine inventory, the first editor appeared in 8 ms, down from 14 ms. These are single runs. Use the commands below for repeated measurements.

### Scanner

The [scanner profiler](../libs/zzz/disc-scanner/README.md) at `47d8793c7` matched all four baseline pixel hashes and OCR box counts. Time to first preview changed from 425.7 to 271.7 ms on upload and from 441.1 to 270.4 ms on simulated capture. Neither worker path encoded PNGs on the main thread. The capture fixture uses a canvas stream, so these numbers exclude live desktop sharing.

## Issue #124 results

The comparison used `9ef031ecd` and `126859d09` on Windows with a Ryzen 7 9800X3D, Node 26.15.0, Vite 8.4.1 and Chromium 159.0.8154.6. Both production builds used the same seed-42 driver and local fixtures. Times below are medians of seven runs after two warm-ups. Some local validation ran concurrently, so small differences can reflect machine load.

| Browser measurement (ms)       | Baseline | Updated |
| ------------------------------ | -------: | ------: |
| 4+2 search, 500 discs          |    3,698 |     182 |
| 4+2 search, 1,000 discs        |    8,626 |     822 |
| 4+2 search, 2,000 discs        |   24,308 |   5,383 |
| Unrestricted search, 100 discs |      344 |     193 |
| Home with release notes        |      624 |     464 |
| Home blocking                  |       50 |       7 |
| Direct Optimize                |    1,401 |     740 |
| First Optimize from Home       |      744 |     396 |
| First Settings from Home       |      219 |      90 |
| First Discs from Home          |       53 |      56 |
| First Disc Editor open         |       28 |      43 |

Searches end when the top five are saved. The grouped runs used eight workers. The smaller unrestricted search used the driver's default worker selection. All four comparisons matched the ranked disc IDs and scores exactly. A separate one-worker run at 500 discs also matched. Equal scores now follow candidate input order across worker counts. The first progress message at 2,000 discs took 154 ms, up from 60 ms. The same run's ten filter edits took 444 ms, up from 333 ms, with no measured blocking in either sample. These edits and cancellation run once per search session.

The cold Disc Editor pays for loading its code on demand. The closed editor keeps only the screenshot paste listener active. Keyboard users can now focus the set name before the agent picker, inspect its bonuses and press Escape to dismiss them. The browser check follows that sequence in both directions across a virtual row boundary.

At 2,000 discs the first and repeat scroll passes used 2,916 and 2,670 ms of main-thread task time, down from 9,476 and 9,450 ms. The frame gap at p95 fell from 50 to 17 ms in both passes. Retained page heap fell from 24 to 11 MiB. The unchanged-filter run measured 19 to 23 ms for the drawer and 25 to 15 ms for the editor after warm-up, with zero median blocking.

### JavaScript and assets

The `payload` run measured the following JavaScript bytes. Home includes the rendered release notes. The other rows count additional bytes on a first visit from Home. This includes dynamic imports through the ready marker. The statically reachable entry alone measured 951,679 bytes, or 278,111 gzipped.

| Destination | Baseline raw | Updated raw | Baseline gzip | Updated gzip |
| ----------- | -----------: | ----------: | ------------: | -----------: |
| Home        |    2,972,694 |   1,155,876 |       571,244 |      343,045 |
| Characters  |    2,023,324 |     503,061 |       256,081 |      109,485 |
| W-Engines   |      265,306 |     252,957 |        77,681 |       73,782 |
| Settings    |      259,765 |      86,489 |        75,560 |       28,046 |
| Optimize    |    2,065,150 |   1,043,122 |       269,410 |      259,390 |
| Discs       |      261,265 |     263,071 |        76,263 |       84,273 |

Home requested 18 JavaScript files, up from two. The extra Discs payload reflects dependencies that previously shipped with Home. Local file interception excludes real network latency. Both English and German runs saw one release request and zero missing local resources. Redundant writes of identical stored discs fell from 2,000 to zero. A 2,341,288-byte backup restored all 8,500 discs, W-Engines and teams in a fresh context.

The build emitted 729 WebP files and five public PNGs totaling 18.1 MB, down from 152.9 MB for the original PNG and WebP files. The source PNGs and externally hosted portraits are unchanged. Seven variable font files total 218,512 bytes. The original 42 WOFF and 42 WOFF2 files totaled 1,335,948 bytes.

### Setup, imports and scanning

The separate grouped setup benchmark matched the hashes of all allocations at every size. At 2,000 discs it covered 14,880 groups and 18,911,707,035 combinations. Computing bounds and ordering groups increased synchronous setup from 6.91 to 14.83 ms. The browser search times above include that cost.

At 2,000 discs the initial scanner import preview took 9.41 ms, down from 300.04 ms. Toggling the keep-missing option reused the prepared upload and took 3.69 ms, down from 336.11 ms. The populated-database benchmark measured 7.58 ms for startup, 0.01 ms for cached Settings summaries and 3.35 ms for the deferred backup comparison.

The scanner compared uploads and simulated canvas capture using the same fixtures. Extracted results, warnings, overlay positions and pixel hashes matched. The second preview took 249 ms for upload and 236 ms for capture, down from 366 and 375 ms. The first previews took 368 and 364 ms, compared with 368 and 380 ms on the baseline. First-scan timings varied between runs. The scanner still uses PNG for OCR because the BMP trial changed transparent pixels. Live desktop sharing was outside this test.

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
```

Use the same bundled script on the comparison build. Use `6e9de215d` or later for grouped search because the original baseline can skip legal results. Match ranked scores and disc IDs before comparing speed. The argument after inventory size selects the number of repetitions. The default is nine, discarding the first two and reporting the median of seven. Use one for a smoke test. For a search, a further optional argument selects and verifies the worker count. Use a fixture large enough to keep that many workers busy.

For search runs the profiler serves the compiled nested worker script on a temporary loopback port. Chromium can bypass Playwright interception for that request. `workers` records the requested solver count and `created` counts page-level workers, including the coordinator. `dispatch` measures time from clicking Optimize to sending the first request. Grouped runs also cancel at the first opportunity and again after dispatch, checking for orphaned page workers and unwanted saves.

The following checks use temporary browser contexts.

- `partitioned` combines a four-piece Branch & Blade Song filter, rainbow off-pieces and three W-Engines including two identical copies. Compare the ranked W-Engine IDs, disc IDs and scores across worker counts and revisions. Two copies can tie with exactly the same six discs.
- `workspace` navigates the target picker with the keyboard and dismisses it without changing the saved target. It checks that an owned W-Engine and one with an active conditional share a specialty formula chunk and load their individual UI sheets. Show all loads the remaining specialty groups and the third UI sheet. It starts a search, switches to Setup and verifies the saved results on returning to Optimize. It opens the first build’s stat changes and full calculation sheet, equips the build, then uses Undo from Setup and checks that the original stat changes return. Finally, it searches the Add Character dialog, dismisses it with Escape and opens the same saved target in the roster editor.
- `locales` visits Home and every main route in English and German. It verifies the inventory label, checks for missing resources and duplicate release requests, and allows only the active team's generated text and German common strings over HTTP before hover. It also checks that the build omits bundled and unused locale files.
- `payload` checks that Home requests the Markdown renderer while the release fetch is pending, that hover and keyboard focus prefetch routes, and that a direct roster link loads its editor alongside validation without fetching W-Engine UI. It then records successful JavaScript responses in a fresh context for each route. It reports Home including release notes, followed by the additional files requested through each route's ready marker, including dynamic imports. The byte counts use the local files, with gzip level 6 applied separately to each file. It also counts attempts to overwrite an identical stored Drive Disc.
- `wengines` jumps to the final equipment card and checks Tab and Shift+Tab through the previous Edit button, the final name button and the owner field. It assigns Anby with the keyboard, checks the lock button’s pressed state before and after a phone resize, then opens the editor. It reopens the selection modal and verifies that the search survived.
- `backup` downloads at least 2 MB of JSON, restores it in a fresh browser context, reloads and compares disc IDs, stats, agents, W-Engines, teams and a saved build with all six disc references. It checks that an uploaded file stays out of the paste field.

Run `node tools/scripts/measure-startup.mjs --check` to test the production dependency graph and detect accidental inclusion of a synthetic build environment value. Compare the entry graph and the graph including Home separately so deferring the Home route cannot hide a larger landing page.

- Route runs start a new context for each first visit. Home readiness includes patch notes and header counts. Direct navigation and the first Optimize visit check Anby's saved Turbo Volt target and frame. Discs includes the first drawer, duplicate dialog and editor opens. Times in milliseconds end at the next animation frame after the expected content appears. Blocking is the sum of long-task time above 50 ms.
- The grouped run toggles equipped discs ten times and cancels one search before repeating the timed searches. These initial interaction costs are single measurements. Each search goes from the Optimize click to worker readiness, the first message with nonzero completed or skipped work, and saving the five ranked results. The script checks termination on cancellation, reuse of idle workers on repeat searches, slots, set distribution, distinct builds and score order. `workers` counts workers initialized for the search and `created` counts new workers. This fixture uses the real agent formula. The separate setup benchmark uses a two-stat objective and stub workers.
- For Settings, upload a scanner export of the same inventory, toggle both options through all four combinations, then cancel. Confirm a fresh preview, reload, swap to a second database and back, and compare the export. In an isolated test profile also download a backup, delete the fixture, restore the download and reload. Check character equipment, team frames and disc IDs throughout.

These measurements describe one machine. CPU contention, browser caching and the selected number of workers all affect them. Keep timing thresholds out of correctness tests.

## Search results in Chromium

The grouped comparison used the corrected baseline `6e9de215d` and the integrated solver at `3894c900d`. Both ran eight real workers on Windows 11 with a Ryzen 7 9800X3D, Node 26.15.0 and headless Chromium 159.0.8154.6. Each cell gives baseline → candidate in milliseconds. Each pair returned identical ranked scores on all nine runs.

| Discs | First worker message | First progress |  Saved top five | Ten edits | Edit blocking | Cancel |
| ----: | -------------------: | -------------: | --------------: | --------: | ------------: | -----: |
|   500 |              85 → 29 |       104 → 43 |   4,192 → 4,019 | 443 → 486 |         0 → 0 |  2 → 0 |
| 1,000 |             211 → 34 |       235 → 44 |   8,887 → 8,444 | 673 → 400 |        85 → 0 |  2 → 0 |
| 2,000 |             384 → 39 |       421 → 52 | 21,564 → 21,362 | 804 → 447 |       169 → 0 |  2 → 1 |

The first three columns are medians. Ten edits include two animation frames per toggle. Cancellation measures the click through the final worker termination call, rounded to milliseconds. The edit and cancellation figures are individual samples. At 500 discs the edit sample was slower. Overall search time is dominated by worker computation. An earlier 500-disc comparison during concurrent builds took 5,117 → 5,759 ms. Small differences in elapsed time were sensitive to other work on the machine.

The unrestricted 100-disc comparison used the same baseline and the integrated grid build at `b0f8f64c0`. It returned the same top five with eight workers before and five after the work-based cap. First progress took 70 ms on both. Saving took 352 → 322 ms. See [the solver benchmark](../libs/zzz/solver/README.md) for the separate setup measurements, including unrestricted timing variability and the score-58 regression.

On the 500-disc fixture, choosing one worker manually reproduced all five scores from the eight-worker run. Both finished at 100% progress. Reloading and importing the same 500 discs twice preserved the saved scores, W-Engine and all six slot references in each build.

For an empty-result check, set a minimum final ATK of 1,000,000 on the 500-disc fixture. Starting a search displayed “No builds match your filters.” Deleting that constraint and starting again saved five distinct results. Interrupting startup at the second worker, cancelling and immediately restarting, and navigating away each released the old pool without saving a stale result. A fresh search then succeeded. Reopening Optimize labels persisted results as previous searches because their input configuration is not stored with them.

## Startup and navigation

The production runs alternated between `ac705c483` and `b0f8f64c0` on the same machine and browser as the searches above. Four populated databases held 2,000, 2,002, 2,003 and 2,004 discs. Baseline and candidate both restored the saved target, conditional and equipment. With each slot active in turn, the candidate showed the expected name and counts on home and after reload, without visiting Settings or overwriting inactive inventories.

| Median in ms                   | Baseline | Integrated |
| ------------------------------ | -------: | ---------: |
| Home ready with active counts  |      864 |        637 |
| Home blocking                  |      229 |         59 |
| Direct Optimize link           |    1,763 |      1,458 |
| First Optimize visit from home |      720 |        795 |
| First Settings visit from home |       79 |        168 |
| First Discs visit from home    |       76 |         52 |
| Open filter drawer             |       26 |         23 |
| Open duplicate review          |       73 |         28 |
| Open disc editor               |       28 |         30 |

The production manifests gave 4,849,685 → 2,971,736 minified startup bytes and 785,771 → 570,993 gzip bytes. Follow the entry's `imports` recursively in Vite's `--manifest` output, count each JavaScript file once, strip the source map comment and use gzip level 6 on each file. A first Optimize visit then added 60,179 → 269,000 gzip bytes. The [home](../libs/zzz/page-home/README.md) and [validation](../libs/zzz/formula/README.md) comparisons isolate the two import changes in builds with source maps disabled. Settings now loads inactive databases on first access. In a separate comparison immediately around deferred hydration, median home readiness went from 896 to 685 ms, blocking from 223 to 78 ms and first Settings from 151 to 177 ms.

The Settings check cycled through the four scanner option combinations, cancelled, confirmed a new preview and reloaded. A version 3 inactive database migrated once on opening Settings, then retained all 2,002 discs, W-Engine, target and conditional after a switch and reload. Swapping databases twice and restoring a downloaded backup after a reset preserved the fixture's discs, characters and team. See [the database guide](../libs/zzz/db/README.md) for duplication, preview costs and the memory trade-off of the index.

The build at `547bc5ae5` measured 2,971,786 minified bytes at startup (571,015 gzip) using the same manifest measurement. An all-invalid scanner preview left a one-disc inventory intact. With a matching copy that omitted equipment and a rejected row that named a different agent, Anby kept her disc through confirmation and reload. Duplicate review showed five cards in two overlapping groups for three identical copies. After locking, equipping and editing one copy and deleting a different one, the review showed the remaining two cards after reload.

## Scanning and generation

The [scanner checks](../libs/zzz/disc-scanner/README.md) compared decoded pixels, text, warnings and overlay geometry across upload and canvas capture. Repeating the profile after the cancellation fix gave 451 → 414 ms to preview on upload and 452 → 398 ms on capture. OCR round trips took 263 → 258 and 259 → 257 ms respectively. Peak page memory was 57.7 → 31.2 MiB on upload and 49.1 → 32.3 MiB on capture. After closing, both paths retained about 35 → 20 MiB. Other startup changes also affect that measurement. It excludes worker heaps, native images and GPU memory. The corpus uses one real disc with crop and aspect variants plus an invalid image. Live desktop sharing was not measured.

The [generator comparison](../libs/zzz/docs/generator-benchmark.md) covers byte equality, formatter concurrency, changed inputs, repeat writes and failure propagation.

## Unchanged Drive Disc filters

Run `node tmp/profile/run.cjs dist/apps/zzz-frontend filters 2000` on each build with the same bundled script. This mode populates only the active database. It alternates opening More filters and Add disc, closes each with Escape, and checks that the original slot count is still visible. Comparing `ac705c483` with `547bc5ae5` gave 23 → 24 ms to open the drawer and 26 → 19 ms to open the editor. Median blocking was zero in both builds. These times also include changes to the grid and editor.

A separate comparison around the shared totals change used 2,000 discs filtered to slot 1. The inventory and drawer both showed 332 matches. Opening Add disc and dismissing it makes the inventory's parent render again without changing the filters. Across nine cycles of opening the drawer and then the editor, the median of the final seven was 24 ms for the drawer and 22 ms for the editor on both the pre-sharing and shared-count builds. Neither interaction had median blocking above the 50 ms threshold. The shared totals remove a duplicate calculation, with no measurable latency gain in this run. Further caching was deferred to keep equipment changes and database switches visible.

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
