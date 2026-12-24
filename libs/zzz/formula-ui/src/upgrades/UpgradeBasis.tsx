import { getUnitStr, valueString } from '@genshin-optimizer/common/util'
import {
  getTeamEnemy,
  getTeamTarget,
  type Team,
  teamCharacterKeys,
} from '@genshin-optimizer/zzz/db'
import { usePickedEnemy } from '@genshin-optimizer/zzz/db-ui'
import * as enemyMeta from '@genshin-optimizer/zzz/formula/meta/common/enemy'
import { useCharacterNames } from '@genshin-optimizer/zzz/ui/character'
import { Box, Typography } from '@mui/material'
import { Trans, useTranslation } from 'react-i18next'
import type { ResolvedOptTarget } from '../agentCalculator'
import { TagDisplay } from '../components'
import { OptTargetLabel, targetMetricKey } from '../OptTargetLabel'

/** The target, squad and enemy that an Agent's upgrade candidates count with. */
export function UpgradeBasis({
  target,
  current,
  team,
}: {
  target: ResolvedOptTarget
  /** The target's value with the equipped build, once it is known */
  current: number | undefined
  team: Team
}) {
  const { t } = useTranslation(['upgrades', 'page_optimize'])
  const { names } = useCharacterNames()
  const { conditionals, critMode, enemyStats } = getTeamTarget(team).settings
  const picked = usePickedEnemy(getTeamEnemy(team))
  const { isStunned } = enemyMeta.conditionals
  const stunned = conditionals.some(
    ({ sheet, condKey, condValue }) =>
      sheet === isStunned.sheet && condKey === isStunned.name && condValue
  )
  return (
    <Box
      component="dl"
      aria-label={t('basis.title')}
      sx={{
        m: 0,
        display: 'grid',
        gridTemplateColumns: 'max-content minmax(0, 1fr)',
        columnGap: 1.5,
        typography: 'body2',
        overflowWrap: 'anywhere',
        fontVariantNumeric: 'tabular-nums',
        '& > dt': { color: 'text.secondary' },
        '& > dd': { m: 0 },
      }}
    >
      <dt>{t('basis.target')}</dt>
      <dd>
        <OptTargetLabel target={target} inline />
        <div>
          <TargetMetric target={target} />
          {' · '}
          {t('page_optimize:hitMode', {
            mode: t(`page_optimize:hitModes.${critMode}`),
          })}
          {current !== undefined && (
            <>
              {' · '}
              <Trans
                t={t}
                i18nKey="basis.now"
                values={{
                  value: valueString(
                    current,
                    getUnitStr((!target.several && target.tag?.q) || '')
                  ),
                }}
              />
            </>
          )}
        </div>
      </dd>
      <dt>{t('basis.squad')}</dt>
      <dd>
        {teamCharacterKeys(team)
          .map((key) => names[key])
          .join(', ')}
      </dd>
      <dt>{t('basis.enemy')}</dt>
      <dd>
        {picked && (
          <>
            {picked.changed
              ? t('basis.enemyChanged', { name: picked.choice.name })
              : picked.choice.name}
            {' · '}
          </>
        )}
        <Trans
          t={t}
          i18nKey="basis.def"
          values={{ value: team.enemyDef }}
          components={{ strong: <strong /> }}
        />
        {' · '}
        {stunned ? (
          <Trans
            t={t}
            i18nKey="basis.stunned"
            values={{ value: team.enemyStunMultiplier }}
            components={{ strong: <strong /> }}
          />
        ) : (
          t('basis.notStunned')
        )}
        {enemyStats.map(({ tag, value }, i) => (
          <Typography
            key={`${tag.q}:${tag.attribute}:${i}`}
            component="span"
            variant="body2"
          >
            {' · '}
            <TagDisplay
              tag={{ ...tag, qt: 'common', et: 'enemy', sheet: 'agg' }}
            />{' '}
            <strong>
              {value}
              {getUnitStr(tag.q)}
            </strong>
          </Typography>
        ))}
      </dd>
    </Box>
  )
}

/** What a target measures, such as its DMG or its Daze. */
export function TargetMetric({
  target,
}: {
  target: Pick<ResolvedOptTarget, 'several' | 'ref'>
}) {
  const { t } = useTranslation('page_optimize')
  return t([targetMetricKey(target), 'unknownMetric'])
}
