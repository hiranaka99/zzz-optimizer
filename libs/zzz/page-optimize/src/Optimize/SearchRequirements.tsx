import { getUnitStr } from '@genshin-optimizer/common/util'
import type { CharacterKey, DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import {
  anyDiscRules,
  type ICachedDisc,
  type ICachedWengine,
} from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  useCharacterContext,
  useDatabaseContext,
  useInventoryLocked,
  useProtectedAgents,
} from '@genshin-optimizer/zzz/db-ui'
import { CharacterEditor } from '@genshin-optimizer/zzz/formula-ui'
import {
  getEligibleEquipment,
  type LimitCheck,
} from '@genshin-optimizer/zzz/solver'
import { Box, Button, Stack, Typography } from '@mui/material'
import {
  type ReactNode,
  type RefObject,
  useContext,
  useMemo,
  useState,
} from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { AllowAnyDiscs } from './RecommendedDiscs'
import { statLimitLabel } from './StatFilterCard'
import { reachableText } from './statLimits'

type TriggerRef = RefObject<Pick<HTMLButtonElement, 'focus' | 'click'> | null>

function Requirement({ children }: { children: ReactNode }) {
  return (
    <Box
      component="li"
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: 1,
      }}
    >
      {children}
    </Box>
  )
}

function OpenControl({
  trigger,
  children,
}: {
  trigger: TriggerRef
  children: ReactNode
}) {
  // Restore focus to a persistent control even if the requirement disappears.
  function open() {
    trigger.current?.focus()
    trigger.current?.click()
  }
  return (
    <Button variant="outlined" color="inherit" onClick={open}>
      {children}
    </Button>
  )
}

export function NoMatchingBuilds({
  discFilters,
  limits,
}: {
  discFilters: TriggerRef
  limits: LimitCheck[] | 'checking' | undefined
}) {
  const { t } = useTranslation('page_optimize')
  const { optConfig } = useContext(OptConfigContext)
  const { setFilter2, setFilter4, allowRainbow, statFilters } = optConfig
  const anyRules = anyDiscRules()
  const restrictedSets = !!(setFilter2.length || setFilter4.length)
  const restrictedDiscs =
    restrictedSets ||
    (['slot4', 'slot5', 'slot6'] as const).some(
      (slot) => optConfig[slot].length < anyRules[slot].length
    )
  const limitedStats = statFilters.some(({ disabled }) => !disabled)
  const blocking = Array.isArray(limits) && limits.some(({ blocks }) => blocks)
  if (Array.isArray(limits))
    return (
      <Stack role="status" spacing={0.5} sx={{ alignItems: 'flex-start' }}>
        <Typography>
          {t(blocking ? 'limitsBlock' : 'limitsConflict')}
        </Typography>
        <Stack component="ul" spacing={0.5} sx={{ m: 0, p: 0 }}>
          {limits
            .filter(({ blocks }) => blocks || !blocking)
            .map((check) => (
              <BlockingLimit key={check.index} check={check} />
            ))}
        </Stack>
        {restrictedDiscs && <AllowAnyDiscs discFilters={discFilters} />}
      </Stack>
    )
  return (
    <Stack role="status" spacing={0.5} sx={{ alignItems: 'flex-start' }}>
      <Typography>{t('noBuilds')}</Typography>
      {limitedStats && (
        <Typography>
          {t(limits === 'checking' ? 'checkingLimits' : 'reviewStatLimits')}
        </Typography>
      )}
      {restrictedSets && <Typography>{t('reviewSets')}</Typography>}
      {!allowRainbow && <Typography>{t('reviewRainbow')}</Typography>}
      {restrictedDiscs && <AllowAnyDiscs discFilters={discFilters} />}
      {(restrictedSets || !allowRainbow || !limitedStats) && (
        <OpenControl trigger={discFilters}>
          {t('adjustDiscFilters')}
        </OpenControl>
      )}
    </Stack>
  )
}

function BlockingLimit({ check }: { check: LimitCheck }) {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const { optConfigId } = useContext(OptConfigContext)
  const { filter } = check
  const { tag, isMax, value } = filter
  const stat = statLimitLabel(tag)
  return (
    <Requirement>
      <Typography>
        <Trans
          t={t}
          i18nKey={isMax ? 'limitTooLow' : 'limitTooHigh'}
          values={{
            stat,
            limit: `${value}${getUnitStr(tag.q)}`,
            best: reachableText(check),
          }}
        />
      </Typography>
      <Button
        variant="outlined"
        color="inherit"
        aria-label={t('disableNamedLimit', { stat })}
        onClick={() =>
          database.optConfigs.set(optConfigId, ({ statFilters }) => ({
            // Its position can have changed: deleting a limit that is switched
            // off doesn't outdate the check.
            statFilters: statFilters.map((limit) =>
              JSON.stringify(limit) === JSON.stringify(filter)
                ? { ...limit, disabled: true }
                : limit
            ),
          }))
        }
      >
        {t('disableLimit')}
      </Button>
    </Requirement>
  )
}

