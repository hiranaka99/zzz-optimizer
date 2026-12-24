// @vitest-environment node
import { basename, resolve } from 'node:path'
import sharp from 'sharp'
import { build } from 'vite'

async function buildImages(entry: string) {
  const result = await build({
    configFile: resolve(__dirname, '../vite.config.mts'),
    logLevel: 'error',
    build: {
      manifest: true,
      write: false,
      rolldownOptions: {
        input: resolve(__dirname, '../../../libs/zzz/assets/src', entry),
        preserveEntrySignatures: 'allow-extension',
      },
    },
  })
  if (!('output' in result)) throw new Error('Expected a single build')
  return result.output
}

// This and the W-Engine test below encode an image of every agent or W-Engine in a
// real build. Each takes 0.3 s on its own, but the encoding needs the CPU: the
// W-Engine build alone took up to 23 s on a very busy machine (#665).
it('ships the agent picker artwork as external, transparent WebP at twice its display height', async () => {
  const output = await buildImages('gen/chars/select/index.ts')
  expect(output.some((file) => file.fileName.endsWith('.png'))).toBe(false)
  const images = output.filter((file) => file.fileName.endsWith('.webp'))
  expect(images.every((file) => /\/select-.*\.webp$/.test(file.fileName))).toBe(
    true
  )
  const portrait = images.find(
    (file) =>
      file.type === 'asset' &&
      file.originalFileNames.some((name) => name.endsWith('/Anby/select.png'))
  )
  if (portrait?.type !== 'asset') throw new Error('Missing selection portrait')
  // This portrait was 19 KiB at quality 90. Keep the 2x asset under 16 KiB.
  expect(portrait.source.length).toBeLessThan(16 * 1024)
  expect(await sharp(portrait.source).metadata()).toMatchObject({
    format: 'webp',
    width: 246,
    height: 240,
    hasAlpha: true,
  })
  expect(
    output.some(
      (file) =>
        file.type === 'chunk' && file.code.includes(basename(portrait.fileName))
    )
  ).toBe(true)
}, 60000)

it('ships only 2x thumbnails for 80px W-Engine row artwork', {
  timeout: 60000,
}, async () => {
  const output = await buildImages('wengineThumbnails.mts')
  const thumbnails = output.filter((file) => file.fileName.endsWith('.webp'))
  expect(thumbnails.length).toBeGreaterThan(0)
  // Read the files together. One at a time, a busy machine delays every read.
  await Promise.all(
    thumbnails.map(async (thumbnail) => {
      if (thumbnail.type !== 'asset') throw new Error('Missing thumbnail')
      const original = thumbnail.originalFileNames[0].split('?')[0]
      const { height } = await sharp(
        resolve(__dirname, '..', original)
      ).metadata()
      // Older icons can be smaller than 2x and must not be upscaled.
      expect(await sharp(thumbnail.source).metadata()).toMatchObject({
        format: 'webp',
        height: Math.min(160, height),
        width: Math.min(160, height),
      })
    })
  )
})

it('keeps build machine paths out of the image manifest', async () => {
  const output = await buildImages('gen/wengines/TheVault/index.ts')
  const manifest = output.find((file) =>
    file.fileName.endsWith('manifest.json')
  )
  if (manifest?.type !== 'asset') throw new Error('Missing build manifest')
  const assets = JSON.parse(manifest.source.toString())
  expect(
    assets['../../libs/zzz/assets/src/gen/wengines/TheVault/icon.png'].file
  ).toMatch(/\.webp$/)
})

it('scales static rarity badges to twice the largest badge height without cropping', async () => {
  const output = await buildImages('common/rarity/index.ts')
  const badges = output.filter(
    (file) => file.type === 'asset' && file.fileName.endsWith('.webp')
  )
  expect(badges).toHaveLength(3)
  for (const badge of badges) {
    if (badge.type !== 'asset') throw new Error('Missing badge')
    expect(await sharp(badge.source).metadata()).toMatchObject({
      format: 'webp',
      height: 64,
      width: 62,
    })
  }
})
