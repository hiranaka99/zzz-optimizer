import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import { Box, Button, Typography } from '@mui/material'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { FightBuff } from './currentPeriods'
import type { CurrentEnemies } from './useCurrentEnemies'

/** The buffs that the same fights have, those of every fight first. */
function byFights(buffs: FightBuff[]) {
  const groups = new Map([['', [] as FightBuff[]]])
  for (const buff of buffs) {
    const fights = buff.fights.join(', ')
    groups.set(fights, [...(groups.get(fights) ?? []), buff])
  }
  return [...groups].filter(([, shared]) => shared.length)
}

/**
 * What the list of enemies can't show about the current fights: their buffs,
 * and whether they are missing. The texts come from a host, so they are only
 * ever rendered as text.
 */
export function CurrentEnemiesInfo({
  modeBuffs,
  loading,
  missing,
}: Omit<CurrentEnemies, 'sections'>) {
  const { t } = useTranslation('page_optimize')
  const id = useId()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Typography
        aria-live="polite"
        variant="body2"
        sx={{ color: 'text.secondary', '&:empty': { display: 'none' } }}
      >
        {loading
          ? t('enemyPicker.currentLoading')
          : missing.length
            ? t('enemyPicker.currentMissing', { modes: missing.join(', ') })
            : null}
      </Typography>
      {!!modeBuffs.length && (
        <Button
          variant="text"
          color="inherit"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          endIcon={
            <ExpandMoreIcon
              sx={{ transform: open ? 'rotate(180deg)' : undefined }}
            />
          }
          onClick={() => setOpen(!open)}
          sx={{ alignSelf: 'flex-start', minHeight: 44, flexShrink: 0 }}
        >
          {t('enemyPicker.buffs')}
        </Button>
      )}
      {open && !!modeBuffs.length && (
        <Box
          id={id}
          role="region"
          aria-label={t('enemyPicker.buffs')}
          // Lets the keyboard scroll it.
          tabIndex={0}
          sx={{
            maxHeight: '45%',
            flexShrink: 0,
            overflowY: 'auto',
            overflowWrap: 'anywhere',
            px: 1.5,
          }}
        >
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {t('enemyPicker.buffsNote')}
          </Typography>
          {modeBuffs.map(({ mode, title, buffs }) => (
            <Box key={mode} sx={{ mt: 1.5 }}>
              <Typography component="h3" sx={{ fontWeight: 700 }}>
                {title}
              </Typography>
              {byFights(buffs).map(([fights, shared]) => (
                <Box key={fights} sx={{ mt: 1 }}>
                  {fights && (
                    <Typography
                      variant="body2"
                      sx={{ color: 'text.secondary', fontWeight: 700 }}
                    >
                      {fights}
                    </Typography>
                  )}
                  {shared.map(({ title, text }) => (
                    <Box key={`${title}\n${text}`} sx={{ mb: 1 }}>
                      {title && (
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {title}
                        </Typography>
                      )}
                      <Typography
                        variant="body2"
                        sx={{ whiteSpace: 'pre-line' }}
                      >
                        {text}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              ))}
            </Box>
          ))}
        </Box>
      )}
    </>
  )
}
