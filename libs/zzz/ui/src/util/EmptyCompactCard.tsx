import AddIcon from '@mui/icons-material/Add'
import { CardActionArea, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { ZCard } from '../Components'

export const COMPACT_CARD_HEIGHT_PX = 165

export function EmptyCompactCard({
  placeholder,
  onClick,
}: {
  placeholder: string
  onClick?: () => void
}) {
  const { t } = useTranslation('ui')
  const content = (
    <Stack
      component="span"
      spacing={0.75}
      sx={{
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        minHeight: 96,
        p: 1.5,
        textAlign: 'center',
        overflowWrap: 'anywhere',
      }}
    >
      <Typography
        component="span"
        color={onClick ? 'text.primary' : 'text.secondary'}
      >
        {placeholder}
      </Typography>
      {onClick && (
        <Typography
          component="span"
          variant="button"
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 0.5,
            fontWeight: 700,
          }}
        >
          <AddIcon fontSize="small" />
          {t('equip')}
        </Typography>
      )}
    </Stack>
  )
  return (
    <ZCard bgt="dark" sx={{ height: '100%' }}>
      {onClick ? (
        <CardActionArea
          onClick={onClick}
          aria-haspopup="dialog"
          sx={{
            height: '100%',
            border: '1px dashed',
            borderColor: 'text.secondary',
            '&:focus-visible': { outline: '2px solid', outlineOffset: -3 },
          }}
        >
          {content}
        </CardActionArea>
      ) : (
        content
      )}
    </ZCard>
  )
}
