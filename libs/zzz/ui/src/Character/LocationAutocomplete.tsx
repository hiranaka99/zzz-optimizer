import type { GeneralAutocompleteOption } from '@genshin-optimizer/common/ui'
import { GeneralAutocomplete } from '@genshin-optimizer/common/ui'
import { characterAsset } from '@genshin-optimizer/zzz/assets/characters'
import type { CharacterKey, DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import { useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import BusinessCenterIcon from '@mui/icons-material/BusinessCenter'
import type { AutocompleteProps, TextFieldProps } from '@mui/material'
import { Box, styled, Typography } from '@mui/material'
import {
  type ComponentPropsWithoutRef,
  createContext,
  useContext,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { wengineLevelLabel } from '../Wengine/wengineLevelLabel'
import { CharIconCircle } from './CharIconCircleElement'

type LocationOption = GeneralAutocompleteOption<CharacterKey | ''>
const LocationOptions = createContext<{
  options: LocationOption[]
  labels: ReadonlyMap<CharacterKey | '', string>
} | null>(null)

function useLocationOptions() {
  const { t } = useTranslation(['common', 'charNames_gen'])
  return useMemo<LocationOption[]>(
    () => [
      { key: '', label: t('inventory') },
      ...allCharacterKeys.map((key) => ({
        key,
        label: t(`charNames_gen:${key}`),
      })),
    ],
    [t]
  )
}

const LocationRoot = styled('div')(({ theme }) => ({
  display: 'contents',
  '& .idle-location': {
    display: 'flex',
    alignItems: 'center',
    height: 40,
    padding: '0 6px 0 10px',
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.shape.borderRadius,
    cursor: 'text',
    '&:hover': { borderColor: theme.palette.text.primary },
    '& input': {
      background: 'none',
      color: 'inherit',
      border: 0,
      minWidth: 0,
      flex: 1,
      font: 'inherit',
      paddingLeft: 6,
      textOverflow: 'ellipsis',
    },
    '& > img, & > svg': { width: '1.5em', height: '1.5em', flexShrink: 0 },
  },
}))

export function LocationOptionsProvider(
  props: ComponentPropsWithoutRef<'div'>
) {
  const options = useLocationOptions()
  const value = useMemo(
    () => ({
      options,
      labels: new Map(options.map(({ key, label }) => [key, label])),
    }),
    [options]
  )
  return (
    <LocationOptions value={value}>
      <LocationRoot {...props} />
    </LocationOptions>
  )
}

function toImg(key: CharacterKey | '') {
  return key === '' ? (
    <BusinessCenterIcon />
  ) : (
    <Box>
      <CharIconCircle characterKey={key} />
    </Box>
  )
}

type LocationProps = {
  locKey: CharacterKey | ''
  setLocKey: (v: CharacterKey | '') => void
  discSlotKey?: DiscSlotKey
  discId?: string
  wengineId?: string
} & Omit<
  AutocompleteProps<
    GeneralAutocompleteOption<CharacterKey | ''>,
    false,
    boolean,
    false
  >,
  'options' | 'valueKey' | 'onChange' | 'toImg' | 'renderInput'
>

export function LocationAutocomplete(props: LocationProps) {
  const options = useContext(LocationOptions)
  return options ? (
    <InventoryLocation {...props} {...options} />
  ) : (
    <StandaloneLocation {...props} />
  )
}

function StandaloneLocation(props: LocationProps) {
  const options = useLocationOptions()
  return <LocationInput {...props} options={options} />
}

type InputProps = LocationProps & { options: LocationOption[] }

function LocationInput({
  locKey,
  setLocKey,
  options,
  discSlotKey,
  discId,
  wengineId,
  ...props
}: InputProps & { textFieldProps?: TextFieldProps }) {
  const { database } = useDatabaseContext()
  const { t } = useTranslation(
    discSlotKey
      ? ['disc', 'discNames_gen']
      : wengineId !== undefined
        ? ['page_wengine', 'wengineNames_gen', 'charNames_gen', 'common']
        : ['common']
  )
  return (
    <GeneralAutocomplete
      size="small"
      options={options}
      toImg={toImg}
      valueKey={locKey}
      onChange={(k) => setLocKey(k ?? '')}
      slotProps={
        discSlotKey || wengineId !== undefined
          ? {
              popper: { sx: { minWidth: 'min(300px, calc(100vw - 24px))' } },
            }
          : undefined
      }
      wrapOptionContent={(key, content) => {
        if (!key) return content
        const owner = database.chars.get(key)
        let preview: string
        if (wengineId !== undefined) {
          const occupant = database.wengines.get(owner?.equippedWengine)
          if (!occupant || occupant.id === wengineId) return content
          const from = database.wengines.get(wengineId)?.location
          preview = t('page_wengine:move.occupied', {
            name: t(`wengineNames_gen:${occupant.key}`),
            level: wengineLevelLabel(occupant),
            phase: occupant.phase,
            owner: from ? t(`charNames_gen:${from}`) : t('common:inventory'),
          })
        } else if (discSlotKey) {
          const occupant = database.discs.get(owner?.equippedDiscs[discSlotKey])
          if (!occupant || occupant.id === discId) return content
          preview = t('disc:move.occupied', {
            set: t(`discNames_gen:${occupant.setKey}`),
            level: occupant.level,
          })
        } else return content
        return (
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center' }}>{content}</Box>
            <Typography variant="body2" color="text.secondary">
              {preview}
            </Typography>
          </Box>
        )
      }}
      {...props}
    />
  )
}

// Material Icons paths, shared across every idle row.
const inventoryIcon = (
  <svg
    aria-hidden="true"
    focusable="false"
    fill="currentColor"
    viewBox="0 0 24 24"
  >
    <path d="M10 16v-1H3.01L3 19c0 1.11.89 2 2 2h14c1.11 0 2-.89 2-2v-4h-7v1zm10-9h-4.01V5l-2-2h-4l-2 2v2H4c-1.1 0-2 .9-2 2v3c0 1.11.89 2 2 2h6v-2h4v2h6c1.1 0 2-.9 2-2V9c0-1.1-.9-2-2-2m-6 0h-4V5h4z" />
  </svg>
)
const arrowIcon = (
  <svg
    aria-hidden="true"
    focusable="false"
    fill="currentColor"
    viewBox="0 0 24 24"
  >
    <path d="m7 10 5 5 5-5z" />
  </svg>
)

function InventoryLocation({
  labels,
  ...props
}: InputProps & {
  labels: ReadonlyMap<CharacterKey | '', string>
}) {
  const [active, setActive] = useState<'keyboard' | 'pointer' | null>(null)
  if (active && props.disabled) setActive(null)
  if (active && !props.disabled) {
    return (
      <LocationInput
        {...props}
        openOnFocus={active === 'pointer'}
        textFieldProps={{ autoFocus: true }}
        onFocus={(event) => {
          if (event.target instanceof HTMLInputElement) event.target.select()
        }}
        onBlur={() => setActive(null)}
      />
    )
  }
  const { locKey } = props
  return (
    <label
      className="idle-location"
      onMouseDown={(event) => {
        if (event.button !== 0 || props.disabled) return
        event.preventDefault()
        setActive('pointer')
      }}
    >
      {locKey ? (
        <img
          alt=""
          src={characterAsset(locKey, 'circle')}
          loading="lazy"
          decoding="async"
        />
      ) : (
        inventoryIcon
      )}
      <input
        role="combobox"
        disabled={props.disabled}
        aria-label={props['aria-label']}
        aria-expanded={false}
        aria-autocomplete="list"
        readOnly
        value={labels.get(locKey) ?? ''}
        onFocus={() => setActive('keyboard')}
      />
      {arrowIcon}
    </label>
  )
}
