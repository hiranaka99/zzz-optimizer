# Drive Disc scanning

The Disc Editor reads the same panel from a video frame, an uploaded bitmap or
an image element. Frames at least 1.6 times as wide as they are tall use the
right third of a viewport capped at 16:9, so ultrawide captures keep the
detail panel. Smaller aspect ratios use the whole image. The scanner scales
panels to at most 640 pixels wide before reading pixels and caps the final
card at 520 pixels. The queue presents results in selection order.

Opening the upload editor or starting capture warms one OCR worker. Parallel
scans wait for it to populate IndexedDB before starting more workers, up to
three in-flight scans and leaving one logical core free where possible.
A drained pool stays warm for three minutes across editor reopens.
Clearing the file queue, closing during a scan or leaving the page terminates
active workers and cancels pending scans. Stopping capture also releases
workers unless there is still a file upload queue to process.
The [OCR adapter](../ui/src/Disc/DiscEditor/ocrWorker.ts) owns the native
worker from creation so cancellation also stops a pending download. It uses
the serial job protocol of the packaged Tesseract.js 7 worker. Check that
protocol when upgrading the dependency.
A displayed preview owns its blob URL until it leaves the editor.

The site serves the packaged Tesseract worker and LSTM WASM variants from
the installed dependencies. The English model in
`apps/zzz-frontend/public/ocr/4.0.0_fast/eng.traineddata.gz` is a gzip copy of
[tessdata_fast 4.0.0](https://github.com/tesseract-ocr/tessdata_fast/blob/4.0.0/eng.traineddata)
under [Apache 2.0](../../../apps/zzz-frontend/public/ocr/LICENSE.txt).
Its uncompressed SHA-256 is
`7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2`.
Change the cache namespace in `ocrWorker.ts` when changing the model.

The bundled preprocessing worker accepts uploaded files and captured video
frames. It reuses scratch canvases for panel reads and snapshots, and
releases them on clear, editor close or ten seconds of inactivity. If worker
startup, decoding or offscreen rendering fails, the same pipeline runs on
the page. In development builds, enable **Capture debug images** before a
scan to collect intermediate images for the debug modal.

The first OCR pass reads a thresholded PNG of the top 66% of the card.
Recognition starts as soon as the PNG is ready, independently of the JPEG
color preview. If the header gives no known set, a second pass reads the
Set Effect title band. The scanner offsets its line and word boxes to match
the full card before displaying them.

Both passes accept a set name only within `maxSetNameErrors` wrong characters
of a known one. That limit is computed from the known names. If neither pass
finds a set, the disc has none and the editor asks the player to choose it.

## Production checks

Run from the repository root in PowerShell after installing the workspace
dependencies. The optional browser tools live under the ignored `dist` directory.
The scripts use an isolated Chromium profile and intercept requests for the
production bundle, Tesseract worker, WASM core and English data locally.
Capture uses a canvas stream of a checked-in fixture. No desktop or user data
is shared.

```powershell
npm install --prefix dist/scanner-tools --no-audit --no-fund --ignore-scripts playwright-core@1.65.1
node dist/scanner-tools/node_modules/playwright-core/cli.js install chromium
$env:NODE_ENV='production'
Push-Location apps/zzz-frontend
node ../../node_modules/vite/bin/vite.js build --outDir ../../dist/scan-candidate
Pop-Location
node tools/scripts/scan/check.mjs dist/scan-candidate
node tools/scripts/scan/profile.mjs dist/scan-candidate
```

To verify the debug toggle, build with `$env:NX_SHOW_DEV_COMPONENTS='true'`
and add `--debug` to the check command.

For a paired run, build the comparison revision with the same commands and a
separate output directory. Pass the older build first and the candidate second
to the current script, for example
`node tools/scripts/scan/profile.mjs dist/scan-BASE dist/scan-candidate`.
Only the baseline may use offline CDN fixtures. For a build from before #370,
include `'@tesseract.js-data/eng@1.0.0'` in the npm install above. The paired
check compares editor fields, warnings and crop dimensions across builds.

- `check.mjs` holds worker downloads open and verifies termination on queue
  clear, editor close and pagehide before releasing the downloads. It checks ordered
  confirmation, invalid capture pause and resume, automatic duplicate handling,
  late permission responses, track shutdown, preview URL revocation, worker
  shutdown and recovery from corrupt input with bitmap decoding disabled.
  It verifies worker reuse across editor reopens and capture ticks, idle
  expiry, active recognition cancellation, video reuse, lazy sound creation,
  zero main-thread pixel reads on the worker path and ordered fallback after
  worker startup failure. A cold batch must fetch the English model once,
  from the same origin. Both scripts reject any blob worker URL.
- `profile.mjs` runs the editor's example full screenshot (1924 × 1081), a
  1920 × 1080 copy trimmed to exactly 16:9, the cropped card (481 × 863) and
  the app icon as a non-disc image through upload and capture. The candidate
  also scans 1440p, 4K, ultrawide, enlarged card and obscured header fixtures
  derived from those same screenshots. The script
  compares fallback upload and capture for the full screenshot and transparent
  icon with `OffscreenCanvas`, `VideoFrame` and `createImageBitmap` disabled.
  Within each build it compares visible fields, OCR text, warnings, SHA-256 of decoded preview and OCR pixels,
  crop dimensions, every word and line rectangle and the rendered overlay
  bounds. The timed fixture is the full screenshot, with two warm-ups and
  seven measured sessions per path. Each timed session scans twice before
  closing. `secondBeforeOCR` and `secondPreview` measure the repeat scan after
  clearing the current disc. Peak memory is sampled during the first scan
  and retained memory after closing the editor.

## Local production evidence for #118

Windows, AMD Ryzen 7 9800X3D, Node 26.15.0, Chromium 159.0.8154.6 and
Tesseract.js 7.0.0. Both paired runs used `ac705c483` as the base. The first
included the scanning changes on `051d08f22`. The repeat included final editor
cleanup on `8194023e0`. Other jobs were running on this machine. These are local
medians, with no CI timing thresholds.

| Path    | Build            | Before OCR (ms) | OCR (ms) | Preview (ms) | Peak (MiB) | Retained (MiB) |
| ------- | ---------------- | --------------: | -------: | -----------: | ---------: | -------------: |
| Upload  | Base             |           263.4 |    357.9 |        644.5 |      56.54 |          35.04 |
| Upload  | Candidate        |           207.6 |    347.5 |        588.1 |      47.02 |          34.75 |
| Capture | Base             |           245.4 |    355.4 |        626.7 |      48.14 |          35.08 |
| Capture | Candidate        |           211.0 |    350.9 |        587.5 |      47.76 |          34.79 |
| Upload  | Base repeat      |           265.7 |    316.7 |        609.6 |      56.39 |          35.02 |
| Upload  | Candidate repeat |           213.0 |    382.8 |        633.4 |      46.25 |          34.75 |
| Capture | Base repeat      |           244.5 |    304.1 |        623.1 |      47.80 |          35.12 |
| Capture | Candidate repeat |           217.3 |    376.2 |        635.0 |      47.89 |          34.80 |

Both runs saved 53–56 ms before recognition on upload and 27–34 ms on
capture. Upload peak fell by about 10 MiB. OCR varied enough to reverse the
end-to-end improvement on the repeat. Recheck on an idle machine before
drawing conclusions about total latency. Recognition rules are unchanged.

A further paired run against the same base included the exact 16:9 case and
the catalog changes on `2d1b73329`. Both full-size fixtures had identical
pixels and overlays across upload, capture and builds. Median preview fell
from 583.6 to 465.1 ms for uploads and 589.2 to 476.2 ms for capture.
Retained page memory fell from about 35 to 20 MiB in that run. It includes
other integration work, so that larger drop cannot be attributed to scanning.

Timing starts at file input change or the capture tick, excluding the picker
and five-second countdown. Before OCR includes decoding, preprocessing, worker
startup and transfer preparation. OCR measures the recognition message round
trip. Preview ends at image load. Median main-thread blocking above the 50 ms
long-task threshold was zero for both paths and builds. Peak samples page
JavaScript heap and backing storage every 20 ms via CDP. Retained uses the same
measurement after closing and forcing GC. These exclude worker heaps, native
image buffers and GPU memory. Small retained differences are inconclusive.

Both builds produced the same Branch & Blade Song S-rank disc in slot 1,
level 15, HP 2200, with ATK%, ATK, PEN and CRIT Rate rolls of 3, 2, 1 and 3.
The full and card crops were 445 × 825 and 475 × 863 with 35 and 34 boxes.
The icon gave the same missing-stat warning. Capture eliminated the intermediate
641 × 1081 PNG. Both paths still encode the cropped color preview and the
thresholded OCR input asynchronously. The fixtures cover one real disc and
one failure. Live window sharing, additional game layouts and other browser
decoders remain unmeasured.
