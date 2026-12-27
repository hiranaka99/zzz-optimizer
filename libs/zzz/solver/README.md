# zzz-solver

`createBuildSolver` is the entry for pages. `findBuilds` loads the W-Engine
sheets, runs the search in a worker and names the gear of each build.
`checkLimits` finds which stat limits rule out every build. A solver does one
thing at a time, and `cancel` ends it at any point. `config.ts` is internal,
for the entry, tests and the benchmarks.

`createBuildSolver()` and `new OptimizeRunner()` use the TypeScript coordinator.
For an experiment, pass either one `{ experimentalBackend: createWorker }`.
The runner calls `createWorker` lazily and reuses the coordinator until idle
timeout, cancellation or failure. Each call must return a fresh worker that
accepts `OptimizeRequest | StopRequest` and sends `OptimizeResponse`. Keep
`new Worker(new URL('./example.ts', import.meta.url), { type: 'module' })`
inside the factory so Vite can bundle the worker. The Node test adapter
resolves child worker URLs relative to the module that creates them.

The `target` of a search is a list of frames, each a formula with a
multiplier. The score of a build is the total of these formulas, each times
its multiplier. A frame reads the conditionals of `preset0` unless it names
another preset. `hitFrames` can list frames of the target again, to get what
each adds to the builds found. They are only evaluated for those builds, after
the search.

With a `secondStat`, `findBuilds` searches twice (`secondStat.ts`). The first
search finds the best score, as always. The second one looks for the most of
the stat among the builds that reach that score, with the score as another
limit. The page sees one search, with one progress and one end. Scores count
as equal if they are within `scoreTolerance`, which only covers rounding. If
the first search already lists every build with the best score, there is no
second one. When there are fewer of them than requested, the next best builds
of the first search fill the list.

`gearCanChange` says whether any choice between the eligible gear changes the
score at all. It compares bounds, so it needs no search.

The ZZZ solver supplies the legal Drive Disc groups to the shared Game-opt solver.
Grouped searches fold branches over the union of eligible items, share formula
graphs across allocations with the same set bonuses, and dispatch groups in
descending order of their score bounds. The coordinator first checks stat
filters over the eligible union. Each specialized graph determines which
stats affect dominance. Shared slot lists reuse pruning decisions when the
stat directions, linear projections and rounding margins agree. Replacements
must belong to the same list. A weaker disc can still be required in another
allocation. Workers can prune further after specializing a group. Unrestricted
searches prune dominated candidates globally.

When several W-Engine configurations are eligible, the coordinator bounds
each configuration over all eligible discs. It expands configurations in
descending bound order as workers request work, skipping those strictly below
the current cutoff. Identical copies share a slot list. The original slot
order determines ties even when those copies are separated in the inventory.

With rainbow enabled and a four-piece filter, each build belongs to the
assignment of its first four matching slots. Only slots after the fourth
match can contribute a fifth or sixth piece. A required two-piece set must
fill both off-slots unless the four-piece set itself satisfies that filter.
Matching off-slots form ordinary 4+2 groups. Five and six matches have
their own groups. All remaining builds share one 4+1+1 group per assignment.
The evaluator checks that the two set IDs differ as soon as both are known.
Progress excludes equal pairs even when a worker skips an entire prefix.

For one-hot set columns across six slots, a sum can include at most three
pair bonuses, or one four-piece bonus and two pairs including its own.
The coordinator and compiled worker use this limit without reordering
additions. For deferred W-Engines the coordinator also maximizes weighted
stats and bonuses together over disjoint subsets of the six slots.

For products of nonnegative factors, the coordinator uses AM-GM with
midpoint anchors. It maximizes the resulting linear combination once per
shared bucket and formula, so competing main stats must come from the same
disc. A secant bounds positive fractions and a McCormick envelope bounds
bilinear terms. Unsupported shapes retain interval bounds. Workers retain
the original scoring graph and reject only bounds strictly below the cutoff.

## Experimental Rust WASM Search

Build from the crate directory so rustup and Cargo pick up its pinned toolchain
and SIMD target flags. The default TypeScript site and tests require no Rust
installation. With rustup installed, run the following from the repository root.

```sh
cd libs/zzz/solver/wasm
cargo test --locked
cd ../../../..
node tools/scripts/check-zzz-wasm.mjs
ZZZ_WASM=only node node_modules/vitest/vitest.mjs run --config libs/zzz/solver/vitest.config.mts
ZZZ_WASM=1 node node_modules/vitest/vitest.mjs run --config libs/zzz/solver/vitest.config.mts
node tools/scripts/measure-startup.mjs --check --compare-wasm
```

