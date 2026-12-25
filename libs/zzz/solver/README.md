# zzz-solver

`createBuildSolver` is the entry for pages. `findBuilds` loads the W-Engine
sheets, runs the search in a worker and names the gear of each build.
`checkLimits` finds which stat limits rule out every build. A solver does one
thing at a time, and `cancel` ends it at any point. `config.ts` is internal,
for the entry, tests and the benchmarks.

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

## Checking the 4+2 regression (#107)

Run from the repository root with dependencies installed.

```sh
node node_modules/vitest/vitest.mjs run --config libs/zzz/solver/vitest.config.mts
node node_modules/vitest/vitest.mjs run --config libs/game-opt/solver/vitest.config.ts
```

The ZZZ test runs `createOptimizeConfig` and awaits `Solver.results`. Node worker
threads run the bundled worker entry point with a Web Worker message adapter.
The existing Game-opt test exercises the worker directly.

On Node 26.15.0, the direct worker test passed at `ac705c483`. With rainbow
disabled and no set preferences, the new top-one test gave Astral Voice 10
points per disc, Bloodwing Nocturne 9 and the W-Engine zero. Only slots 5
and 6 offered Bloodwing Nocturne.

| Coordinator              | Result                                          | Total | Computed | Skipped | Remaining |
| ------------------------ | ----------------------------------------------- | ----: | -------: | ------: | --------: |
| Before (`ac705c483`)     | Empty                                           |     1 |        0 |       1 |         0 |
| With group-local pruning | 58, Astral Voice 1–4 and Bloodwing Nocturne 5–6 |     1 |        1 |       0 |         0 |

## Benchmarking grouped setup (#108)

Run the solver tests above first. Copy `benchmark.ts` and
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

Each timing is the median of seven runs after two warm-ups. Preparation
builds the slot and set index and enumerates 4+2 groups. The coordinator
measurement covers synchronous `Solver` construction. The combined column
uses the elapsed time for both phases in each run. Unrestricted setup covers
the coordinator with global pruning and no groups.

Formula detachment and candidate conversion happen before timing. A stub
replaces the browser worker, excluding startup, message cloning and computation.
Measure time to first progress and end-to-end search separately in the browser.

### Local results

Windows 11 Pro, Ryzen 7 9800X3D, Node 26.15.0, esbuild 0.28.2. Each cell
shows baseline → indexed setup in milliseconds, with the candidate run first.

| Discs | Group preparation |   Coordinator |      Combined |  Unrestricted |
| ----: | ----------------: | ------------: | ------------: | ------------: |
|   500 |      21.92 → 4.49 |  80.41 → 0.91 | 100.69 → 5.65 |   3.86 → 3.97 |
| 1,000 |      37.52 → 4.03 | 240.23 → 1.52 | 280.05 → 8.70 |  9.81 → 12.28 |
| 2,000 |     135.54 → 7.09 | 552.41 → 1.42 | 676.23 → 8.41 | 22.27 → 19.23 |

All three digests matched. In order of increasing inventory size, the 9,535,
14,415 and 14,880 groups represented 4,779,909, 294,498,873 and 18,911,707,035
combinations. Each group holds seven references to shared ID lists. Callers
must supply IDs from the corresponding candidate slots and treat the lists
as read-only. This avoids rebuilding a flat set and rescanning the inventory.

Other tasks saturated the CPU during measurement. Running the baseline first
also reduced grouped setup at 1,000 and 2,000 discs (293.88 → 7.20 and
593.48 → 5.83 ms). Unrestricted results were noisier. At 1,000 discs that
pair took 10.55 → 21.80 ms. Repeating just the unrestricted loop in both
orders gave 9.23 → 11.00 and 10.48 → 11.84 ms. Recheck on an idle machine
before drawing conclusions about small differences in global pruning.

A repeat after integrating the worker limit and cancellation changes gave the
following medians with the corrected baseline first. The three SHA-256 digests
still matched. Setup uses stub workers throughout this comparison. See
[the production runs](../../../docs/zzz-performance.md) for click-to-progress
times, manual worker selection and completion with real browser workers.

| Discs | Group preparation |   Coordinator |      Combined |  Unrestricted |
| ----: | ----------------: | ------------: | ------------: | ------------: |
|   500 |      11.66 → 7.37 |  57.95 → 1.04 |  70.00 → 8.42 |   3.32 → 5.17 |
| 1,000 |      31.07 → 5.06 | 226.31 → 1.47 | 261.83 → 6.46 | 11.99 → 11.22 |
| 2,000 |      48.74 → 3.75 | 410.38 → 1.25 | 479.10 → 5.03 | 19.37 → 21.54 |

## Benchmarking whole searches (#756)

`searchBenchmark.ts` runs complete searches with the real coordinator and
eight workers, in Node threads. Run it from the repository root. The optional
arguments are the number of runs, the inventory sizes, and a part of the names
of the targets to run, such as `support`.

```sh
node_modules/.bin/esbuild libs/zzz/solver/searchBenchmark.ts --bundle --platform=node --format=esm --outfile=tmp/solver-search.mjs
node tmp/solver-search.mjs 2 500,1000,2000
```

It searches the best five 4+2 builds for Ellen with one W-Engine, no set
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

The mixed case was added later (#758), on a computer that wasn't idle. In those
runs, three hits in the same state took 0.18, 1.66 and 4.35 seconds.

Several hits take longer because their sum has looser bounds, so more builds
have to be computed: at 2,000 discs about 0.5, 2.1 and 5.6 million of 18.9
billion.

Before searches could have several hits (`1d4802fe6`), one hit took as long
and gave the same best scores. These are the medians of three alternating
processes, each the median of five runs:

| Discs | Before | After |
| ----: | -----: | ----: |
|   500 |   0.09 |  0.07 |
| 1,000 |   0.31 |  0.30 |
| 2,000 |   0.89 |  0.87 |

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

Searches for the own target don't take this path. In the same runs, alternating
with a build from before the second stat, they gave the same best scores. The
times were faster in some cases and slower in others, which the load explains:

| Discs |       1 hit |        3 hits | 3 hits, mixed |        5 hits |
| ----: | ----------: | ------------: | ------------: | ------------: |
|   500 | 0.07 → 0.07 |   0.16 → 0.15 |   0.18 → 0.15 |   0.40 → 0.35 |
| 1,000 | 0.58 → 0.44 |   2.35 → 1.57 |   1.99 → 1.49 |   5.28 → 4.48 |
| 2,000 | 1.84 → 2.14 |  8.49 → 11.39 |   9.13 → 7.55 | 22.12 → 17.85 |
