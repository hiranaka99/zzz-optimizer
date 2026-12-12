import type { GeneralAutocompleteOption } from '@genshin-optimizer/common/ui'
import { GeneralAutocomplete } from '@genshin-optimizer/common/ui'
import type { CharacterKey, DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import { useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown'
import BusinessCenterIcon from '@mui/icons-material/BusinessCenter'
import type { AutocompleteProps, TextFieldProps } from '@mui/material'
import { Box, styled, Typography } from '@mui/material'
import {
  createContext,
  type ReactNode,
  useContext,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { CharIconCircle } from './CharIconCircleElement'

type LocationOption = GeneralAutocompleteOption<CharacterKey | ''>
const LocationOptions = createContext<LocationOption[] | null>(null)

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

export function LocationOptionsProvider({ children }: { children: ReactNode }) {
  const options = useLocationOptions()
  return <LocationOptions value={options}>{children}</LocationOptions>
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
    <InventoryLocation {...props} options={options} />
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
  ...props
}: InputProps & { textFieldProps?: TextFieldProps }) {
  const { database } = useDatabaseContext()
  const { t } = useTranslation(
    discSlotKey ? ['disc', 'discNames_gen'] : ['common']
  )
  return (
    <GeneralAutocomplete
      size="small"
      options={options}
      toImg={toImg}
      valueKey={locKey}
      onChange={(k) => setLocKey(k ?? '')}
      slotProps={
        discSlotKey
          ? {
              popper: { sx: { minWidth: 'min(300px, calc(100vw - 24px))' } },
            }
          : undefined
      }
      wrapOptionContent={(key, content) => {
        if (!discSlotKey || !key) return content
        const occupant = database.discs.get(
          database.chars.get(key)?.equippedDiscs[discSlotKey]
        )
        if (!occupant || occupant.id === discId) return content
        return (
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center' }}>{content}</Box>
            <Typography variant="body2" color="text.secondary">
              {t('move.occupied', {
                set: t(`discNames_gen:${occupant.setKey}`),
                level: occupant.level,
              })}
            </Typography>
          </Box>
        )
      }}
      {...props}
    />
  )
}

const IdleLocation = styled('div')(({ theme }) => ({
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
}))

function InventoryLocation(props: InputProps) {
  const [active, setActive] = useState<'keyboard' | 'pointer' | null>(null)
  if (active) {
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
  const { locKey, options } = props
  return (
    <IdleLocation
      onMouseDown={(event) => {
        if (event.button !== 0) return
        event.preventDefault()
        setActive('pointer')
      }}
    >
      {toImg(locKey)}
      <input
        role="combobox"
        aria-label={props['aria-label']}
        aria-expanded={false}
        aria-autocomplete="list"
        readOnly
        value={options.find((option) => option.key === locKey)?.label ?? ''}
        onFocus={() => setActive('keyboard')}
      />
      <ArrowDropDownIcon />
    </IdleLocation>
  )
}
