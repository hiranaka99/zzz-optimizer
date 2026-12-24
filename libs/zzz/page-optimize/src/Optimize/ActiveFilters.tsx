import { useBoolState } from '@genshin-optimizer/common/react-util'
import { getUnitStr } from '@genshin-optimizer/common/util'
import {
  allSpecialtyKeys,
  discMaxLevel,
  discSlotToMainStatKeys,
  statKeyTextMap,
  wengineMaxLevel,
} from '@genshin-optimizer/zzz/consts'
import type { FilterField, OptConfig } from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  useCharacterContext,
  useDatabaseContext,
  useProtectedAgents,
} from '@genshin-optimizer/zzz/db-ui'
import CloseIcon from '@mui/icons-material/Close'
import EditIcon from '@mui/icons-material/Edit'
import RestartAltIcon from '@mui/icons-material/RestartAlt'
import ShieldIcon from '@mui/icons-material/Shield'
import { Box, Button, Typography, useMediaQuery, useTheme } from '@mui/material'
import {
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useRef,
} from 'react'
import { useTranslation } from 'react-i18next'
import {
  EquipmentDialog,
  type FilterKind,
  useRestoreDefaults,
} from './EquipmentFilterControls'
import { ProtectedAgentsList } from './ProtectedAgents'

/** Clearing a rule widens it fully, unlike Reset. */
type Rule = { label: string; clear: Partial<Pick<OptConfig, FilterField>> }
type Opener = { opener: RefObject<HTMLButtonElement | null> }

function levelRange(low: number, high: number) {
  return low === high ? low : `${low}–${high}`
}

const ruleSx = {
  maxWidth: '100%',
  minHeight: { xs: 44, sm: 32 },
  overflowWrap: 'anywhere',
  '&:focus-visible': { outline: '2px solid currentColor' },
} as const

/** Shows whose gear is left out. The other Agents' gear is still allowed. */
function useProtectedAgentsFilter(
  useEquipped: boolean,
  opener: Opener['opener']
) {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const [show, onOpen, onClose] = useBoolState()
  const button = useRef<HTMLButtonElement>(null)
  // The dialog returns focus to the button that opened it, which is gone once
  // the last protected Agent was turned off, even if one was turned on again.
  useEffect(() => {
    if (!show) return
    return () => (button.current ?? opener.current)?.focus()
  }, [show, opener])
  const { key: characterKey } = useCharacterContext()!
  const agents = useProtectedAgents().filter((key) => key !== characterKey)
  return {
    filter: useEquipped && !!agents.length && (
      <Button
        ref={button}
        size="small"
        variant="outlined"
        color="inherit"
        startIcon={<ShieldIcon />}
        endIcon={<EditIcon />}
        aria-haspopup="dialog"
        sx={ruleSx}
        onClick={onOpen}
      >
        {t('restrictions.protectedAgents', {
          count: agents.length,
          names: agents.map((key) => t(`charNames_gen:${key}`)).join(', '),
        })}
      </Button>
    ),
    // Apart from the filter, which goes away with the last protected Agent.
    dialog: (
      <EquipmentDialog
        open={show}
        onClose={onClose}
        title={t('protectedAgents.title')}
        Icon={ShieldIcon}
      >
        <ProtectedAgentsList />
      </EquipmentDialog>
    ),
  }
}

export function ActiveDiscFilters({ opener }: Opener) {
  const { t } = useTranslation(['page_optimize', 'discNames_gen'])
  const { optConfig } = useContext(OptConfigContext)
  const { filter, dialog } = useProtectedAgentsFilter(
    optConfig.useEquipped,
    opener
  )
  const rules: Rule[] = []
  for (const pieces of [2, 4] as const) {
    const key = `setFilter${pieces}` as const
    const sets = optConfig[key]
    if (!sets.length) continue
    rules.push({
      label: t('restrictions.set', {
        pieces,
        name:
          sets.length === 1
            ? t(`discNames_gen:${sets[0]}`)
            : t('restrictions.setCount', { count: sets.length }),
      }),
      clear: { [key]: [] },
    })
  }
  const { levelLow, levelHigh } = optConfig
  if (levelLow !== 0 || levelHigh !== discMaxLevel.S)
    rules.push({
      label: t('restrictions.discLevel', {
        range: levelRange(levelLow, levelHigh),
      }),
      clear: { levelLow: 0, levelHigh: discMaxLevel.S },
    })
  for (const slot of ['4', '5', '6'] as const) {
    const key = `slot${slot}` as const
    const allowed = optConfig[key]
    const all = discSlotToMainStatKeys[slot]
    if (all.every((stat) => allowed.includes(stat))) continue
    const [stat] = allowed
    rules.push({
      label: t('restrictions.slot', {
        slot,
        stats:
          allowed.length === 1
            ? `${statKeyTextMap[stat] ?? stat}${getUnitStr(stat)}`
            : t('restrictions.statCount', { count: allowed.length }),
      }),
      clear: { [key]: [...all] },
    })
  }
  if (!optConfig.allowRainbow)
    rules.push({
      label: t('restrictions.layout'),
      clear: { allowRainbow: true },
    })
  if (!optConfig.useEquipped)
    rules.push({
      label: t('restrictions.discOwners'),
      clear: { useEquipped: true },
    })
  return (
    <>
      <RuleButtons
        rules={rules}
        protectedAgentsFilter={filter}
        opener={opener}
        kind="disc"
        defaults={t('restrictions.discDefaults')}
      />
      {dialog}
    </>
  )
}

