import { valueString } from '@genshin-optimizer/common/util'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  type BuildEquipPlan,
  takenPieces,
  type ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import { useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import {
  type AgentCalculation,
  type AgentSetup,
  calculateSetup,
  loadCalculatorSheets,
  OptTargetLabel,
  readAgentSetup,
  setupAfterEquip,
  targetUnit,
} from '@genshin-optimizer/zzz/formula-ui'
import {
  AgentTargetProvider,
  loadTargetNames,
  TargetMetric,
  useUpgradeWork,
} from '@genshin-optimizer/zzz/formula-ui/upgrades'
import { Box, Typography } from '@mui/material'
import { visuallyHidden } from '@mui/utils'
import { Suspense, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { changeText } from './BuildSummary'

type SideOf<Value> = { before: Value; after: Value }
type AgentChange = { key: CharacterKey; setup: SideOf<AgentSetup> }

/**
 * Everyone whose target to show: the one that the page uses first, which is that
 * of the plan's Agent or of `targetAgent`, then those who lose gear. A target Agent
 * who loses gear is there once, as the plan changes both in the same setup.
 */
function readChanges(
  database: ZzzDatabase,
  plan: BuildEquipPlan,
  used: CharacterKey
): AgentChange[] {
  const keys = new Set([used, ...takenPieces(plan).keys()])
  return [...keys].flatMap((key) => {
    const before = readAgentSetup(database, key)
    return before
      ? [{ key, setup: { before, after: setupAfterEquip(before, plan) } }]
      : []
  })
}

/** Works in small steps, so that the review can be used in between. */
async function* calculateChange(
  { setup: { before, after } }: AgentChange,
  signal: AbortSignal
): AsyncGenerator<SideOf<AgentCalculation>[]> {
  // Loaded sheets don't leave the page any time in between.
  const pause = () => new Promise((resolve) => setTimeout(resolve))
  await Promise.all([before, after].map(loadCalculatorSheets))
  await pause()
  if (signal.aborted) return
  const calculated = calculateSetup(before)
  await pause()
  if (signal.aborted) return
  const result = { before: calculated, after: calculateSetup(after) }
  // Also here, as a failed load would take down the page if a name waits for it.
  await loadTargetNames(result.after.target)
  yield [result]
}

/**
 * What a plan does to the target of each Agent whose gear it changes. Both
 * values are for the plan and the database as they were when this first showed.
 */
export function TargetChanges({
  plan,
  targetAgent,
}: {
  plan: BuildEquipPlan
  /** Whose target the page uses, if not that of the plan's Agent. */
  targetAgent?: CharacterKey | undefined
}) {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const titleId = useId()
  const [{ changes, work, used }] = useState(() => {
    const used = targetAgent ?? plan.agent
    const changes = readChanges(database, plan, used)
    // The player is looking at this target, also if it is a recommended one.
    // Nobody has asked for the one of another Agent.
    const work = changes.filter(
      ({ key, setup }) => key === used || setup.before.savedHits.length
    )
    return { changes, work, used }
  })
  const results = useUpgradeWork(work, calculateChange)
  const states = work.map((change) => results.get(change)?.state)
  const done = states.every((state) => state === 'done' || state === 'failed')
  return (
    <Box
      component="section"
      aria-labelledby={titleId}
      sx={{ position: 'relative' }}
    >
      <Typography
        id={titleId}
        component="h3"
        variant="subtitle1"
        sx={{ fontWeight: 'bold' }}
      >
        {t('targetChanges.title')}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {t('targetChanges.help')}
      </Typography>
      {changes.map((change) => {
        const result = results.get(change)
        return (
          <AgentRow
            key={change.key}
            change={change}
            chosen={work.includes(change)}
            named={change.key === used && used !== plan.agent}
            result={result?.found[0]}
            failed={result?.state === 'failed'}
          />
        )
      })}
      {/* Announces all values at once, and not as a second `status`. */}
      <Box aria-live="polite" style={visuallyHidden}>
        {done &&
          t(
            states.includes('failed')
              ? 'targetChanges.someFailed'
              : 'targetChanges.ready'
          )}
      </Box>
    </Box>
  )
}

function AgentRow({
  change: { key, setup },
  chosen,
  named,
  result,
  failed,
}: {
  change: AgentChange
  chosen: boolean
  /** Say that it is this Agent's target. They may not lose any gear. */
  named: boolean
  result: SideOf<AgentCalculation> | undefined
  failed: boolean
}) {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const nameId = useId()
  // Of the build after the swaps, whose missing hits explain a loss
  const target = result?.after.target
  const isStat = target && !target.several && target.ref?.sheet === 'stat'
  return (
    <Box
      role="group"
      aria-labelledby={nameId}
      sx={{ mt: 1, typography: 'body2', overflowWrap: 'anywhere' }}
    >
      <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 1 }}>
        <Typography
          id={nameId}
          component="h4"
          variant="body2"
          sx={{ fontWeight: 'bold' }}
        >
          {named
            ? t('targetChanges.of', { agent: t(`charNames_gen:${key}`) })
            : t(`charNames_gen:${key}`)}
        </Typography>
        {target && !isStat && (
          <Box component="span" sx={{ color: 'text.secondary' }}>
            <TargetMetric target={target} />
          </Box>
        )}
      </Box>
      {!chosen ? (
        t('targetChanges.noTarget')
      ) : (
        <Box
          sx={(theme) => {
            // Its room from the start, so that values don't move the buttons.
            // The names of hits take up to two lines on phones.
            const hits = Math.max(1, setup.before.savedHits.length)
            const height = (lines: number) =>
              `${lines * Number(theme.typography.body2.lineHeight)}em`
            return {
              // An inline name would add to the height of its line.
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1fr)',
              alignContent: 'start',
              minHeight: { xs: height(2 * hits + 2), sm: height(hits + 2) },
            }
          }}
        >
          {failed ? (
            t('targetChanges.failed')
          ) : (
            <>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 1fr)',
                }}
              >
                {target ? (
                  <Suspense fallback="…">
                    <AgentTargetProvider
                      agent={{
                        check: { key },
                        target,
                        calc: result.after.calc,
                      }}
                    >
                      <OptTargetLabel target={target} inline />
                    </AgentTargetProvider>
                  </Suspense>
                ) : (
                  '…'
                )}
              </Box>
              <Values
                // Here the gear that changes is a teammate's.
                setup={named ? undefined : setup}
                result={result}
              />
            </>
          )}
        </Box>
      )}
    </Box>
  )
}

