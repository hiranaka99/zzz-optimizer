# ZZZ database

## Inventory benchmark

Run from the root with dependencies installed. Copy the benchmark source into the same location on the baseline revision before bundling it there.

```sh
node_modules/.bin/esbuild tools/scripts/benchmark-discs.ts --bundle --platform=node --tsconfig=tsconfig.base.json --outfile=tmp/discs.cjs
node tmp/discs.cjs
```

The benchmark uses development discs with seed 42. Each number is the median of seven runs after two warm-ups. It checks the ordered groups against the original review loop before timing. These measurements exclude the dialog render.

On Windows with Node 26.15.0, the original scan at `6e9de215d` took 5.97, 17.39, 149.98 and 363.18 ms at 500, 1,000, 2,000 and 4,000 discs. The indexed scan took 0.36, 0.88, 4.78 and 6.03 ms. Other tasks were running on this machine. Recheck locally before comparing absolute times. The index adds temporary storage proportional to inventory size. A bucket full of identical copies still has quadratic output because review shows each copy alongside all later matches.

## Database startup and first Settings visit

Run the [provider benchmark](../../../apps/zzz-frontend/src/databases.bench.ts) from the repository root. For a comparison, copy just that fixture to the same path on the baseline revision and use the same dependencies and machine.

```sh
cd apps/zzz-frontend
../../node_modules/.bin/vitest bench --run databases.bench
```

The fixture populates four databases with 2,000 development discs each (seed 42), one agent and one W-Engine. Slot 3 is active. Each run mounts a fresh provider over the saved inventories and checks all four names and counts. Timings are medians of seven runs after two warm-ups.

The counts timer stops when a consumer can read the active inventory. Startup covers that same interval through the end of the synchronous mount. Settings measures the additional time to read all four summaries for the first time. The fixture uses jsdom. For route loading, rendering and browser long tasks, see [the production browser checks](../../../docs/zzz-performance.md).

Back-to-back runs on Windows 11, Ryzen 7 9800X3D, Node 26.15.0 and Vitest 5.1.2 gave the following medians in milliseconds.

| Measurement | Before (`8194023e0`) | Deferred inventories |
| --- | ---: | ---: |
| Active counts ready | 196.04 | 34.34 |
| Synchronous startup | 196.27 | 34.63 |
| First Settings summaries | 0.35 | 78.49 |

Other tasks were running on the machine. An earlier comparison at `6e9de215d` measured 114.13 ms and 37.30 ms for startup, so repeat locally before drawing conclusions about the size of the gain. Settings now pays for reading and validating three inventories on first access. Later reads reuse those instances. Comparing the active backup still requires decoding it, but catches changes to teams and saved builds even when the last edit timestamp stays the same.
