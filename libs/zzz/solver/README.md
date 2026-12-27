# zzz-solver

`createBuildSolver` is the entry for pages. `findBuilds` loads the W-Engine
sheets, runs the search in a worker and names the gear of each build.
`checkLimits` finds which stat limits rule out every build. A solver does one
thing at a time, and `cancel` ends it at any point. `config.ts` is internal,
for the solver and its tests.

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

Each group holds seven references to shared ID lists. Callers must supply IDs
from the corresponding candidate slots and treat the lists as read-only.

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

## Benchmarking whole searches (#756)

`searchBenchmark.ts` runs complete searches with the real coordinator and
up to eight workers in Node threads. Run it from the repository root. The
optional arguments are the number of runs, the inventory sizes, and part of a
target name such as `support`.

```sh
node_modules/.bin/esbuild libs/zzz/solver/searchBenchmark.ts --bundle --platform=node --format=esm --outfile=tmp/solver-search.mjs
node tmp/solver-search.mjs 2 500,1000,2000
```

It searches the best five 4+2 builds for Ellen with one W-Engine, no set
preferences and no stat limits. `benchmarkInventory.ts` uses seed 42 for each
inventory size. The targets are one direct hit, three direct hits, and those
three with an Attribute Anomaly and a Disorder, each with its own count. In
the mixed case, the enemy isn't Stunned for one of the three. Each time is
that of the fastest run after a warm-up. Run on an idle computer to limit
interference from other work.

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
