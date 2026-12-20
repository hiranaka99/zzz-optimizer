import { expect, it, vi } from 'vitest'
import {
  bandPass,
  histogramAnalysis,
  histogramContAnalysis,
  setPixels,
} from './processing'

it('keeps the longest border run per column and row inside inclusive scan bounds', () => {
  const rows = ['██·██', '·███·', '█·███', '██·██']
  const image = {
    width: 5,
    height: 4,
    data: new Uint8ClampedArray(
      [...rows.join('')].flatMap((pixel) =>
        pixel === '█' ? [35, 55, 75, 255] : [35, 55, 76, 255]
      )
    ),
  } as ImageData
  const dark = { r: 35, g: 35, b: 35 }
  const light = { r: 75, g: 75, b: 75 }

  expect(histogramContAnalysis(image, dark, light, true, [0.12, 0.6])).toEqual(
    new Uint32Array([0, 2, 2, 4, 0])
  )
  expect(
    histogramContAnalysis(image, dark, light, false, [0.07, 0.93])
  ).toEqual(new Uint32Array([0, 3, 3, 2]))
})

it('unpacks ARGB exactly once per RGBA pixel without writing past the buffer', () => {
  const bytes = new Uint8ClampedArray(8)
  const bounded = new Proxy(bytes, {
    get: (target, key) => Reflect.get(target, key),
    set(target, key, value) {
      if (Number(key) >= target.length) throw Error('Out of bounds')
      return Reflect.set(target, key, value)
    },
  })
  setPixels(bounded, new Int32Array([0xff112233, 0x00445566]))
  expect([...bytes]).toEqual([17, 34, 51, 255, 68, 85, 102, 0])
})

it('bandPass preserves alpha, keeps both endpoints and whites out misses in each mode', () => {
  // Node has no canvas ImageData constructor.
  vi.stubGlobal(
    'ImageData',
    class {
      constructor(
        public data: Uint8ClampedArray,
        public width: number,
        public height: number
      ) {}
    }
  )
  try {
    const source = [10, 20, 30, 0, 40, 50, 60, 128, 30, 51, 30, 255]
    const image = new ImageData(new Uint8ClampedArray(source), 3, 1)
    const low = { r: 10, g: 20, b: 30 }
    const high = { r: 40, g: 50, b: 60 }
    expect([...bandPass(image, low, high).data]).toEqual([
      10, 20, 30, 0, 40, 50, 60, 128, 255, 255, 255, 255,
    ])
    expect([...bandPass(image, low, high, 'bw').data]).toEqual([
      0, 0, 0, 0, 0, 0, 0, 128, 255, 255, 255, 255,
    ])
    expect([...bandPass(image, low, high, 'invert').data]).toEqual([
      245, 235, 225, 0, 215, 205, 195, 128, 255, 255, 255, 255,
    ])
    expect([...image.data]).toEqual(source)
  } finally {
    vi.unstubAllGlobals()
  }
})

it('counts all hits per row and column in typed bins, including transparent pixels', () => {
  const image = {
    width: 3,
    height: 2,
    data: new Uint8ClampedArray([
      10, 20, 30, 0, 9, 30, 40, 255, 40, 50, 60, 255, 10, 19, 30, 255, 10, 20,
      61, 255, 25, 35, 45, 128,
    ]),
  } as ImageData
  const low = { r: 10, g: 20, b: 30 }
  const high = { r: 40, g: 50, b: 60 }
  expect(histogramAnalysis(image, low, high)).toEqual(
    new Uint32Array([1, 0, 2])
  )
  expect(histogramAnalysis(image, low, high, false)).toEqual(
    new Uint32Array([2, 1])
  )
})