export function ActiveWengineFilters({ opener }: Opener) {
  const { t } = useTranslation(['page_optimize', 'page_wengine'])
  const { optConfig } = useContext(OptConfigContext)
  const { wlevelLow, wlevelHigh, wEngineTypes, useEquippedWengine } = optConfig
  const { filter, dialog } = useProtectedAgentsFilter(
    useEquippedWengine,
    opener
  )
  const rules: Rule[] = []
  if (wlevelLow !== 0 || wlevelHigh !== wengineMaxLevel)
    rules.push({
      label: t('restrictions.wengineLevel', {
        range: levelRange(wlevelLow, wlevelHigh),
      }),
      clear: { wlevelLow: 0, wlevelHigh: wengineMaxLevel },
    })
  if (!allSpecialtyKeys.every((type) => wEngineTypes.includes(type)))
    rules.push({
      label: t('restrictions.specialty', {
        names:
          wEngineTypes
            .map((type) => t(`page_wengine:specialty.${type}`))
            .join(', ') || t('restrictions.none'),
      }),
      clear: { wEngineTypes: [...allSpecialtyKeys] },
    })
  if (!useEquippedWengine)
    rules.push({
      label: t('restrictions.wengineOwners'),
      clear: { useEquippedWengine: true },
    })
  return (
    <>
      <RuleButtons
        rules={rules}
        protectedAgentsFilter={filter}
        opener={opener}
        kind="wengine"
        defaults={t('restrictions.wengineDefaults')}
      />
      {dialog}
    </>
  )
}

function RuleButtons({
  rules,
  protectedAgentsFilter,
  opener,
  kind,
  defaults,
}: Opener & {
  rules: Rule[]
  /** Follows the other active filters. No default and no reset covers it. */
  protectedAgentsFilter: ReactNode
  kind: FilterKind
  defaults: string
}) {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const { optConfigId } = useContext(OptConfigContext)
  const compact = useMediaQuery(useTheme().breakpoints.down('sm'))
  const { isDefault, changed, restore } = useRestoreDefaults(kind)
  const isDefaultRule = ({ clear }: Rule) =>
    (Object.keys(clear) as FilterField[]).every(isDefault)
  const defaultRules = rules.filter(isDefaultRule)
  function group(items: Rule[], heading?: string, more?: ReactNode) {
    if (!items.length && !more) return null
    return (
      <Box
        role="group"
        aria-label={heading ?? t('restrictions.custom')}
        sx={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 0.75,
        }}
      >
        {heading && !compact && (
          <Typography variant="caption">
            {t('restrictions.defaults')}
          </Typography>
        )}
        {items.map(({ label, clear }) => (
          <Button
            key={label}
            aria-label={t('restrictions.remove', { label })}
            size="small"
            variant={heading ? 'text' : 'outlined'}
            color="inherit"
            endIcon={<CloseIcon />}
            sx={ruleSx}
            onClick={() => {
              database.optConfigs.set(optConfigId, clear)
              opener.current?.focus()
            }}
          >
            {label}
          </Button>
        ))}
        {more}
      </Box>
    )
  }
  if (!rules.length && !protectedAgentsFilter && !changed) return null
  return (
    <>
      {group(
        rules.filter((rule) => !isDefaultRule(rule)),
        undefined,
        protectedAgentsFilter
      )}
      {compact && defaultRules.length > 0 ? (
        <Box component="details">
          <Box
            component="summary"
            sx={{
              cursor: 'pointer',
              typography: 'body2',
              lineHeight: '44px',
              color: 'text.secondary',
            }}
          >
            {defaults} (<strong>{defaultRules.length}</strong>)
          </Box>
          {group(defaultRules, defaults)}
        </Box>
      ) : (
        group(defaultRules, defaults)
      )}
      {changed && (
        <Button
          variant="text"
          size="small"
          color="inherit"
          startIcon={<RestartAltIcon />}
          sx={{ alignSelf: 'flex-start', minHeight: { xs: 44, sm: 32 } }}
          onClick={() => {
            restore()
            opener.current?.focus()
          }}
        >
          {t('restoreDefaults')}
        </Button>
      )}
    </>
  )
}
