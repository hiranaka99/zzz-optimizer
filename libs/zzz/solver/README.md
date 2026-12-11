# zzz-solver

The ZZZ solver supplies the legal Drive Disc groups to the shared Game-opt solver.
Each grouped search prunes candidates inside its workers, where all replacements
are eligible for the same slots. Unrestricted searches also prune globally.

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

| Coordinator | Result | Total | Computed | Skipped | Remaining |
| --- | --- | ---: | ---: | ---: | ---: |
| Before (`ac705c483`) | Empty | 1 | 0 | 1 | 0 |
| With group-local pruning | 58, Astral Voice 1–4 and Bloodwing Nocturne 5–6 | 1 | 1 | 0 | 0 |
