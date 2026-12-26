# Home page

Run `node tools/scripts/measure-startup.mjs --check` from the repository root to build in memory and verify the startup graph. For a comparison, copy the script to the same location on the base revision and omit `--check`. The script counts every statically reachable chunk once, excludes maps and sums per-chunk gzip sizes at level 6. The [production profiler](../../../docs/zzz-performance.md) also measures the files requested through the first render of the release notes and each route.
