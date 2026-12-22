import { useBoolState } from '@genshin-optimizer/common/react-util'
import { CardThemed, ModalWrapper } from '@genshin-optimizer/common/ui'
import { allDiscSetKeys, isWengineKey } from '@genshin-optimizer/zzz/consts'
import {
  initialOptConfig,
  type OptConfig,
  type Team,
} from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  useCharacterContext,
  useDatabaseContext,
  useStableTeamSlice,
  useTeam,
} from '@genshin-optimizer/zzz/db-ui'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import CheckBoxIcon from '@mui/icons-material/CheckBox'
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank'
import CloseIcon from '@mui/icons-material/Close'
import FilterAltIcon from '@mui/icons-material/FilterAlt'
import RestartAltIcon from '@mui/icons-material/RestartAlt'
import {
  Button,
  type ButtonProps,
  CardContent,
  CardHeader,
  Divider,
  IconButton,
  Skeleton,
  Stack,
} from '@mui/material'
import {
  type ReactNode,
  type RefObject,
  Suspense,
  useContext,
  useRef,
} from 'react'
import { useTranslation } from 'react-i18next'

const focusRing = { outline: '2px solid white', outlineOffset: -3 }

export const filterConditionals = (team?: Team) =>
  team?.frames[0]?.conditionals ?? []

export type FilterKind = 'disc' | 'wengine'

const filterKeys = {
  disc: [
    'levelLow',
    'levelHigh',
    'slot4',
    'slot5',
    'slot6',
    'setFilter2',
    'setFilter4',
    'allowRainbow',
    'useEquipped',
  ],
  wengine: ['wlevelLow', 'wlevelHigh', 'wEngineTypes', 'useEquippedWengine'],
} as const satisfies Record<FilterKind, (keyof OptConfig)[]>

const sameFilter = (a: unknown, b: unknown) =>
  Array.isArray(a) && Array.isArray(b)
    ? a.length === b.length && a.every((value) => b.includes(value))
    : a === b

/** Puts one group of filters back to what a new agent starts with. */
export function useRestoreDefaults(kind: FilterKind) {
  const { database } = useDatabaseContext()
  const { optConfigId, optConfig } = useContext(OptConfigContext)
  const { key } = useCharacterContext()!
  const initial = {
    ...initialOptConfig(),
    wEngineTypes: [getCharacterMeta(key).specialty],
  }
  const defaults: Partial<OptConfig> = Object.fromEntries(
    filterKeys[kind].map((key) => [key, initial[key]])
  )
  return {
    changed: filterKeys[kind].some(
      (key) => !sameFilter(optConfig[key], defaults[key])
    ),
    restore: () => database.optConfigs.set(optConfigId, defaults),
  }
}

/** Conditionals of this agent that are on, for the sheets a dialog shows. */
function useActiveConditionals(kind: FilterKind) {
  const key = useCharacterContext()!.key
  const team = useTeam(key)
  const conditionals = useStableTeamSlice(team, filterConditionals)
  const isSheet: (sheet: string) => boolean =
    kind === 'disc'
      ? (sheet) => (allDiscSetKeys as readonly string[]).includes(sheet)
      : (sheet) => isWengineKey(sheet)
  return conditionals.filter(
    ({ sheet, src, condValue }) => condValue && src === key && isSheet(sheet)
  ).length
}

export function EquipmentFilterDialog({
  opener,
  title,
  kind,
  children,
}: {
  opener: RefObject<HTMLButtonElement | null>
  title: string
  kind: FilterKind
  children: ReactNode
}) {
  const [show, onOpen, onClose] = useBoolState()
  const { t } = useTranslation(['ui', 'page_optimize'])
  const { changed, restore } = useRestoreDefaults(kind)
  const active = useActiveConditionals(kind)
  const close = useRef<HTMLButtonElement>(null)
  return (
    <>
      <Button
        ref={opener}
        variant="contained"
        color="info"
        size="small"
        fullWidth
        onClick={onOpen}
        aria-haspopup="dialog"
        sx={{ minHeight: { xs: 44, sm: 32 } }}
      >
        {title}
        {!!active && (
          <>
            {' · '}
            {t('page_optimize:conditionalsOn', { count: active })}
          </>
        )}
      </Button>
      <ModalWrapper
        open={show}
        onClose={onClose}
        containerProps={{
          role: 'dialog',
          'aria-modal': true,
          'aria-label': title,
        }}
      >
        <CardThemed
          sx={{
            '& button:focus-visible, & input[type="number"]:focus-visible':
              focusRing,
          }}
        >
          <CardHeader
            title={
              <>
                <FilterAltIcon sx={{ verticalAlign: 'middle', mr: 1 }} />
                {title}
              </>
            }
            slotProps={{ title: { component: 'h2' } }}
            action={
              <>
                {changed && (
                  <Button
                    color="error"
                    size="small"
                    startIcon={<RestartAltIcon />}
                    sx={{ minHeight: 44 }}
                    onClick={() => {
                      // This button goes away once there is nothing to restore
                      restore()
                      close.current?.focus()
                    }}
                  >
                    {t('page_optimize:restoreDefaults')}
                  </Button>
                )}
                <IconButton
                  ref={close}
                  autoFocus
                  onClick={onClose}
                  aria-label={t('close')}
                >
                  <CloseIcon />
                </IconButton>
              </>
            }
          />
          <Divider />
          <CardContent>
            <Suspense fallback={<Skeleton width="100%" height={500} />}>
              <Stack spacing={1}>{children}</Stack>
            </Suspense>
          </CardContent>
        </CardThemed>
      </ModalWrapper>
    </>
  )
}

export function EquipmentFilterToggle({
  selected,
  ...props
}: ButtonProps & { selected: boolean }) {
  return (
    <Button
      aria-pressed={selected}
      startIcon={selected ? <CheckBoxIcon /> : <CheckBoxOutlineBlankIcon />}
      color={selected ? 'success' : 'secondary'}
      sx={{ '&:focus-visible': focusRing }}
      {...props}
    />
  )
}
