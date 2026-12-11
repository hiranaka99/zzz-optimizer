# Checking generated stats and formula metadata

Use Node 26 and the locked dependencies from the repository root. Initialize the pinned HakushinData submodule with `git submodule update --init libs/zzz/dm/HakushinData`. The two commands below call the Nx executors directly in disposable workspaces, bypassing Nx caching. They leave the source checkout and submodule untouched.

```sh
node --test tools/scripts/zzz-generators.test.cjs
node tools/scripts/zzz-generators.cjs
```

The tests compare each output byte with the checked-in LF version, then set the modification times to a fixed past date and repeat. They vary Weeping Cradle's base ATK and stack limit in temporary copies and check that invalid Biome configuration rejects both executors.

For a comparison, copy `tools/scripts/zzz-generators.cjs` and `tools/scripts/run-zzz-generator.cjs` to the same paths in the baseline checkout. Run the benchmark in both checkouts with identical input files, dependencies and machine settings. Check the output file counts and SHA-256 digests before comparing timings. On Windows, the first real generation after a CRLF checkout can still normalize outputs to LF.

Each timed run includes a fresh Node process, executor imports, formatting, output writes and process exit. Fixture setup and output verification are outside the timer. The benchmark discards two warm-ups and reports the median of seven runs. For each run it records the following measurements.

- `launches` counts Biome CLI invocations. Each CLI wrapper runs one native Biome process.
- `peak` counts simultaneously active CLI jobs. A safety limit of four protects shared machines on the old implementation.
- `outstanding` measures peak requested concurrency, including jobs queued at the limit.
- `writes` counts destination files whose timestamps changed, including newly created stats files on the first run. The formula fixture starts with the existing metadata tree because the executor imports its catalog.

The batched executors stage inputs under `tmp` and publish only changed outputs after Biome succeeds. This trades temporary disk I/O for fewer processes. Staging and cleanup are included in wall time. The write count covers published outputs only.

## Local results

These runs used Windows 11, Node 26.15.0, Biome 2.6.10 and HakushinData `c89ce79ab` on a shared machine with 16 logical processors. The comparison used the generator inputs from `6e9de215d`. Each row shows seven measured repetitions after two warm-ups. The ranges reflect substantial machine contention. The baseline times include the four-job safety limit.

| Generator | Version  | Median (ms) |     Range (ms) | Launches | Peak active | Peak requested | Repeat writes |
| --------- | -------- | ----------: | -------------: | -------: | ----------: | -------------: | ------------: |
| Stats     | Baseline |      13,140 |   6,902–43,364 |      210 |           4 |            106 |           211 |
| Stats     | Batched  |       4,650 |    3,970–5,927 |        1 |           1 |              1 |             0 |
| Formula   | Baseline |      61,938 | 30,895–113,867 |      616 |           4 |            205 |           616 |
| Formula   | Batched  |      14,673 |  10,337–30,939 |        1 |           1 |              1 |             0 |

Both versions produced identical bytes for the 203 individual stats files, seven data indexes and combined stats, and for all 826 files in the original metadata tree. The 616 generated metadata files comprise three files per sheet for 205 sheets plus the formula catalog.

After #112 landed, a separate comparison against `2d1b73329` covered all 827 metadata files, including the conditionals index maintained by the sheet generators. Both trees matched byte for byte (SHA-256 `eaa5589db2fb12b5b7781b7795bc1118d8d060c1d5c571bce571e0e117d6fa9e` for the concatenated files in sorted path order). Repeat writes dropped from 616 to zero.
