# zzz-formula

This library was generated with [Nx](https://nx.dev).

## Generating formula metadata

Run `nx run zzz-formula:gen-file` to update the per-sheet formulas, buffs and conditionals and the saved target catalog in `src/meta`. See [the generator checks](../docs/generator-benchmark.md) for output verification and timing.

## Generating template sheets

Run `nx generate @genshin-optimizer/zzz/formula:gen-sheet <char|wengine|disc|bangboo> <name>` to generate a single template.

Run `nx generate @genshin-optimizer/zzz/formula:gen-all-sheets` to generate all missing templates. Both sheet generators update the shared metadata indexes, including `src/meta/conditionals.ts`. This index imports each sheet's conditionals directly. Run the generator twice on unchanged input and compare the generated files to check repeatability.

## Restoring saved teams

Cold database hydration uses `@genshin-optimizer/zzz/formula/persistence` to check saved data without loading the formula catalog. Characters and Optimize mount `ValidatedTeams` to apply `@genshin-optimizer/zzz/formula/validation` to the current slot before calculators read it. This repairs team targets, conditionals and generated build targets once and enables catalog validation for subsequent edits. Outside React, pass the validation module to `database.enableFormulaValidation` or as the third constructor argument when the catalog is already available.

The roster checks names, dimensions and allowed overrides against the generated target index. The calculator shares that index and loads the corresponding combat tags when needed. The conditional catalog stores each distinct rule once. Run the formula generator after changing listings or conditionals to keep these files in sync.

Read a squad's target with `getTeamTarget` from `@genshin-optimizer/zzz/db`: its hits, and the settings they share. `resolveOptTarget` in `@genshin-optimizer/zzz/formula-ui` adds the calculator tag of each hit that is available. This needs the full catalog.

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
