import type { GeneralAutocompleteOption } from '@genshin-optimizer/common/ui'
import { GeneralAutocomplete } from '@genshin-optimizer/common/ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import BusinessCenterIcon from '@mui/icons-material/BusinessCenter'
import type { AutocompleteProps } from '@mui/material'
import { Box, Skeleton } from '@mui/material'
import {
  createContext,
  type ReactNode,
  Suspense,
  useContext,
  useMemo,
} from 'react'
import { useTranslation } from 'react-i18next'
import { CharIconCircle } from './CharIconCircleElement'

type LocationOption = GeneralAutocompleteOption<CharacterKey | ''>
const LocationOptions = createContext<LocationOption[] | null>(null)

function useLocationOptions() {
  const shared = useContext(LocationOptions)
  const { t } = useTranslation(['common', 'charNames_gen'])
  return useMemo<LocationOption[]>(
    () =>
      shared ?? [
        { key: '', label: t('inventory') },
        ...allCharacterKeys.map((key) => ({
          key,
          label: t(`charNames_gen:${key}`),
        })),
      ],
    [shared, t]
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

export function LocationAutocomplete({
  locKey,
  setLocKey,
  ...props
}: {
  locKey: CharacterKey | ''
  setLocKey: (v: CharacterKey | '') => void
} & Omit<
  AutocompleteProps<
    GeneralAutocompleteOption<CharacterKey | ''>,
    false,
    boolean,
    false
  >,
  'options' | 'valueKey' | 'onChange' | 'toImg' | 'renderInput'
>) {
  const options = useLocationOptions()

  return (
    <Suspense fallback={<Skeleton variant="text" width={100} />}>
      <GeneralAutocomplete
        size="small"
        options={options}
        toImg={toImg}
        valueKey={locKey}
        onChange={(k) => setLocKey(k ?? '')}
        {...props}
      />
    </Suspense>
  )
}
