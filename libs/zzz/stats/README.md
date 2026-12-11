# zzz-stats

This library was generated with [Nx](https://nx.dev).

## Building

Run `nx build zzz-stats` to build the library.

## Checking generated data

Run `nx run zzz-stats:gen-file` to refresh the individual stats, combined stats and data indexes. See [the generator checks](../docs/generator-benchmark.md) for output verification and timing.

## Generating template maps

Run `nx generate @genshin-optimizer/zzz/stats:gen-map <char|wengine|disc> <name>` to generate a single template.

Run `nx generate @genshin-optimizer/zzz/stats:gen-all-maps` to generate all missing templates.
