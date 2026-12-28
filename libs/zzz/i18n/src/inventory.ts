// Settings uses the names and stat labels in its Live Import review.
import common from '../../../common/localization/assets/locales/en/common.json'
import inventoryLabels from '../../../common/localization/assets/locales/inventory.json'
import charNames_gen from '../../dm-localization/assets/locales/en/charNames_gen.json'
import discNames_gen from '../../dm-localization/assets/locales/en/discNames_gen.json'
import wengineNames_gen from '../../dm-localization/assets/locales/en/wengineNames_gen.json'
import statKey_gen from '../../localization/assets/locales/en/statKey_gen.json'
import { i18n, registerEnglish } from './i18n'

registerEnglish({
  common,
  charNames_gen,
  discNames_gen,
  wengineNames_gen,
  statKey_gen,
})

for (const [language, inventory] of Object.entries(inventoryLabels))
  i18n.addResourceBundle(language, 'common', { inventory })
