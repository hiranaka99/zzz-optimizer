import { read } from '@genshin-optimizer/pando/engine'
import { Aria } from '@genshin-optimizer/zzz/formula'
import { useTranslation } from 'react-i18next'
import { useZzzCalcContext } from '../hooks/useZzzCalcContext'

const share = read(Aria.buffs.perfectPitchAbloomShare.tag, undefined)

export function AriaAbloomStatus() {
  const { t } = useTranslation('char_Aria')
  const calc = useZzzCalcContext()
  if (!calc) return null
  if (!calc.compute(share).val) return t('abloomAmbiguous')
  return t('abloomInferred', {
    agent: t('charNames_gen:Aria', { defaultValue: 'Aria' }),
    attribute: t('sheet:attributes.ether'),
  })
}
