import type { LocationKey } from '@genshin-optimizer/zzz/consts'
import EditIcon from '@mui/icons-material/Edit'
import LockIcon from '@mui/icons-material/Lock'
import LockOpenIcon from '@mui/icons-material/LockOpen'
import { styled } from '@mui/material'
import { LocationAutocomplete } from '../Character/LocationAutocomplete'

const Actions = styled('div')(({ theme }) => ({
  marginTop: 'auto',
  display: 'flex',
  alignItems: 'center',
  gap: 2,
  '& > div': { flexGrow: 1, minWidth: 0 },
  '& > button': {
    background: 'none',
    border: 0,
    padding: 5,
    borderRadius: '50%',
    display: 'flex',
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
}: {
  location: LocationKey
  locationLabel: string
  setLocation: (key: LocationKey) => void
  lock: boolean
  onLockToggle: () => void
  onEdit?: () => void
  labels: { locked: string; unlocked: string; edit: string }
}) {
  const title = lock ? labels.locked : labels.unlocked
  return (
    <Actions>
      <div>
        <LocationAutocomplete
          aria-label={locationLabel}
          locKey={location}
          setLocKey={setLocation}
        />
      </div>
      <button
        type="button"
        onClick={onLockToggle}
        title={title}
        aria-label={title}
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
