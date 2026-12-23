import { SetConditionalContext } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  anomalyBuilders,
  enemyAnomalyBuilderKey,
  isMember,
  member0,
  member1,
  member2,
  squadEnemyAnomaly,
} from '@genshin-optimizer/zzz/formula'
import * as anomalyMeta from '@genshin-optimizer/zzz/formula/meta/common/anomaly'
import { Select } from '@mui/material'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { useZzzCalcContext } from '../hooks'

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
    calc.compute(squadEnemyAnomaly).val as Parameters<
      typeof anomalyBuilders
    >[1],
    trigger
  )
  if (!builders.length)
    return t('enemyAnomalyBuilder.none', { agent: agentName(trigger) })
  if (builders.length === 1) return agentName(builders[0].key)
  const built = String(calc.compute(enemyAnomalyBuilderKey).val)
  return (
    <Select
      native
      size="small"
      variant="outlined"
      color="primary"
      inputProps={{ 'aria-label': t('enemyAnomalyBuilder.label') }}
      sx={{
        bgcolor: 'transparent',
        '& select:focus': { bgcolor: 'transparent' },
      }}
      value={builders.find(({ key }) => key === built)?.id}
      onChange={(event) =>
        setConditional(sheet, name, trigger, null, Number(event.target.value))
      }
    >
      {builders.map(({ key, id }) => (
        <option key={key} value={id}>
          {agentName(key)}
        </option>
      ))}
    </Select>
  )
}
