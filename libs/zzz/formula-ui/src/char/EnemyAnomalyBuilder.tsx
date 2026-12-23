import { SetConditionalContext } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  anomalyBuilders,
  type ConsumedAnomaly,
  enemyAnomalyBuilderKey,
  isMember,
  member0,
  member1,
  member2,
  squadEnemyAnomaly,
} from '@genshin-optimizer/zzz/formula'
import * as anomalyMeta from '@genshin-optimizer/zzz/formula/meta/common/anomaly'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { useZzzCalcContext } from '../hooks'
import { SheetSelect } from './SheetSelect'

const { sheet, name } = anomalyMeta.conditionals.enemyAnomalyBuilder

/** Who built the Anomaly on the enemy, for hits that `trigger` deals with it */
export function EnemyAnomalyBuilder({ trigger }: { trigger: CharacterKey }) {
  const { t } = useTranslation(['sheet', 'charNames_gen'])
  const setConditional = useContext(SetConditionalContext)
  const calc = useZzzCalcContext()?.withTag({ src: trigger })
  if (!calc) return null
  const agentName = (key: string) =>
    t(`charNames_gen:${key}`, { defaultValue: key })
  const members = [member0, member1, member2]
    .map((member) => String(calc.compute(member.char.key).val))
    .filter(isMember)
  const builders = anomalyBuilders(
    members,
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
      label={t('enemyAnomalyBuilder.label')}
      value={value}
      onChange={(value) => setConditional(sheet, name, trigger, null, value)}
    >
      {builders.map(({ key, id }) => (
        <option key={key} value={id}>
          {agentName(key)}
        </option>
      ))}
    </SheetSelect>
  )
}
