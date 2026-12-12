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
        preserveEntrySignatures: 'strict',
      },
    },
  })
  if (!('output' in result)) throw new Error('Expected a single build')
  return result.output
}

it('ships the agent picker artwork as external, transparent WebP at twice its display height', async () => {
  const output = await buildImages('gen/chars/Anby/index.ts')
  expect(output.some((file) => file.fileName.endsWith('.png'))).toBe(false)
  const portrait = output.find((file) =>
    /\/select-.*\.webp$/.test(file.fileName)
  )
  if (portrait?.type !== 'asset') throw new Error('Missing selection portrait')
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
