import type { Color } from '@genshin-optimizer/common/img-util'
import {
  darkerColor,
  drawHistogram,
  findHistogramRange,
  histogramContAnalysis,
  lighterColor,
} from '@genshin-optimizer/common/img-util'
import { clamp } from '@genshin-optimizer/common/util'
import { cardFillColor, greyBorderColor } from './consts'

type Canvas = OffscreenCanvas | HTMLCanvasElement
const maxCardWidth = 520
export type CaptureFrame = VideoFrame | ImageBitmap | ImageData
export type ScanSource = File | CaptureFrame
export type Prepared = {
  image: Blob
  imageWidth: number
  imageHeight: number
  effect: ArrayBuffer
  effectTop: number
  debugImgs?: Record<string, string> | undefined
}

function scratchCanvas(): Canvas {
  return typeof document === 'undefined'
    ? new OffscreenCanvas(0, 0)
    : document.createElement('canvas')
}

function resize(canvas: Canvas, width: number, height: number) {
  if (canvas.width !== width) canvas.width = width
  if (canvas.height !== height) canvas.height = height
}

function encode(canvas: Canvas, type = 'image/png') {
  const quality = 0.9
  if ('convertToBlob' in canvas) return canvas.convertToBlob({ type, quality })
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Could not encode disc image'))
      },
      type,
      quality
    )
  })
}

function dataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

type DebugCapture = (
  label: string,
  pixels: ImageData,
  mark?: (canvas: Canvas) => void
) => void

// Each draw and snapshot is synchronous. Encoders can finish asynchronously
// while another scan uses the same backing store.
export class ImageProcessor {
  private panel = scratchCanvas()
  private card = scratchCanvas()

  release() {
    resize(this.panel, 0, 0)
    resize(this.card, 0, 0)
  }

  async prepare(
    source: ScanSource,
    debug: boolean,
    onInput: (png: ArrayBuffer) => void,
    signal?: AbortSignal
  ): Promise<Prepared> {
    const panel =
      source instanceof File
        ? await readUpload(source, this.panel, signal)
        : readFrame(source, this.panel)
    signal?.throwIfAborted()
    const snapshot = (
      pixels: ImageData,
      mark?: (canvas: Canvas) => void,
      type?: string
    ) => {
      resize(this.card, pixels.width, pixels.height)
      this.card.getContext('2d')!.putImageData(pixels, 0, 0)
      mark?.(this.card)
      return encode(this.card, type)
    }
    const captures: Record<string, Promise<string>> = {}
    const capture: DebugCapture | undefined = debug
      ? (label, pixels, mark) => {
          captures[label] = snapshot(pixels, mark).then(dataUrl)
        }
      : undefined
    capture?.('panel crop', panel)
    let cropped = cropInnerDiscCard(panel, capture)
    // Loose or missing borders can leave a full panel after trimming.
    if (cropped.width > maxCardWidth) {
      resize(this.card, cropped.width, cropped.height)
      this.card.getContext('2d')!.putImageData(cropped, 0, 0)
      cropped = readScaled(
        this.card,
        0,
        cropped.width,
        cropped.height,
        maxCardWidth,
        this.panel
      )
    }
    // Keep the full color card for the overlay. Only threshold the stats and
    // the short Set Effect heading/title band, skipping prose and buttons.
    const effectTop = Math.floor(cropped.height * 0.66)
    const effectEnd = Math.ceil(cropped.height * 0.77)
    const region = (top: number, end: number) => {
      const stride = cropped.width * 4
      return zzzPreprocessImage(
        new ImageData(
          cropped.data.subarray(top * stride, end * stride),
          cropped.width,
          end - top
        )
      )
    }
    const input = snapshot(region(0, Math.max(1, effectTop)))
    const preview = snapshot(cropped, undefined, 'image/jpeg')
    const band = snapshot(region(effectTop, effectEnd))
    if (debug) {
      captures['innerCard cropped'] = preview.then(dataUrl)
      captures['bwHeader'] = input.then(dataUrl)
    }
    const [image, , effect, debugImgs] = await Promise.all([
      preview,
      input.then((blob) => blob.arrayBuffer()).then(onInput),
      band.then((blob) => blob.arrayBuffer()),
      debug
        ? Promise.all(
            Object.entries(captures).map(async ([name, url]) => [
              name,
              await url,
            ])
          ).then(Object.fromEntries)
        : undefined,
    ])
    return {
      image,
      effect,
      effectTop,
      imageWidth: cropped.width,
      imageHeight: cropped.height,
      debugImgs,
    }
  }
}

