# zzz-formula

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
