# ZZZ database

## Inventory benchmark

Run from the root with dependencies installed. Copy the benchmark source into the same location on the baseline revision before bundling it there.

```sh
node_modules/.bin/esbuild tools/scripts/benchmark-discs.ts --bundle --platform=node --tsconfig=tsconfig.base.json --outfile=tmp/discs.cjs
node tmp/discs.cjs
```

The benchmark uses development discs with seed 42. Each number is the median of seven runs after two warm-ups. It checks the ordered groups against the original review loop before timing. These measurements exclude the dialog render.

On Windows with Node 26.15.0, the original scan at `6e9de215d` took 5.97, 17.39, 149.98 and 363.18 ms at 500, 1,000, 2,000 and 4,000 discs. The indexed scan took 0.36, 0.88, 4.78 and 6.03 ms. Other tasks were running on this machine. Recheck locally before comparing absolute times. The index adds temporary storage proportional to inventory size. A bucket full of identical copies still has quadratic output because review shows each copy alongside all later matches.
