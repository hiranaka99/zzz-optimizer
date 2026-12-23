import { anyDiscRules } from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  useCharacterContext,
  useDatabaseContext,
} from '@genshin-optimizer/zzz/db-ui'
import { getRecommendedDiscs } from '@genshin-optimizer/zzz/stats/recommended-discs'
import StarIcon from '@mui/icons-material/Star'
import { Button, Typography } from '@mui/material'
import { type RefObject, useContext } from 'react'
import { useTranslation } from 'react-i18next'

export const useRecommendedDiscs = () =>
  getRecommendedDiscs(useCharacterContext()!.key)

export function RecommendedIcon() {
  return (
    <StarIcon
      color="warning"
      sx={{ fontSize: '1rem', verticalAlign: 'text-bottom' }}
    />
  )
}

/** Explains the marks on sets and main stats. */
export function RecommendedNote() {
  const { t } = useTranslation('page_optimize')
  if (!useRecommendedDiscs().sets.length) return null
  return (
    <Typography variant="body2">
      <RecommendedIcon /> {t('recommendedNote')}
    </Typography>
  )
}

export function AllowAnyDiscs({
  discFilters,
}: {
  discFilters: RefObject<Pick<HTMLButtonElement, 'focus'> | null>
}) {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const { optConfigId } = useContext(OptConfigContext)
  return (
    <Button
      variant="outlined"
      color="inherit"
      onClick={() => {
        // This button goes away once there is nothing to widen.
        discFilters.current?.focus()
        database.optConfigs.set(optConfigId, anyDiscRules())
      }}
    >
      {t('allowAnyDiscs')}
    </Button>
  )
}
