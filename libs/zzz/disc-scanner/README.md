# Drive Disc scanning

The Disc Editor reads the same panel from a video frame, an uploaded bitmap or
an image element. Frames within 10% of 16:9 use the right third. Other frames
use the whole image. The queue keeps up to three scans in progress, uses up to
two OCR workers and presents results in selection order. The editor reads each live
frame from the same video element. A drained OCR scheduler stays warm for
30 seconds, including across editor close and reopen. Clearing the file queue
or closing during a scan terminates active workers and cancels pending scans.
Tesseract exposes a worker only after initialization. If a download finishes
after cancellation, that worker terminates before receiving any image.
A displayed preview owns its blob URL until it leaves the editor. The first
scan loads the Tesseract worker from the built site. Its WASM core and English
data still use Tesseract's normal download paths.

The bundled preprocessing worker accepts uploaded files and captured video
frames. It reuses scratch canvases for panel reads and PNG snapshots, and
releases them on clear, editor close or ten seconds of inactivity. If worker
startup, decoding or offscreen rendering fails, the same pipeline runs on
the page. In development builds, enable **Capture debug images** before a
scan to collect intermediate images for the debug modal.

The scanner reads the panel from the canvas once. It copies the selected
columns into a packed buffer and trims full rows with typed-array views. It
preserves the color preview and writes a separate inverted, thresholded OCR
image in one pass. Both use PNG. An uncompressed 1-bit BMP trial matched the
disc fields and boxes but changed the decoded OCR pixel hash for the app icon
fixture because the binary palette lost transparency.

## Production checks

Run from the repository root in PowerShell after installing the workspace
dependencies. The optional browser tools live under the ignored `dist` directory.
The scripts use an isolated Chromium profile and intercept requests for the
production bundle, Tesseract worker, WASM core and English data locally.
Capture uses a canvas stream of a checked-in fixture. No desktop or user data
is shared.

```powershell
npm install --prefix dist/scanner-tools --no-audit --no-fund --ignore-scripts playwright-core@1.65.1 '@tesseract.js-data/eng@1.0.0'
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

- `check.mjs` holds a worker download open, clears the queue, starts a fresh
  scan, closes during a batch and reopens the editor. It checks ordered
  confirmation, invalid capture pause and resume, automatic duplicate handling,
  late permission responses, track shutdown, preview URL revocation, worker
  shutdown and recovery from corrupt input with bitmap decoding disabled.
  It verifies worker reuse across editor reopens and capture ticks, idle
  expiry, active recognition cancellation, video reuse, lazy sound creation,
  zero main-thread pixel reads on the worker path and ordered fallback after
  worker startup failure. Both scripts reject any blob worker URL.
- `profile.mjs` runs the editor's example full screenshot (1924 × 1081), a
  1920 × 1080 copy trimmed to exactly 16:9, the cropped card (481 × 863) and
  the app icon as a non-disc image through upload and capture. It also
  compares fallback upload and capture for the full screenshot and transparent
  icon with `OffscreenCanvas`, `VideoFrame` and `createImageBitmap` disabled.
  It compares visible fields, OCR text, warnings, SHA-256 of decoded preview and OCR pixels,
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
