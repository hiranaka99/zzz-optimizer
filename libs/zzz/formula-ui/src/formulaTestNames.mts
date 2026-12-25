/// <reference types="vite/client" />
import { i18n } from '@genshin-optimizer/zzz/i18n'

const names = import.meta.glob<object>(
  [
    '../../dm-localization/assets/locales/en/*Names_gen.json',
    '../../dm-localization/assets/locales/en/{char,wengine,bangboo}_*_gen.json',
    '../../localization/assets/locales/en/sheet.json',
  ],
  { eager: true, import: 'default' }
)

/** Names of Agents, W-Engines, Bangboo, Drive Disc sets and what they do, which the app loads later */
export function addSourceNames() {
  for (const [path, strings] of Object.entries(names))
    i18n.addResourceBundle(
      'en',
      path.slice(path.lastIndexOf('/') + 1, -'.json'.length),
      strings
    )
}
