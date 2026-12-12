# zzz-formula

This library was generated with [Nx](https://nx.dev).

## Generating formula metadata

Run `nx run zzz-formula:gen-file` to update the per-sheet formulas, buffs and conditionals and the saved target catalog in `src/meta`. See [the generator checks](../docs/generator-benchmark.md) for output verification and timing.

## Generating template sheets

Run `nx generate @genshin-optimizer/zzz/formula:gen-sheet <char|wengine|disc> <name>` to generate a single template.

Run `nx generate @genshin-optimizer/zzz/formula:gen-all-sheets` to generate all missing templates. Both sheet generators update the shared metadata indexes, including `src/meta/conditionals.ts`. This index imports each sheet's conditionals directly. Run the generator twice on unchanged input and compare the generated files to check repeatability.

## Restoring saved teams

Import runtime helpers from `@genshin-optimizer/zzz/formula/validation` when restoring saved teams. This keeps the target catalog and conditionals available before the user opens Optimize. The calculator, formula listings and buffs load with the screens that use them.

Run `node tools/scripts/measure-startup.mjs --check` from the repository root to verify the production graph. The script follows static imports and counts each JavaScript chunk once. To compare with an earlier revision, run the same script there without `--check`.

On Windows with Node 26.15.0 and Vite 8.4.1, the isolated validation change against `8194023e0` deferred 134,143 gzipped bytes from startup. A first visit to Optimize after home required 133,012 more gzipped bytes. Both builds excluded source maps and used gzip level 6 per chunk.

| JavaScript                      | Before (bytes) | After (bytes) | Before gzip (bytes) | After gzip (bytes) |
| ------------------------------- | -------------: | ------------: | ------------------: | -----------------: |
| Startup                         |      4,575,518 |     2,971,458 |             704,904 |            570,761 |
| Additional first Optimize visit |        468,510 |     2,061,621 |             134,886 |            267,898 |

## Running unit tests

Run `nx test zzz-formula` to execute the unit tests via [Vitest](https://vitest.dev/).

### Run tests in watch mode

Run `nx run zzz-formula:test --watch`