const wearsGear = ({ agent: { wengine, discs } }: AgentSetup) =>
  !!wengine || !!discs.length

function Values({
  setup,
  result,
}: {
  /** To say when there is no gear to calculate with. */
  setup: AgentChange['setup'] | undefined
  result: SideOf<AgentCalculation> | undefined
}) {
  const { t } = useTranslation('page_optimize')
  if (result && result.after.value === undefined)
    return t(
      result.before.value === undefined
        ? 'targetChanges.inactive'
        : 'targetChanges.lost'
    )
  /** The value to compare, or why there is none */
  const side = (name: keyof SideOf<unknown>): number | string => {
    if (setup && !wearsGear(setup[name])) return t('targetChanges.noGear')
    if (!result) return '…'
    return result[name].value ?? t('unavailableTarget')
  }
  const before = side('before')
  const after = side('after')
  const text = (value: number | string) =>
    typeof value === 'number' && result
      ? valueString(value, targetUnit(result.after.target))
      : value
  // As in the results, there is no change in percent from zero.
  const compared =
    typeof before === 'number' && typeof after === 'number' && before !== 0
  const change = compared ? changeText(after, before) : undefined
  return (
    <Box
      component="dl"
      sx={{
        m: 0,
        display: 'grid',
        columnGap: 1,
        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
        fontVariantNumeric: 'tabular-nums',
        '& dt': { color: 'text.secondary' },
        '& dd': { m: 0, fontWeight: 'bold' },
      }}
    >
      <div>
        <dt>{t('targetChanges.before')}</dt>
        <dd>{text(before)}</dd>
      </div>
      <div>
        <dt>{t('targetChanges.after')}</dt>
        <dd>{text(after)}</dd>
      </div>
      {compared && (
        <div>
          <dt>{t('targetChanges.change')}</dt>
          <Box
            component="dd"
            sx={
              change
                ? { color: after > before ? 'success.light' : 'error.light' }
                : undefined
            }
          >
            {change ?? valueString(0, '%', 1)}
          </Box>
        </div>
      )}
    </Box>
  )
}