In PowerShell, set `$env:ZZZ_WASM` to `'only'` or `'1'` before the respective
Vitest command, then run `Remove-Item Env:ZZZ_WASM`. Rebuild after editing Rust.
Vite and the Node test workers use the same ignored release artifact in the
crate's `target` directory. The CI job and local check build
the locked release again in a clean target directory and compare its bytes.
For a quicker rebuild, run `cargo build --locked --release --target wasm32-unknown-unknown`
in the crate directory. For Vitest, `only` replays the original tests with the
Rust coordinator selected. Tests of the underlying Game-opt Solver still
exercise that TypeScript library. The `1` run keeps the TypeScript default and
adds differential and lifecycle tests that explicitly select the Rust worker.

For an experimental production build, set `ZZZ_WASM=1` for the Vite command
only. See the [production profiler](../../../docs/zzz-performance.md#comparing-the-experimental-search-worker)
for side-by-side builds. A caller can also select the backend explicitly.

```ts
import { createBuildSolver } from '@genshin-optimizer/zzz/solver'
import { rustWasm } from '@genshin-optimizer/zzz/solver/wasm'

const solver = createBuildSolver({ experimentalBackend: rustWasm })
```

The Rust backend runs grouped, rainbow and unrestricted Searches with up
to `numWorkers` child workers. Without a four-piece filter, rainbow uses
the unrestricted product and a two-piece filter remains a formula constraint.
The worker supports numeric reads, constants, sums, products, min, max,
sumfrac, threshold, match, lookup and subscript. Interned strings and
missing table entries retain their types through comparisons. ZZZ registers
no JavaScript custom operations.
Unsupported modes and custom functions reject without a TypeScript fallback.

Preparation folds branches, projects affine expressions into candidate
columns, and filters infeasible and dominated choices. Multiple W-Engine
configurations share a basis chosen before filtering. The worker splits
large products and bounds prefixes of smaller ones, including one-hot set
bonuses. It evaluates four builds at a time with two WebAssembly f64x2
vectors. Traversal can change, while addition and tie-breaking keep the
original slot order.

For grouped Searches the coordinator constructs legal products from numeric
set IDs. Each assignment references shared slot lists and graphs specialized
by set counts. Stat limits filter the union once. Dominance decisions are
cached per list and direction signature, excluding distinct off-slots.
Ordinary 4+2 groups choose affine columns using their original ranges before
pruning. Rainbow partitions and multiple W-Engine configurations share a
basis chosen across the eligible union. Workers count only compatible partners
when skipping a prefix, regardless of traversal order.

The Rust coordinator bounds each W-Engine configuration over the eligible
union and expands the most promising one when a worker requests work.
Identical copies share one score. The coordinator restores their original
inventory ranks before updating the cutoff, counting the saved evaluations
as skipped. Each assignment carries that cutoff and any new graphs or lists
the worker needs.

The coordinator divides unrestricted products after normalization and queues
groups in descending bound order. Idle workers take queued work first, then
request a donation from the busiest worker. A worker can give up pending
groups, split branches or an unvisited suffix of a live traversal. A stolen
subtree retains its original group so the receiving worker reconstructs the
same arithmetic before narrowing the rows. Raised cutoffs prune queued,
deferred and active work. Equal bounds stay eligible. If the score bound
admits NaN, one traversal preserves JavaScript insertion order.

Children check a six-millisecond deadline between bounded chunks and yield
to control messages. The coordinator reports progress at 50 ms intervals
and sends a final snapshot on completion or Stop. Stop freezes assignments
and collects each started child's last scores. Children still loading
rejoin the pool only after acknowledging Stop. Cancel and replacement
terminate the coordinator and its children.
The coordinator caches the compiled module, tags child messages by Search
and starts fresh Rust state on reuse. Both the coordinator and surplus
children expire after 30 seconds idle.

The product projection above applies to the shared basis. For ordinary 4+2
groups it orders work, and the worker checks the bound again after choosing
its local affine columns. This protects ties when projection changes the
last bit of a score.

The coordinator converts gear with the same stat helpers as TypeScript. It
keeps string IDs in inventory order and sends numeric columns and a detached
graph to the Rust coordinator. The Postcard encoding in `src/wasm/codec.ts`
follows the Rust field and variant order and preserves f64 bits. Keep both
ends in sync when changing `Search`, `SetRules`, `Node`, `Progress` or `Build`.
Worker initialization, assignments and updates travel as transferable buffers
between Rust instances. The coordinator shares the compiled module by
structured clone. No shared memory or special hosting headers are required.

## Benchmarking grouped setup (#108)

Copy `benchmark.ts` and
`benchmarkInventory.ts` from `libs/zzz/solver` to the same folder in a checkout
of the corrected baseline (`6e9de215d`), and import from `./src/index` there
instead of `./src/config`. Run these commands from each repository root with the
same dependencies and Node version.

```sh
node_modules/.bin/esbuild libs/zzz/solver/benchmark.ts --bundle --platform=node --format=esm --outfile=tmp/solver-setup.mjs
node tmp/solver-setup.mjs
```

The fixture resets the development disc generator to seed 42 for each size.
It uses one W-Engine, top five, ATK + 100 × CRIT Rate (as a fraction), no
set preferences and no stat limits. Compare the SHA-256 values before using
the timings. Each digest covers every allocation's ordered lists of eligible
IDs and its combination count before pruning. The fixture checks the summed
counts against the coordinator's progress total.

Each group holds seven references to shared ID lists. Callers must supply IDs
from the corresponding candidate slots and treat the lists as read-only.

Each timing is the median of seven runs after two warm-ups. Preparation
builds the slot and set index and enumerates 4+2 groups. The coordinator
measurement covers synchronous `Solver` construction. The combined column
uses the elapsed time for both phases in each run. Unrestricted setup covers
the coordinator with global pruning and no groups.

Formula detachment and candidate conversion happen before timing. A stub
replaces the browser worker, excluding startup, message cloning and computation.
Measure time to first progress and end-to-end search separately in the browser.

## Benchmarking whole searches (#756)

`searchBenchmark.ts` runs complete searches with the real coordinator and
eight workers, in Node threads. Run it from the repository root. The optional
arguments are the number of runs, the inventory sizes, and a part of the names
of the targets to run, such as `support`.

```sh
node_modules/.bin/esbuild libs/zzz/solver/searchBenchmark.ts --bundle --platform=node --format=esm --outfile=tmp/solver-search.mjs
node tmp/solver-search.mjs 2 500,1000,2000
```

To compare both backends, prefix the Node command with `ZZZ_WASM=1` or set
`$env:ZZZ_WASM='1'` in PowerShell. For example, run
`ZZZ_WASM=1 node tmp/solver-search.mjs 2 500,2000 '5 hits'`. Each measured
Search must return the same ranked builds. The benchmark reports time through
the first progress message (`readyMs`, including preparation) and completion
(`totalMs`). The additional `limits` and `engines, rainbow` cases use
two-sided stat limits and a four-piece filter with separate W-Engine
configurations and a duplicate, respectively.

The original benchmark searches the best five 4+2 builds for Ellen with one W-Engine, no set
preferences and no stat limits, in the same seeded inventories as above. The
targets are one direct hit, three direct hits, and those three with an
Attribute Anomaly and a Disorder, each with its own count. In the mixed case,
the enemy isn't Stunned for one of the three. Each time is that
of the fastest run, after a warm-up. Other work on the computer slows searches
down several times over, so measure on an idle one.

Windows 11 Pro, Ryzen 7 9800X3D, Node 26.15.1, in seconds:

| Discs | 1 hit | 3 hits | 3 hits, mixed | 5 hits |
| ----: | ----: | -----: | ------------: | -----: |
|   500 |  0.07 |   0.25 |          0.21 |   0.43 |
| 1,000 |  0.38 |   1.63 |          1.38 |   3.55 |
| 2,000 |  0.94 |   4.13 |          4.54 |  12.71 |

Several hits take longer because their sum has looser bounds, so more builds
have to be computed: at 2,000 discs about 0.5, 2.1 and 5.6 million of 18.9
billion.

### Gear for a teammate's target (#755)

The `support` cases search Soukaku's gear for Ellen's hits, once by the hits
alone and once with Energy Regen as the second stat. The conditionals of
Soukaku's buffs are on.

```sh
node tmp/solver-search.mjs 2 500,1000,2000 support
```

Same computer and Node version, in seconds. Each is the fastest of four runs, in
two processes. Other work kept the CPU 60 to 90% busy, so compare the columns
rather than the times:

| Discs | 1 hit | With second stat | 3 hits | With second stat |
| ----: | ----: | ---------------: | -----: | ---------------: |
|   500 |  0.03 |             0.05 |   0.04 |             0.06 |
| 1,000 |  0.14 |             0.32 |   0.20 |             0.31 |
| 2,000 |  1.43 |             2.02 |   1.88 |             2.80 |

The second search computes few builds of its own, at 2,000 discs 0.4 of 43.9
million. The best hit was the same with and without it.
