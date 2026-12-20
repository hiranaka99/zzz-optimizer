// Shared by the inventory, Settings and Optimize chunks. Home only needs its
// own page strings and the shell.
import common from '../../../common/localization/assets/locales/en/common.json'
import charNames_gen from '../../dm-localization/assets/locales/en/charNames_gen.json'
import discNames_gen from '../../dm-localization/assets/locales/en/discNames_gen.json'
import wengineNames_gen from '../../dm-localization/assets/locales/en/wengineNames_gen.json'
import disc from '../../localization/assets/locales/en/disc.json'
import page_characters from '../../localization/assets/locales/en/page_characters.json'
import page_wengine from '../../localization/assets/locales/en/page_wengine.json'
import sheet from '../../localization/assets/locales/en/sheet.json'
import statKey_gen from '../../localization/assets/locales/en/statKey_gen.json'
import { registerEnglish } from './i18n'

registerEnglish({
  common,
  charNames_gen,
  discNames_gen,
  wengineNames_gen,
  disc,
  page_characters,
  page_wengine,
  sheet,
  statKey_gen,
})
