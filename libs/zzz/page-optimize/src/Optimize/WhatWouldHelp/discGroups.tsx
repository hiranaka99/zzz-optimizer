import type {
  DiscMainStatKey,
  DiscSubStatKey,
} from '@genshin-optimizer/zzz/consts'
import type { SquadMember } from '@genshin-optimizer/zzz/formula-ui'
import {
  discChanges,
  type MainStatChanges,
} from '@genshin-optimizer/zzz/formula-ui/upgrades'
import { StatDisplay } from '@genshin-optimizer/zzz/ui/character'
import { Trans, useTranslation } from 'react-i18next'
import type { ChangeGroup } from './ChangeGroups'

/** One more roll of each substat, and each other main stat. None without discs. */
export function discGroups(member: SquadMember): ChangeGroup[] {
  const { rolls, leftOutRoll, mainStats } = discChanges(member)
  if (!rolls.length) return []
  return [
    {
      id: 'roll',
      title: <DiscText id="roll" />,
      notes: <RollNotes leftOut={leftOutRoll} />,
      rows: rolls.map(({ stat, change }) => ({
        id: stat,
        label: <StatDisplay statKey={stat} showPercent />,
        change,
      })),
    },
    ...mainStats.map(({ disc, changes, leftOut }) => ({
      id: `mainStat${disc.slotKey}`,
      title: <DiscText id="mainStat" slot={disc.slotKey} />,
      notes: <MainStatNotes disc={disc} leftOut={leftOut} />,
      rows: changes.map(({ stat, change }) => ({
        id: stat,
        label: <StatDisplay statKey={stat} showPercent />,
        change,
      })),
    })),
  ]
}

function RollNotes({ leftOut }: { leftOut?: DiscSubStatKey }) {
  const { t } = useTranslation('whatWouldHelp')
  return (
    <>
      <div>{t('discs.rollValue')}</div>
      {leftOut && (
        <div>
          {t('discs.rollLeftOut')}{' '}
          <StatDisplay statKey={leftOut} showPercent disableIcon />
        </div>
      )}
    </>
  )
}

function DiscText({ id, slot }: { id: 'roll' | 'mainStat'; slot?: string }) {
  const { t } = useTranslation('whatWouldHelp')
  return t(`discs.${id}`, { slot })
}

function MainStatNotes({
  disc: { mainStatKey, rarity, level },
  leftOut,
}: Pick<MainStatChanges, 'disc' | 'leftOut'>) {
  const { t } = useTranslation('whatWouldHelp')
  return (
    <>
      <div>
        <Trans
          t={t}
          i18nKey="discs.insteadOf"
          values={{ rarity, level }}
          components={{
            strong: <strong />,
            stat: <StatDisplay statKey={mainStatKey} showPercent disableIcon />,
          }}
        />
      </div>
      {!!leftOut.length && (
        <div>
          {t(leftOut.length > 1 ? 'discs.leftOutSeveral' : 'discs.leftOut')}{' '}
          <StatNames stats={leftOut} />
        </div>
      )}
    </>
  )
}

const StatNames = ({ stats }: { stats: readonly DiscMainStatKey[] }) =>
  stats.map((stat, i) => (
    <span key={stat}>
      {!!i && ', '}
      <StatDisplay statKey={stat} showPercent disableIcon />
    </span>
  ))