// since ZZZ discs have relatively high contrast, only invert and threshold is needed.
function zzzPreprocessImage(pixelData: ImageData) {
  const { data, width, height } = pixelData
  const binary = new Uint8ClampedArray(data.length)
  // Match thresholdFilter(inverted, 0.5), including rounding at the cutoff.
  const threshold = Math.floor(0.5 * 255)
  for (let i = 0; i < data.length; i += 4) {
    const gray =
      0.2126 * (255 - data[i]) +
      0.7152 * (255 - data[i + 1]) +
      0.0722 * (255 - data[i + 2])
    const value = Number(gray >= threshold) * 255
    binary[i] = binary[i + 1] = binary[i + 2] = value
    binary[i + 3] = data[i + 3]
  }
  return new ImageData(binary, width, height)
}

function greyBorderHistogram(imageData: ImageData, horizontal: boolean) {
  // Row scan: ignore top nav + bottom chrome. Column scan: ignore far-left disc list.
  const range = horizontal ? [0.12, 0.98] : [0.07, 0.93]
  return histogramContAnalysis(
    imageData,
    darkerColor(greyBorderColor, 20),
    lighterColor(greyBorderColor, 20),
    horizontal,
    range
  )
}

function drawCropMark(
  canvas: Canvas,
  pos: number,
  color: Color,
  horizontal: boolean,
  thickness = 3
) {
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = `rgba(${color.r},${color.g},${color.b},${
    color.a ? color.a / 255 : 1
  })`
  const half = Math.floor(thickness / 2)
  if (horizontal) {
    ctx.fillRect(0, pos - half, canvas.width, thickness)
  } else {
    ctx.fillRect(pos - half, 0, thickness, canvas.height)
  }
  return canvas
}

function cardFillHistogram(imageData: ImageData, horizontal: boolean) {
  return histogramContAnalysis(
    imageData,
    darkerColor(cardFillColor, 12),
    lighterColor(cardFillColor, 18),
    horizontal
  )
}

/** Rows where the longest grey run spans most of the width (top/bottom card border). */
function cardTopBottomBorderRowHistogram(imageData: ImageData) {
  const { width, height } = imageData
  const raw = greyBorderHistogram(imageData, false)
  const minRun = Math.floor(width * 0.22)
  const y0 = Math.floor(height * 0.07)
  const y1 = Math.floor(height * 0.93)
  return raw.map((v, i) => (i >= y0 && i <= y1 && v >= minRun ? v : 0))
}

/** Columns where the longest grey run spans most of the height (left/right card border). */
function cardLeftRightBorderColumnHistogram(imageData: ImageData) {
  const { width, height } = imageData
  const raw = greyBorderHistogram(imageData, true)
  const minRun = Math.floor(height * 0.22)
  const x0 = Math.floor(width * 0.12)
  const x1 = Math.floor(width * 0.98)
  return raw.map((v, i) => (i >= x0 && i <= x1 && v >= minRun ? v : 0))
}

type BorderPeak = { index: number; score: number }

/** Local maxima above threshold within [from, to). */
function findHistogramPeaks(
  histogram: Uint32Array,
  from: number,
  to: number,
  minScore: number
): BorderPeak[] {
  const peaks: BorderPeak[] = []
  const i0 = Math.max(1, from)
  const i1 = Math.min(histogram.length - 1, to)
  for (let i = i0; i < i1; i++) {
    const v = histogram[i]
    if (v < minScore) continue
    if (v >= histogram[i - 1] && v >= histogram[i + 1]) {
      peaks.push({ index: i, score: v })
    }
  }
  return peaks
}

