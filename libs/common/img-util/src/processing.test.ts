import { expect, it } from 'vitest'
import { histogramContAnalysis } from './processing'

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
