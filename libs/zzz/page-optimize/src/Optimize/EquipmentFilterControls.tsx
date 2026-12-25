import { useBoolState } from '@genshin-optimizer/common/react-util'
import { CardThemed, ModalWrapper } from '@genshin-optimizer/common/ui'
import { objKeyMap } from '@genshin-optimizer/common/util'
import { type CharacterKey, isWengineKey } from '@genshin-optimizer/zzz/consts'
import {
  defaultOptConfig,
  type FilterField,
  type FilterGroup,
  filterFields,
  type OptConfig,
  type TeamConditional,
} from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  useCharacterContext,
  useDatabaseContext,
  useTargetSetting,
} from '@genshin-optimizer/zzz/db-ui'
import { useSetupOwner } from '@genshin-optimizer/zzz/formula-ui'
import CheckBoxIcon from '@mui/icons-material/CheckBox'
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank'
import CloseIcon from '@mui/icons-material/Close'
import FilterAltIcon from '@mui/icons-material/FilterAlt'
import RestartAltIcon from '@mui/icons-material/RestartAlt'
import ToggleOnIcon from '@mui/icons-material/ToggleOn'
import {
  Button,
  type ButtonProps,
  CardContent,
  CardHeader,
  IconButton,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material'
import {
  type ReactNode,
  type RefObject,
  Suspense,
  useContext,
  useRef,
} from 'react'
import { useTranslation } from 'react-i18next'
import { isDiscSheet } from '../assumptions'
import { useTargetAgent } from '../targetChoice'

const focusRing = { outline: '2px solid white', outlineOffset: -3 }

export type FilterKind = Extract<FilterGroup, 'disc' | 'wengine'>

const sameFilter = (a: unknown, b: unknown) =>
  Array.isArray(a) && Array.isArray(b)
    ? a.length === b.length && a.every((value) => b.includes(value))
    : a === b

/** Puts one group of filters back to what a new agent starts with. */
export function useRestoreDefaults(kind: FilterKind) {
  const { database } = useDatabaseContext()
  const { optConfigId, optConfig } = useContext(OptConfigContext)
  const { key } = useCharacterContext()!
  const defaults = defaultOptConfig(key)
  // Optimize W-Engine is a switch outside the dialog, so Reset leaves it alone.
  const fields = filterFields(kind).filter((field) => field !== 'optWengine')
  const isDefault = (field: FilterField) =>
    sameFilter(optConfig[field], defaults[field])
  return {
    isDefault,
    changed: !fields.every(isDefault),
    restore: () =>
      database.optConfigs.set(
        optConfigId,
        objKeyMap(fields, (field) => defaults[field]) as Partial<OptConfig>
      ),
  }
}

/** Whether a conditional is on for this agent, on the sheets a dialog shows. */
export function isActiveFor(agent: CharacterKey, kind: FilterKind) {
  const isSheet: (sheet: string) => boolean =
    kind === 'disc' ? isDiscSheet : isWengineKey
  return ({ sheet, src, condValue }: TeamConditional) =>
    !!condValue && src === agent && isSheet(sheet)
}

function ActiveConditionals({ kind }: { kind: FilterKind }) {
  const { t } = useTranslation('page_optimize')
  const key = useCharacterContext()!.key
  const conditionals = useTargetSetting(useSetupOwner()!, 'conditionals')
  const count = conditionals.filter(isActiveFor(key, kind)).length
  return !!count && <> · {t('conditionalsOn', { count })}</>
}

/** Says whose setup the conditionals of a dialog belong to, if not the own one. */
export function ChangesSetupOf() {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const agent = useTargetAgent()
  return (
    agent && (
      <Typography>
        {t('targetAgent.conditionals', { agent: t(`charNames_gen:${agent}`) })}
      </Typography>
    )
  )
}

function RestoreDefaults({
  kind,
  onRestored,
}: {
  kind: FilterKind
  onRestored: () => void
}) {
  const { t } = useTranslation('page_optimize')
  const { changed, restore } = useRestoreDefaults(kind)
  if (!changed) return null
  return (
    <Button
      color="error"
      size="small"
      startIcon={<RestartAltIcon />}
      sx={{ minHeight: 44 }}
      onClick={() => {
        // This button goes away once there is nothing to restore
        restore()
        onRestored()
      }}
    >
      {t('restoreDefaults')}
    </Button>
  )
}

export function EquipmentFilterDialog({
  opener,
  title,
  filters,
  conditionals,
  Icon = filters ? FilterAltIcon : ToggleOnIcon,
  children,
}: {
  opener: RefObject<HTMLButtonElement | null>
  title: string
  /** The filters it holds, which it can put back to their defaults. */
  filters?: FilterKind
  /** The conditionals it holds. Its button counts those that are on. */
  conditionals?: FilterKind
  Icon?: typeof FilterAltIcon
  children: ReactNode
}) {
  const [show, onOpen, onClose] = useBoolState()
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
        {conditionals && <ActiveConditionals kind={conditionals} />}
      </Button>
      <EquipmentDialog
        open={show}
        onClose={onClose}
        title={title}
        Icon={Icon}
        filters={filters}
      >
        {children}
      </EquipmentDialog>
    </>
  )
}

export function EquipmentDialog({
  open,
  onClose,
  title,
  Icon,
  filters,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  Icon: typeof FilterAltIcon
  /** The filters it holds, which it can put back to their defaults. */
  filters?: FilterKind
  children: ReactNode
}) {
  const { t } = useTranslation('ui')
  const close = useRef<HTMLButtonElement>(null)
  return (
    <ModalWrapper
      open={open}
      onClose={onClose}
      containerProps={{
        role: 'dialog',
        'aria-modal': true,
        'aria-label': title,
      }}
    >
      <CardThemed
        sx={{
          // Without a scroll box of its own, so that the header can stick
          overflow: 'clip',
          '& button:focus-visible, & input[type="number"]:focus-visible':
            focusRing,
        }}
      >
        <CardHeader
          sx={{
            position: 'sticky',
            top: 0,
            zIndex: 2,
            bgcolor: 'contentNormal.main',
            borderBottom: 1,
            borderColor: 'divider',
          }}
          title={
            <>
              <Icon sx={{ verticalAlign: 'middle', mr: 1 }} />
              {title}
            </>
          }
          slotProps={{ title: { component: 'h2' } }}
          action={
            <>
              {filters && (
                <RestoreDefaults
                  kind={filters}
                  onRestored={() => close.current?.focus()}
                />
              )}
              <IconButton
                ref={close}
                autoFocus
                onClick={onClose}
                aria-label={t('close')}
                sx={{ width: 44, height: 44 }}
              >
                <CloseIcon />
              </IconButton>
            </>
          }
        />
        <CardContent>
          <Suspense fallback={<Skeleton width="100%" height={500} />}>
            <Stack spacing={1}>{children}</Stack>
          </Suspense>
        </CardContent>
      </CardThemed>
    </ModalWrapper>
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
      variant={selected ? 'contained' : 'outlined'}
      color={selected ? 'success' : 'inherit'}
      sx={{ borderColor: 'secondary.main', '&:focus-visible': focusRing }}
      {...props}
    />
  )
}
