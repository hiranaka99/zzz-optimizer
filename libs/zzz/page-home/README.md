# Home page

Run `node tools/scripts/measure-startup.mjs --check` from the repository root to build in memory and verify the startup graph. For a comparison, copy the script to the same location on the base revision and omit `--check`. The script counts every statically reachable chunk once, excludes maps and sums per-chunk gzip sizes at level 6.

With Node 26.15.0 on Windows, the isolated card import and deferred Tesseract import reduced initial JavaScript from 4,849,194 to 4,574,588 bytes (785,834 to 704,764 gzipped) against `2645926cd`, before changing team validation. The first Optimize visit then needed 134,890 additional gzipped bytes, up from 60,148. Discs still mounts the editor to support pasting a screenshot while the dialog is closed. Tesseract loads on the first scan.

In a local Chromium production run with four populated inventories and 2,000 active discs, home with fixture release notes took 1,034 ms before and 939 ms after. First visits to Discs took 79 and 96 ms, to Optimize 914 and 965 ms, and direct Optimize loads 2,006 and 2,129 ms. The route comparison used the corrected solver baseline `6e9de215d` and also includes the duplicate index on the candidate. These are medians of seven runs after two warm-ups in fresh contexts with local assets, under concurrent load. They illustrate the deferred work and are sensitive to machine load.