/**
 * Card borders are paired grey-line spikes (top/bottom or left/right) with similar
 * height. Among valid pairs, pick the tallest (highest min peak score).
 */
function findBorderPeaks(
  histogram: Uint32Array,
  imageSpan: number,
  startBand: [number, number],
  endBand: [number, number],
  minFraction = 0.12
) {
  const [a0, a1] = startBand
  const [b0, b1] = endBand
  const minSpan = Math.max(48, imageSpan * minFraction)
  const max = Math.max(...histogram)
  if (max <= 0) return null
  const minScore = max * 0.35
  /** Min ratio min(h1,h2)/max(h1,h2) for a border pair (even grey border). */
  const minHeightSimilarity = 0.5

  const startPeaks = findHistogramPeaks(histogram, a0, a1, minScore)
  const endPeaks = findHistogramPeaks(histogram, b0, b1, minScore)
  if (!startPeaks.length || !endPeaks.length) return null

  let best: {
    start: number
    end: number
    pairHeight: number
    similarity: number
  } | null = null
  for (const s of startPeaks) {
    for (const e of endPeaks) {
      if (e.index - s.index < minSpan) continue
      const hi = Math.max(s.score, e.score)
      const lo = Math.min(s.score, e.score)
      const similarity = lo / hi
      if (similarity < minHeightSimilarity) continue
      const pairHeight = lo
      if (
        !best ||
        pairHeight > best.pairHeight ||
        (pairHeight === best.pairHeight && similarity > best.similarity)
      ) {
        best = { start: s.index, end: e.index, pairHeight, similarity }
      }
    }
  }

  if (!best) return null
  return [best.start, best.end] as const
}

function cropVerticalSlice(
  imageData: ImageData,
  histogram: Uint32Array,
  inset: number
) {
  const { height } = imageData
  const verticalSpan = findBorderPeaks(
    histogram,
    height,
    [Math.floor(height * 0.07), Math.floor(height * 0.42)],
    [Math.floor(height * 0.58), Math.floor(height * 0.93)]
  )
  if (!verticalSpan) return null
  let [top, bottom] = verticalSpan
  top = clamp(top + inset, 0, height - 1)
  bottom = clamp(bottom - inset, top + 1, height)
  // Full rows are contiguous. The remaining pipeline only reads this view.
  const stride = imageData.width * 4
  const cropped = new ImageData(
    imageData.data.subarray(top * stride, bottom * stride),
    imageData.width,
    bottom - top
  )
  return { cropped, top, bottom }
}

function findCardSpan(
  histogram: Uint32Array,
  imageSpan: number,
  minFraction = 0.12
) {
  const [a, b] = findHistogramRange(histogram, 0.3, 4)
  const minSpan = Math.max(48, imageSpan * minFraction)
  if (b - a >= minSpan) return [a, b] as const
  return null
}

