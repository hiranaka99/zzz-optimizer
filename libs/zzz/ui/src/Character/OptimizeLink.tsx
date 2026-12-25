import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { optimizeAddress } from '@genshin-optimizer/zzz/util'
import CalculateIcon from '@mui/icons-material/Calculate'
import { Button, type SxProps, type Theme } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

/** Opens an Agent's Optimize page. It changes nothing, so it is never locked. */
export function OptimizeLink({
  characterKey,
  sx,
}: {
  characterKey: CharacterKey
  sx?: SxProps<Theme>
}) {
  const { t } = useTranslation(['page_characters', 'charNames_gen'])
  return (
    <Button
      component={Link}
      nativeButton={false}
      to={optimizeAddress(characterKey)}
      aria-label={t('optimizeLink.name', {
        name: t(`charNames_gen:${characterKey}`),
      })}
      color="inherit"
      variant="outlined"
      startIcon={<CalculateIcon />}
      sx={sx}
    >
      {t('optimizeLink.text')}
    </Button>
  )
}
