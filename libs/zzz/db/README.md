# ZZZ database

## When a disc was added

`addedDate` is set once, when a disc is added by hand, by a scan, by a file from another tool or by Live Import. All new discs of one file or one update share it. `DiscDataManager` ignores it in edits, so a disc keeps its date, or stays without one. Discs from before it was stored have none and count as the oldest.

ZOOD files downloaded from the app bring their own dates, and a new disc without one in such a file stays without one. A date in files from other tools is ignored. A disc that matches a stored one keeps the stored date and takes the one from the app's file only if it has none.

The date isn't part of what makes a disc the same. Leave it out wherever discs are compared, as with `lock` and `trash`.

## Inventory benchmark

Run from the root with dependencies installed. Copy the benchmark source into the same location on the baseline revision before bundling it there.

```sh
node_modules/.bin/esbuild tools/scripts/benchmark-discs.ts --bundle --platform=node --tsconfig=tsconfig.base.json --outfile=tmp/discs.cjs
node tmp/discs.cjs
```

The benchmark uses development discs with seed 42. Each number is the median of seven runs after two warm-ups. It checks the ordered groups against the original review loop before timing. These measurements exclude the dialog render.

On Windows with Node 26.15.0, the original scan at `6e9de215d` took 5.97, 17.39, 149.98 and 363.18 ms at 500, 1,000, 2,000 and 4,000 discs. The indexed scan took 0.36, 0.88, 4.78 and 6.03 ms. Other tasks were running on this machine. Recheck locally before comparing absolute times. The index adds temporary storage proportional to inventory size. A bucket full of identical copies still has quadratic output because review shows each copy alongside all later matches.

### Scanner re-import

The same command exports inventories of 500 to 8,500 discs as scanner ZOOD. It checks that both previews report every disc unchanged and preserve the exported discs, including IDs. The `dense` fixture puts 500 distinct Slot 1 discs in each set to exercise crowded matching buckets. `coldInitialPreviewMs` starts with a freshly hydrated inventory and includes building the match index. `initialPreviewMs` measures another upload after the index is available. Both include parsing the file. `keepMissingToggleMs` switches on keeping missing discs while duplicate detection stays enabled. All measurements include creating the preview database and exclude hydration, reading the file, rendering and confirming the import.

Previews copy the active database's maps and share frozen records. Settings clones the upload metadata once and reuses the validated Drive Disc rows when options change. Each preview matches those rows against the current inventory, then replaces only changed records. Matching indexes ordered substat prefixes by level and uses a substat key mask to rule out impossible upgrades. Each import consumes copies independently and reads their current locations.

Previews and staged equipment changes stay in memory until confirmation. Ordinary `SandboxStorage` databases still persist edits. On confirmation, `replaceWith` takes one complete snapshot from the preview, writes changed keys, removes missing rows, and saves the compressed backup and the saved copy of the previous content. Restores use it as well, and `deleteData` runs the same transaction with an empty database. If a write fails, everything it changed is put back, and the order of the records too if there is room to save it. It throws a `CopyNotSavedError` if the change would fit without the saved copy. Slot swaps use the same diff in both directions. When unchanged records need a different order, `zzz_recordOrder` preserves their order across reloads without rewriting the records. Deletions remove IDs from the in-memory order and save the remaining list once per batch.

Collection subscribers use `followStore` to read one final snapshot per manager after a batch. Per-item listeners such as import counters use `followAny` and still receive every change. Edit batches publish snapshots after the metadata update. Live Import and build equips wait for the storage transaction to succeed before publishing.

The Drive Disc storage parser compares canonical JSON tokens while applying the disc rules. Its field order must agree with `DiscDataManager.deCache` because Live Import and build equips compare stored strings before committing. Clean records retain the original string for later backups. Hydration attaches gear to each Agent before freezing the completed record.

With 2,000 discs, median initial preview time fell from 262.77 ms at `bef5a5de4` to 14.66 ms with frozen records. Toggling the option fell from 229.03 ms to 15.66 ms. At 4,000 discs the medians went from 440.05 ms to 30.80 ms and from 317.94 ms to 26.79 ms respectively. These paired runs used Windows and Node 26.15.0 with other work running. Use the same fixture on both revisions for local comparisons.

Paired medians in milliseconds on Windows with Node 26.15.0 and esbuild 0.28.2, comparing `2645926cd` with the indexed import.

