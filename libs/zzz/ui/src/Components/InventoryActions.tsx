import type { DiscSlotKey, LocationKey } from '@genshin-optimizer/zzz/consts'
import type { ReactNode } from 'react'
import { LocationAutocomplete } from '../Character/LocationAutocomplete'

// Material Icons paths, shared across every idle row.
const lockIcon = (
  <svg
    aria-hidden="true"
    focusable="false"
    fill="currentColor"
    viewBox="0 0 24 24"
  >
    <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2m-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2m3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1s3.1 1.39 3.1 3.1z" />
  </svg>
)
const unlockIcon = (
  <svg
    aria-hidden="true"
    focusable="false"
    fill="currentColor"
    viewBox="0 0 24 24"
  >
    <path d="M12 17c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2m6-9h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6h1.9c0-1.71 1.39-3.1 3.1-3.1s3.1 1.39 3.1 3.1v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2m0 12H6V10h12z" />
  </svg>
)
const editIcon = (
  <svg
    aria-hidden="true"
    focusable="false"
    fill="currentColor"
    viewBox="0 0 24 24"
  >
    <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34a.996.996 0 0 0-1.41 0l-1.83 1.83 3.75 3.75z" />
  </svg>
)

export function InventoryActions({
  location,
  locationLabel,
  setLocation,
  lock,
  inventoryLocked,
  onLockToggle,
  onEdit,
  labels,
  children,
  ...equipment
}: {
  wengineId?: string
  discId?: string
  discSlotKey?: DiscSlotKey
  location: LocationKey
  locationLabel: string
  setLocation: (key: LocationKey) => void
  lock: boolean
  inventoryLocked: boolean
  onLockToggle: () => void
  onEdit?: (() => void) | undefined
  labels: { locked: string; unlocked: string; edit: string }
  /** Comes before the other controls */
  children?: ReactNode
}) {
  const title = lock ? labels.locked : labels.unlocked
  return (
    <div className="inventory-actions">
      {children}
      <div>
        <LocationAutocomplete
          {...equipment}
          disabled={inventoryLocked}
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
        {lock ? lockIcon : unlockIcon}
      </button>
      {onEdit && (
        <button
          className="edit"
          disabled={inventoryLocked}
          type="button"
          onClick={onEdit}
          title={labels.edit}
          aria-label={labels.edit}
        >
          {editIcon}
        </button>
      )}
    </div>
  )
}
