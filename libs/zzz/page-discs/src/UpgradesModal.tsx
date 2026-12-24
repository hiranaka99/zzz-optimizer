import { CardThemed, ModalWrapper } from '@genshin-optimizer/common/ui'
import { initialTeam } from '@genshin-optimizer/zzz/db'
import { useDatabaseContext, useTeam } from '@genshin-optimizer/zzz/db-ui'
import { ValidatedTeams } from '@genshin-optimizer/zzz/db-ui/validated-teams'
import { OptTargetSelectedLabel } from '@genshin-optimizer/zzz/formula-ui'
import {
  type AgentCheck,
  AgentTargetProvider,
  type AgentUpgrades,
  findAgentUpgrades,
  hasGear,
  TargetMetric,
  UpgradeBasis,
  UpgradeMethod,
  UpgradeResults,
  UpgradeRow,
  useAgentChecks,
  useUpgradeWork,
} from '@genshin-optimizer/zzz/formula-ui/upgrades'
import {
  canBeat,
  compareUpgrades,
  type Upgrade,
} from '@genshin-optimizer/zzz/solver'
import { useCharacterNames } from '@genshin-optimizer/zzz/ui/character'
import CloseIcon from '@mui/icons-material/Close'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import UpgradeIcon from '@mui/icons-material/Upgrade'
import {
  Box,
  Button,
  CardContent,
  CardHeader,
  Divider,
  IconButton,
  Stack,
  Typography,
} from '@mui/material'
import { memo, Suspense, useId, useMemo, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

/** What the selected discs would do for each Agent. Works only while open. */
export function UpgradesModal({
  discIds,
  onHide,
}: {
  discIds: readonly string[]
  onHide: () => void
}) {
  const { t } = useTranslation(['upgrades', 'ui'])
  const titleId = useId()
  return (
    <ModalWrapper
      open
      onClose={onHide}
      containerProps={{
        role: 'dialog',
        'aria-modal': true,
        'aria-labelledby': titleId,
      }}
    >
      <CardThemed>
        <CardHeader
          disableTypography
          title={
            <Typography id={titleId} component="h2" variant="h6">
              <UpgradeIcon sx={{ verticalAlign: 'text-top', mr: 1 }} />
              {t('title')}
            </Typography>
          }
          action={
            <IconButton
              aria-label={t('ui:close')}
              onClick={onHide}
              sx={{ p: 1.25 }}
            >
              <CloseIcon />
            </IconButton>
          }
        />
        <Divider />
        <CardContent sx={{ px: { xs: 1, sm: 2 } }}>
          <Stack spacing={1}>
            <Typography>{t('agents.intro')}</Typography>
            <UpgradeMethod />
            <ValidatedTeams>
              <Results discIds={discIds} />
            </ValidatedTeams>
          </Stack>
        </CardContent>
      </CardThemed>
    </ModalWrapper>
  )
}

function Results({ discIds }: { discIds: readonly string[] }) {
  const { t } = useTranslation('upgrades')
  const checks = useAgentChecks(discIds)
  // Agents without a disc to compare only need a look at their target.
  const work = useMemo(() => {
    const geared = checks.filter(hasGear)
    return [
      ...geared.filter(({ discs }) => discs.length),
      ...geared.filter(({ discs }) => !discs.length),
    ]
  }, [checks])
  const results = useUpgradeWork(work, findAgentUpgrades)
  const { rows, hidden } = useMemo(() => {
    const all = work.flatMap((check) =>
      (results.get(check)?.found ?? []).flatMap((agent) =>
        agent.upgrades.map((upgrade): Row => ({ agent, upgrade }))
      )
    )
    const rows = all
      .filter(({ upgrade }) => canBeat(upgrade))
      .sort((a, b) => compareUpgrades(a.upgrade, b.upgrade))
    return { rows, hidden: all.length - rows.length }
  }, [work, results])

  const finished = work.filter((check) => {
    const state = results.get(check)?.state
    return state && state !== 'working'
  })
  const done = finished.length === work.length
  const failed = finished.filter(
    (check) => results.get(check)?.state === 'failed'
  )
  const inactive = finished.filter((check) => {
    const [agent] = results.get(check)?.found ?? []
    return agent && !agent.target.tag
  })
  const compared = finished.filter(
    (check) =>
      check.discs.length && !failed.includes(check) && !inactive.includes(check)
  )
  const status = !checks.length
    ? t('agents.noAgents')
    : !discIds.length
      ? t('agents.noDiscs')
      : done
        ? [
            t('agents.checked', {
              discs: t('agents.discs', { count: discIds.length }),
              agents: t('agents.agents', { count: compared.length }),
            }),
            t('agents.better', { count: rows.length }),
          ].join(' ')
        : t('checking')
  return (
    <>
      <LeftOut
        missingGear={checks.filter((check) => !hasGear(check))}
        missingTarget={inactive}
        excluded={work.filter(
          (check) => !check.discs.length && !inactive.includes(check)
        )}
        failed={failed}
      />
      <UpgradeResults
        status={status}
        progress={done ? undefined : finished.length / work.length}
        progressText={
          <Trans
            t={t}
            i18nKey="agents.progress"
            values={{ done: finished.length, total: work.length }}
            components={{ strong: <strong /> }}
          />
        }
        items={rows}
      >
        {({ agent, upgrade }) => (
          <AgentRow
            key={`${agent.check.key}:${upgrade.disc.id}`}
            agent={agent}
            upgrade={upgrade}
          />
        )}
      </UpgradeResults>
      {done && hidden > 0 && (
        <Typography variant="body2" color="text.secondary">
          <Trans
            t={t}
            i18nKey="agents.notListed"
            count={hidden}
            components={{ strong: <strong /> }}
          />
        </Typography>
      )}
    </>
  )
}

/** Names the Agents without results, and what they are missing. */
function LeftOut(
  reasons: Record<
    'missingGear' | 'missingTarget' | 'excluded' | 'failed',
    AgentCheck[]
  >
) {
  const { t } = useTranslation('upgrades')
  const { names } = useCharacterNames()
  const titleId = useId()
  const { missingGear, missingTarget, excluded, failed } = reasons
  const notes = Object.entries({ missingGear, missingTarget, excluded, failed })
    .filter(([, checks]) => checks.length)
    .map(([reason, checks]) => [
      reason,
      checks.map(({ key }) => names[key]).join(', '),
    ])
  if (!notes.length) return null
  return (
    <Box role="group" aria-labelledby={titleId}>
      <Typography id={titleId} variant="body2" sx={{ fontWeight: 700 }}>
        {t('agents.leftOut')}
      </Typography>
      <Box component="ul" sx={{ m: 0, pl: 2.5, color: 'text.secondary' }}>
        {notes.map(([reason, agents]) => (
          <Typography key={reason} component="li" variant="body2">
            {t(`agents.${reason}`, { agents })}
          </Typography>
        ))}
      </Box>
    </Box>
  )
}

type Row = { agent: AgentUpgrades; upgrade: Upgrade }

const AgentRow = memo(function AgentRow({ agent, upgrade }: Row) {
  const { t } = useTranslation('upgrades')
  const { names } = useCharacterNames()
  const { database } = useDatabaseContext()
  const [open, setOpen] = useState(false)
  const basisId = useId()
  const { key } = agent.check
  // Optimize opens the Agent that was chosen there last, also in a new tab.
  const chooseAgent = () => database.dbMeta.set({ optCharKey: key })
  const { ref, tag } = agent.target
  if (!ref || !tag) return null
  return (
    <UpgradeRow
      upgrade={upgrade}
      agent={names[key]}
      target={
        <Box sx={{ typography: 'body2' }}>
          <Box component="span" sx={{ color: 'text.secondary' }}>
            {t('row.target')}{' '}
          </Box>
          <Suspense fallback="…">
            <AgentTargetProvider agent={agent}>
              <OptTargetSelectedLabel
                formulaRef={ref}
                attribute={tag.attribute}
                inline
              />
            </AgentTargetProvider>
          </Suspense>
          {' · '}
          <TargetMetric dim={ref.dim} />
        </Box>
      }
      action={
        <>
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              columnGap: 1,
              '& > .MuiButton-root': {
                minHeight: { xs: 44, sm: 36 },
                textAlign: 'start',
              },
            }}
          >
            <Button
              size="small"
              variant="text"
              color="inherit"
              aria-expanded={open}
              aria-controls={open ? basisId : undefined}
              endIcon={open ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              onClick={() => setOpen(!open)}
            >
              {t('row.basis', { agent: names[key] })}
            </Button>
            <Button
              size="small"
              variant="text"
              color="inherit"
              component={Link}
              to="/optimize"
              onClick={chooseAgent}
              onAuxClick={({ button }) => {
                // The middle one, which opens a new tab
                if (button === 1) chooseAgent()
              }}
              sx={{ textDecoration: 'underline' }}
            >
              {t('row.open', { agent: names[key] })}
            </Button>
          </Box>
          {open && (
            <div id={basisId}>
              <Suspense fallback="…">
                <AgentTargetProvider agent={agent}>
                  <Basis agent={agent} current={upgrade.current} />
                </AgentTargetProvider>
              </Suspense>
            </div>
          )}
        </>
      }
    />
  )
})

function Basis({ agent, current }: { agent: AgentUpgrades; current: number }) {
  const { key } = agent.check
  const saved = useTeam(key)
  const team = useMemo(() => saved ?? initialTeam(key), [saved, key])
  const { ref, tag } = agent.target
  return (
    ref &&
    tag && (
      <UpgradeBasis formulaRef={ref} tag={tag} current={current} team={team} />
    )
  )
}
