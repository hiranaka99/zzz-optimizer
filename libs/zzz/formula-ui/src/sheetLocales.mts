/// <reference types="vite/client" />
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { registerEnglish } from '@genshin-optimizer/zzz/i18n'

// Keep authoring one file per item, but ship the small overrides together
// with the lazy sheet UI. Generated descriptions stay on demand.
const equipment = import.meta.glob<object>(
  '../../localization/assets/locales/en/{bangboo,disc,wengine}_*.json',
  { eager: true, import: 'default' }
)
registerEnglish({
  equipment: Object.fromEntries(
    Object.entries(equipment).map(([path, labels]) => [
      path.slice(path.lastIndexOf('/') + 1, -'.json'.length),
      labels,
    ])
  ),
})

// Some agents have no authored labels. Import only existing files, in
// parallel with the corresponding UI sheet.
const labels = import.meta.glob<object>(
  '../../localization/assets/locales/en/char_*.json',
  { import: 'default' }
)
export async function loadCharacterLabels(key: CharacterKey) {
  const strings =
    await labels[`../../localization/assets/locales/en/char_${key}.json`]?.()
  if (strings) registerEnglish({ [`char_${key}`]: strings })
}