function cropInnerDiscCard(imageData: ImageData, capture?: DebugCapture) {
  const { width, height } = imageData
  const inset = 3

  // Pass 1: horizontal bounds on the full panel, then slice
  let left = 0
  let right = width
  const columns = cardLeftRightBorderColumnHistogram(imageData)
  const horizontalGrey = findBorderPeaks(
    columns,
    width,
    [Math.floor(width * 0.12), Math.floor(width * 0.52)],
    [Math.floor(width * 0.48), Math.floor(width * 0.98)]
  )
  if (horizontalGrey) {
    left = horizontalGrey[0]
    right = horizontalGrey[1]
  } else {
    const horizontalFill = findCardSpan(
      cardFillHistogram(imageData, true),
      width,
      0.2
    )
    if (horizontalFill) [left, right] = horizontalFill
  }
  left = clamp(left + inset, 0, width - 1)
  right = clamp(right - inset, left + 1, width)

  const horizontalSlice = new ImageData(right - left, height)
  const stride = horizontalSlice.width * 4
  for (let y = 0; y < height; y++) {
    const start = (y * width + left) * 4
    horizontalSlice.data.set(
      imageData.data.subarray(start, start + stride),
      y * stride
    )
  }

  capture?.('innerCard horizontal', imageData, (horiCanvas) => {
    drawHistogram(horiCanvas, columns, {
      r: 255,
      g: 0,
      b: 0,
      a: 100,
    })
    drawCropMark(horiCanvas, left, { r: 0, g: 255, b: 0, a: 220 }, false)
    drawCropMark(horiCanvas, right, { r: 0, g: 128, b: 255, a: 220 }, false)
  })
  capture?.('innerCard horizontal sliced', horizontalSlice)

  // Pass 2+: vertical trim while a row-border run spans >80% of current width (max 2 passes)
  let verticalWork = horizontalSlice
  for (let pass = 0; pass < 2; pass++) {
    const rows = cardTopBottomBorderRowHistogram(verticalWork)
    if (Math.max(...rows) < verticalWork.width * 0.8) break
    const verticalCrop = cropVerticalSlice(verticalWork, rows, inset)
    if (!verticalCrop) break

    if (capture) {
      const label = pass === 0 ? 'innerCard vertical' : 'innerCard vertical 2'
      const slicedLabel =
        pass === 0 ? 'innerCard vertical sliced' : 'innerCard vertical sliced 2'
      capture(label, verticalWork, (vertCanvas) => {
        drawHistogram(vertCanvas, rows, { r: 255, g: 0, b: 0, a: 100 }, false)
        drawCropMark(
          vertCanvas,
          verticalCrop.top,
          { r: 0, g: 255, b: 0, a: 220 },
          true
        )
        drawCropMark(
          vertCanvas,
          verticalCrop.bottom,
          { r: 0, g: 128, b: 255, a: 220 },
          true
        )
      })
      capture(slicedLabel, verticalCrop.cropped)
    }

    verticalWork = verticalCrop.cropped
  }

  return verticalWork
}

function readFrame(frame: CaptureFrame, canvas: Canvas) {
  if (frame instanceof ImageData) return frame
  if ('displayWidth' in frame)
    return readDiscPanel(frame, frame.displayWidth, frame.displayHeight, canvas)
  return readDiscPanel(frame, frame.width, frame.height, canvas)
}

async function readUpload(file: File, canvas: Canvas, signal?: AbortSignal) {
  const bitmap =
    typeof createImageBitmap === 'function'
      ? await createImageBitmap(file).catch(() => undefined)
      : undefined
  if (bitmap) {
    try {
      signal?.throwIfAborted()
      return readDiscPanel(bitmap, bitmap.width, bitmap.height, canvas)
    } finally {
      bitmap.close()
    }
  }

  // Some browser decoders support more file formats through <img>.
  if (typeof Image === 'undefined') throw new Error('Try browser image decoder')
  signal?.throwIfAborted()
  const image = new Image()
  const url = URL.createObjectURL(file)
  try {
    image.src = url
    await image.decode()
    signal?.throwIfAborted()
    return readDiscPanel(image, image.naturalWidth, image.naturalHeight, canvas)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function readDiscPanel(
  source: CanvasImageSource,
  width: number,
  height: number,
  canvas: Canvas
) {
  // On ultrawide displays the panel still occupies a third of a 16:9 viewport.
  if (width / height < 1.6)
    return readScaled(source, 0, width, height, maxCardWidth, canvas)
  const panelWidth = Math.floor(Math.min(width, (height * 16) / 9) / 3)
  return readScaled(source, width - panelWidth, panelWidth, height, 640, canvas)
}

function readScaled(
  source: CanvasImageSource,
  x: number,
  panelWidth: number,
  height: number,
  maxWidth: number,
  canvas: Canvas
) {
  // Shrink before reading pixels, keeping roughly 1080p detail for the border search.
  const w = Math.min(panelWidth, maxWidth)
  const h = Math.max(1, Math.round((height * w) / panelWidth))
  resize(canvas, w, h)
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.clearRect(0, 0, w, h)
  context.drawImage(source, x, 0, panelWidth, height, 0, 0, w, h)
  return context.getImageData(0, 0, w, h)
}
