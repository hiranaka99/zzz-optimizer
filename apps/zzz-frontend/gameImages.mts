import { basename, relative } from 'node:path'
import { normalizePath, type Plugin } from 'vite'

// CSS pixels at the largest use of each asset. The encoder keeps the original
// proportions and never enlarges smaller sources (including older W-Engines).
function displayHeight(id: string) {
  if (id.includes('/gen/chars/')) {
    switch (basename(id)) {
      case 'full.png':
        return 600
      case 'select.png':
        return 120
      case 'circle.png':
        return 64
      case 'interknot.png':
        return 80
    }
  }
  if (id.includes('/gen/wengines/')) return 256
  if (id.includes('/gen/discs/')) return 150
  if (id.includes('/gen/bangboos/')) return 100
  if (id.includes('/common/faction/') || id.includes('/common/specialty/'))
    return 80
  if (id.endsWith('/common/drive.png')) return 129 * 1.96
  if (id.endsWith('/full-sc.png')) return 300
  if (id.endsWith('/card-sc.png')) return 400
  if (id.includes('/teamIcons/')) return 256
  return 32
}

export function gameImages(): Plugin {
  return {
    name: 'zzz-game-images',
    apply: 'build',
    enforce: 'pre',
    load: {
      filter: {
        id: /\/libs\/zzz\/(assets\/src|page-home\/src\/teamIcons|ui\/src\/Disc\/DiscEditor)\/.*\.png(?:\?thumbnail)?$/,
      },
      async handler(id) {
        const { default: sharp } = await import('sharp')
        const [path, variant] = id.split('?')
        const thumbnail = variant === 'thumbnail'
        const source = await sharp(path)
          .resize({
            height: Math.ceil(2 * (thumbnail ? 80 : displayHeight(path))),
            withoutEnlargement: true,
          })
          .webp({ quality: 82 })
          .toBuffer()
        const ref = this.emitFile({
          type: 'asset',
          name: `${basename(path, '.png')}${thumbnail ? '-thumbnail' : ''}.webp`,
          originalFileName: normalizePath(relative(import.meta.dirname, id)),
          source,
        })
        return `export default import.meta.ROLLUP_FILE_URL_${ref}`
      },
    },
  }
}
