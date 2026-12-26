import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Box, FormControlLabel, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { MindscapesSwitch, ZCard } from '../Components'
import { MindscapeTooltip } from '../GameTooltip'

export function CharacterCompactMindscapeSelector({
  characterKey,
  mindscape,
  setMindscape,
}: {
  characterKey: CharacterKey
  mindscape: number
  setMindscape: (mindscape: number) => void
}) {
  const { t } = useTranslation('page_characters')

  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 2,
        justifyContent: 'center',
      }}
    >
      {([1, 2, 3, 4, 5, 6] as const).map((i) => (
        <MindscapeTooltip key={i} characterKey={characterKey} mindscape={i}>
          <ZCard sx={{ position: 'relative', borderRadius: '40px' }}>
            <FormControlLabel
              control={
                <MindscapesSwitch
                  checked={mindscape >= i}
                  onChange={() => setMindscape(i === mindscape ? i - 1 : i)}
                />
              }
              label={
                <Box
                  sx={{
                    position: 'absolute',
                    top: 9,
                    left: mindscape >= i ? 75 : 16,
                    transition: 'left 150ms cubic-bezier(0.4, 0, 0.2, 1) 0ms',
                    textAlign: 'center',
                  }}
                >
                  <Typography
                    variant={'subtitle1'}
                    sx={(theme) => ({
                      fontWeight: 900,
                      color:
                        mindscape >= i
                          ? theme.palette.mindscapeActive.main
                          : theme.palette.mindscapeInactive.main,
                    })}
                  >
                    {t('mindscape', { level: i })}
                  </Typography>
                  <Typography
                    variant={'subtitle2'}
                    sx={(theme) => ({
                      lineHeight: 0.2,
                      fontWeight: 900,
                      color:
                        mindscape >= i
                          ? theme.palette.mindscapeActive.main
                          : theme.palette.mindscapeInactive.main,
                    })}
                  >
                    {t('mindscapeTitle')}
                  </Typography>
                </Box>
              }
              sx={{
                margin: 0,
              }}
            />
          </ZCard>
        </MindscapeTooltip>
      ))}
    </Box>
  )
}