| Discs | Initial baseline | Initial indexed | Toggle baseline | Toggle indexed |
| ----: | ---------------: | --------------: | --------------: | -------------: |
|   500 |            52.92 |           73.08 |           50.70 |          88.50 |
| 1,000 |           121.36 |           98.20 |          115.33 |          97.56 |
| 2,000 |           283.71 |          258.55 |          278.63 |         223.02 |
| 4,000 |           902.03 |          535.50 |          942.25 |         566.70 |

The temporary index and input clone cost time and memory even for small files. The savings depend on how many unrelated discs the index can skip. These timings varied with other work on the machine. A second run with the indexed version first also improved both measurements at 2,000 and 4,000 discs. At 4,000, initial preview fell from 1,138.19 to 736.72 ms and refresh fell from 1,040.96 to 560.36 ms. The 500-disc result changed direction between runs.

## Database startup and first Settings visit

Run the [provider benchmark](../../../apps/zzz-frontend/src/databases.bench.ts) from the repository root. Compare the fixture on each revision using the same dependencies and machine.

```sh
cd apps/zzz-frontend
../../node_modules/.bin/vitest bench --run --maxWorkers=1 databases.bench
```

The fixture populates four databases with 2,000 development discs each (seed 42), one agent and one W-Engine. Slot 3 is active. Each run mounts a fresh provider over the saved inventories and checks all four names and counts. Timings are medians of seven runs after two warm-ups.

The counts timer stops when a consumer can read the active inventory. Startup covers that same interval through the end of the synchronous mount. Settings measures the additional time to read all four summaries for the first time. The fixture uses jsdom. For route loading, rendering and browser long tasks, see [the production browser checks](../../../docs/zzz-performance.md).

Back-to-back runs on Windows 11, Ryzen 7 9800X3D, Node 26.15.0 and Vitest 5.1.2 gave the following medians in milliseconds.

| Measurement              | Before (`8194023e0`) | Deferred inventories |
| ------------------------ | -------------------: | -------------------: |
| Active counts ready      |               196.04 |                34.34 |
| Synchronous startup      |               196.27 |                34.63 |
| First Settings summaries |                 0.35 |                78.49 |

On Windows with Node 26.15.0 and Vitest 5.1.2, the next comparison measured the same four inventories before and after storing slot summaries. Other worktrees were active, so repeat locally before drawing conclusions about the size of the gain.

| Measurement (ms)         | Before (`043884558`) | Cached summaries |
| ------------------------ | -------------------: | ---------------: |
| Active counts ready      |                37.23 |            20.98 |
| Synchronous startup      |                37.63 |            21.26 |
| First Settings summaries |                67.07 |             0.02 |
| Active backup comparison |  Included in startup |             6.37 |

Settings reads the active counts directly and uses plain JSON for each inactive slot. A legacy inventory without a summary pays the validation cost once to populate the cache. The benchmark times a clean flush separately after reading the summaries, then toggles one disc lock and measures a dirty `pagehide` flush.

Active records persist immediately. The first manager or metadata edit marks the slot as pending so another tab can flush it before a switch. This includes team and build edits that leave the inventory timestamp unchanged. Opening Settings and unmounting the provider leave that marker intact. Hiding the tab starts asynchronous gzip compression using `CompressionStream` or the asynchronous fflate worker. A later edit invalidates the result. Only `pagehide` and slot switches flush pending work synchronously. The first edit starts loading the gzip codec for a level 1 flush. If the codec is still unavailable on exit, the same JSON Lines snapshot is saved uncompressed. Settings and Live Import load the codec before reading inactive slots. A slot switch reuses each snapshot for the storage diff. A clean flush checks the stored format once without decoding the inventory.

Slot backups normally use gzip over JSON Lines. The first line holds an ordered array of storage keys. Each subsequent line holds one already serialized record, preserving its exact JSON without escaping it again. The reader also accepts the original JSON object of strings, either plain or gzipped. Downloaded ZOOD files and pre-sync backups keep their existing formats. Upload confirmation waits for compression before committing changed rows, the slot backup and the saved copy together. Entries that get smaller are written first, so that the others fit in a nearly full storage.

The saved copy of a slot is in `zzz_extraDatabaseCopy_<slot>`. Its first line is JSON with the date and the numbers of Agents, discs and W-Engines, which is all that Settings reads to show it. The rest is the exported ZOOD, gzipped and base64 encoded like the pre-sync backup in `zzzLiveImportBackup_<slot>`. A slot that `isEmpty` is not copied. That includes one that only has the Agent, squad and search settings that the app creates when a page opens.

Display preferences persist in the active store independently. A slot switch saves those preferences separately so a reload can restore them even when the inventory backup predates a filter change. The next inventory backup includes the preferences and removes the separate copy.
