import { SetConditionalContext } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  anomalyBuilders,
  type ConsumedAnomaly,
  enemyAnomalyBuilderKey,
  squadEnemyAnomaly,
} from '@genshin-optimizer/zzz/formula'
import * as anomalyMeta from '@genshin-optimizer/zzz/formula/meta/common/anomaly'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { useZzzCalcContext } from '../hooks'
import { agentLabels, squadMembers } from './agentOptions'
import { SheetSelect } from './SheetSelect'

const { sheet, name } = anomalyMeta.conditionals.enemyAnomalyBuilder

/** Who built the Anomaly on the enemy, for hits that `trigger` deals with it */
export function EnemyAnomalyBuilder({ trigger }: { trigger: CharacterKey }) {
  const { t } = useTranslation(['sheet', 'charNames_gen'])
  const setConditional = useContext(SetConditionalContext)
  const calc = useZzzCalcContext()?.withTag({ src: trigger })
  const { agentName, agentOptions } = agentLabels(t)
  if (!calc) return null
  const builders = anomalyBuilders(
    squadMembers(calc),
    calc.compute(squadEnemyAnomaly).val as ConsumedAnomaly,
    trigger
  )
  if (!builders.length)
    return t('enemyAnomalyBuilder.none', { agent: agentName(trigger) })
  if (builders.length === 1) return agentName(builders[0].key)
  const built = String(calc.compute(enemyAnomalyBuilderKey).val)
  const { id: value } = builders.find(({ key }) => key === built)!
  return (
    <SheetSelect
      transparent
      label={t('enemyAnomalyBuilder.label')}
      value={value}
      onChange={(value) => setConditional(sheet, name, trigger, null, value)}
    >
      {agentOptions(builders)}
    </SheetSelect>
  )
}
