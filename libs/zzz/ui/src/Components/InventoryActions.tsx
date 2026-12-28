import type { DiscSlotKey, LocationKey } from '@genshin-optimizer/zzz/consts'
import type { ReactNode } from 'react'
import { LocationAutocomplete } from '../Character/LocationAutocomplete'
import { editIcon, lockIcon, unlockIcon } from './inventoryIcons'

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
  onEdit?: () => void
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
