import { useDataManagerKeys } from '@genshin-optimizer/common/database-ui'
import { GeneralAutocompleteMulti } from '@genshin-optimizer/common/ui'
import type { LocationKey } from '@genshin-optimizer/zzz/consts'
import { useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import { Box } from '@mui/material'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useCharacterNames } from './CharacterTrans'
import { CharIconCircle } from './CharIconCircleElement'

function toImg(key: LocationKey) {
  return key ? (
    <Box>
      <CharIconCircle characterKey={key} />
    </Box>
  ) : undefined
}

export function LocationFilterMultiAutocomplete({
  locations,
  setLocations,
  totals,
  label,
}: {
  locations: LocationKey[]
  setLocations: (v: LocationKey[]) => void
  totals: Record<LocationKey, string>
  label?: string
}) {
  const { t } = useTranslation('disc')
  const { database } = useDatabaseContext()
  const keys = useDataManagerKeys(database.chars)
  const { names, nameOrder } = useCharacterNames()
  const options = useMemo(
    () =>
      keys
        .map((key) => ({ key, label: names[key], alternateNames: [key] }))
        .sort((a, b) => nameOrder[a.key] - nameOrder[b.key]),
    [keys, names, nameOrder]
  )

  return (
    <GeneralAutocompleteMulti
      options={options}
      valueKeys={locations}
      onChange={setLocations}
      toImg={toImg}
      totals={totals}
      label={label ?? t('filterLocation.location')}
      chipProps={{ variant: 'outlined' }}
    />
  )
}