export function SearchRequirements({
  targetRef,
  targetMessage,
  missingWengine,
  missingSlots,
  squad,
  discs,
  wengines,
  discFilters,
  wengineFilters,
}: {
  targetRef: TriggerRef
  targetMessage: ReactNode
  missingWengine: boolean
  missingSlots: DiscSlotKey[]
  squad: readonly CharacterKey[]
  discs: readonly ICachedDisc[]
  wengines: readonly ICachedWengine[]
  discFilters: TriggerRef
  wengineFilters: TriggerRef
}) {
  const { t } = useTranslation('page_optimize')
  const { optConfig } = useContext(OptConfigContext)
  const { key } = useCharacterContext()!
  const [editing, setEditing] = useState(false)
  const locked = useInventoryLocked()
  const owned = useMemo(
    () => new Set(discs.map(({ slotKey }) => slotKey)),
    [discs]
  )
  const absent = missingSlots.filter((slot) => !owned.has(slot))
  const excluded = missingSlots.filter((slot) => owned.has(slot))
  const protectedAgents = useProtectedAgents()
  // What the same filters would allow if nobody's gear were left out.
  const withHeldGear = useMemo(
    () => getEligibleEquipment(key, [], [], optConfig, discs, wengines),
    [key, optConfig, discs, wengines]
  )
  /** Who wears the gear, as the end of the message's translation key. */
  function heldBy(gear: readonly (ICachedDisc | ICachedWengine)[]) {
    if (!gear.length) return undefined
    // The squad's gear stays out even without the protection.
    const inSquad = gear.filter(
      ({ location }) => location && squad.includes(location)
    ).length
    if (!inSquad) return 'Protected'
    return inSquad === gear.length ? 'Squad' : 'SquadOrProtected'
  }
  const slotsHeldBy = (holder: ReturnType<typeof heldBy>) =>
    excluded.filter((slot) => heldBy(withHeldGear.discsBySlot[slot]) === holder)
  const filteredOut = slotsHeldBy(undefined)
  // Other filters, such as the disc level, may be what excludes them.
  const allowAnyHelps = useMemo(() => {
    const filters = { ...optConfig, ...anyDiscRules() }
    const { discsBySlot } = getEligibleEquipment(
      key,
      squad,
      protectedAgents,
      filters,
      discs,
      []
    )
    return (slot: DiscSlotKey) => !!discsBySlot[slot].length
  }, [key, squad, protectedAgents, optConfig, discs])
  return (
    <Box role="status">
      <Stack component="ul" spacing={0.5} sx={{ m: 0, p: 0 }}>
        {targetMessage && (
          <Requirement>
            <Typography component="div">{targetMessage}</Typography>
            <OpenControl trigger={targetRef}>{t('chooseTarget')}</OpenControl>
          </Requirement>
        )}
        {missingWengine && (
          <Requirement>
            {!wengines.length ? (
              <>
                <Typography>{t('emptyWengines')}</Typography>
                <Button
                  component={Link}
                  to="/wengines"
                  color="inherit"
                  variant="outlined"
                >
                  {t('wengineInventory')}
                </Button>
              </>
            ) : optConfig.optWengine ? (
              <>
                <Typography>
                  {t(`missingWengine${heldBy(withHeldGear.wengines) ?? ''}`)}
                </Typography>
                <OpenControl trigger={wengineFilters}>
                  {t('adjustWengineFilters')}
                </OpenControl>
              </>
            ) : (
              <>
                <Typography>{t('equipWengine')}</Typography>
                <Button
                  variant="outlined"
                  color="inherit"
                  onClick={() => setEditing(true)}
                  disabled={locked}
                >
                  {t('editEquipment')}
                </Button>
              </>
            )}
          </Requirement>
        )}
        {!!absent.length && (
          <Requirement>
            <Typography>
              {t('emptyDiscs', {
                count: absent.length,
                slots: absent.join(', '),
              })}
            </Typography>
            <Button
              component={Link}
              to="/discs"
              color="inherit"
              variant="outlined"
            >
              {t('discInventory')}
            </Button>
          </Requirement>
        )}
        {!!excluded.length && (
          <Requirement>
            {!!filteredOut.length && (
              <Typography>
                {t('missingDisc', {
                  count: filteredOut.length,
                  slots: filteredOut.join(', '),
                })}
              </Typography>
            )}
            {(['Squad', 'Protected', 'SquadOrProtected'] as const).map(
              (holder) => {
                const slots = slotsHeldBy(holder)
                return (
                  !!slots.length && (
                    <Typography key={holder}>
                      {t(`missingDisc${holder}`, {
                        count: slots.length,
                        slots: slots.join(', '),
                      })}
                    </Typography>
                  )
                )
              }
            )}
            <OpenControl trigger={discFilters}>
              {t('adjustDiscFilters')}
            </OpenControl>
            {excluded.some(allowAnyHelps) && (
              <AllowAnyDiscs discFilters={discFilters} />
            )}
          </Requirement>
        )}
      </Stack>
      {editing && (
        <CharacterEditor characterKey={key} onClose={() => setEditing(false)} />
      )}
    </Box>
  )
}
