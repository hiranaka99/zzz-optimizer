import type { DiscSlotKey, LocationKey } from '@genshin-optimizer/zzz/consts'
import { useInventoryLocked } from '@genshin-optimizer/zzz/db-ui'
import EditIcon from '@mui/icons-material/Edit'
import LockIcon from '@mui/icons-material/Lock'
import LockOpenIcon from '@mui/icons-material/LockOpen'
import { styled } from '@mui/material'
import { LocationAutocomplete } from '../Character/LocationAutocomplete'

const Actions = styled('div')(({ theme }) => ({
  marginTop: 'auto',
  display: 'flex',
  alignItems: 'center',
  gridColumn: '1 / -1',
  gap: 4,
  '& > div': { flexGrow: 1, minWidth: 0 },
  '@media (any-pointer: coarse)': {
    gap: 8,
    '& > button': { width: 44, height: 44 },
    '& > div > div, & .MuiInputBase-root': { minHeight: 44 },
  },
  '& > button': {
    background: 'none',
    border: 0,
    padding: 5,
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    cursor: 'pointer',
    color: theme.palette.action.active,
    '&[aria-pressed=true]': { color: theme.palette.warning.main },
    '&:hover': { backgroundColor: theme.palette.action.hover },
    '&.edit': {
      backgroundColor: theme.palette.info.main,
      color: theme.palette.info.contrastText,
      '&:hover': { backgroundColor: theme.palette.info.dark },
    },
    '&:focus-visible': { outline: '2px solid currentColor' },
    '&:disabled': {
      opacity: theme.palette.action.disabledOpacity,
      cursor: 'default',
    },
  },
}))

export function InventoryActions({
  location,
  locationLabel,
  setLocation,
  lock,
  onLockToggle,
  onEdit,
  labels,
  ...equipment
}: {
  wengineId?: string
  discId?: string
  discSlotKey?: DiscSlotKey
  location: LocationKey
  locationLabel: string
  setLocation: (key: LocationKey) => void
  lock: boolean
  onLockToggle: () => void
  onEdit?: (() => void) | undefined
  labels: { locked: string; unlocked: string; edit: string }
}) {
  const title = lock ? labels.locked : labels.unlocked
  const locked = useInventoryLocked()
  return (
    <Actions>
      <div>
        <LocationAutocomplete
          {...equipment}
          disabled={locked}
          aria-label={locationLabel}
          locKey={location}
          setLocKey={setLocation}
        />
      </div>
      <button
        type="button"
        onClick={onLockToggle}
        title={title}
        aria-label={equipment.discSlotKey ? title : labels.unlocked}
        aria-pressed={lock}
      >
        {lock ? (
          <LockIcon fontSize="small" />
        ) : (
          <LockOpenIcon fontSize="small" />
        )}
      </button>
      {onEdit && (
        <button
          className="edit"
          disabled={locked}
          type="button"
          onClick={onEdit}
          title={labels.edit}
          aria-label={labels.edit}
        >
          <EditIcon fontSize="small" />
        </button>
      )}
    </Actions>
  )
}
