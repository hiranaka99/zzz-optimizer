import { useDataManagerValues } from '@genshin-optimizer/common/database-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { type BuildEquipPlan, buildSwaps } from '@genshin-optimizer/zzz/db'
import { useDatabaseContext, useLiveImport } from '@genshin-optimizer/zzz/db-ui'
import CheckIcon from '@mui/icons-material/Check'
import { Alert, Box, Button, Typography } from '@mui/material'
import { useEffect } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { focusSelectedTab } from '../optimizeSections'
import { EquipReview, type PreviousSearch, SwapRows } from './EquipReview'
import { TargetChanges } from './TargetChanges'

export type SwapListProps = {
  /** From when the player opened the list. */
  plan: BuildEquipPlan
  /** The build within a sentence, such as "build 1" or its saved name. */
  name: string
  previous?: PreviousSearch | undefined
  /** Whose target the page used then, if not the Agent's own. */
  targetAgent?: CharacterKey | undefined
}

/**
 * The swaps of a build for the player to make in the game, ticked off from the
 * gear that Live Import reports. It writes nothing.
 */
export function SwapList({
  plan,
  name,
  previous,
  targetAgent,
  gameIds,
  onClose,
}: SwapListProps & {
  /** Of the plan's pieces, from when the player opened the list. */
  gameIds: (string | undefined)[]
  onClose: () => void
}) {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const { database } = useDatabaseContext()
  const { status } = useLiveImport()
  useDataManagerValues(database.discs)
  useDataManagerValues(database.wengines)
  const { swaps, empty } = buildSwaps(database, plan, gameIds)
  const count = (state: (typeof swaps)[number]['state']) =>
    swaps.filter((swap) => swap.state === state).length
  const done = count('done')
  const gone = count('gone')
  const finished = done === swaps.length
  const agent = t(`charNames_gen:${plan.agent}`)
  // A sync can take away the button that opened the list. If it is still there,
  // the dialog focuses it after this.
  useEffect(() => focusSelectedTab, [])
  return (
    <EquipReview
      title={t('swapsTitle', { name, agent })}
      onClose={onClose}
      actions={
        <>
          <Typography
            role="status"
            sx={{
              display: 'flex',
              flexGrow: 1,
              gap: 1,
              pl: { xs: 1, sm: 2 },
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {finished ? (
              <>
                <CheckIcon color="success" />
                {t('equipSuccess', { name, agent })}
              </>
            ) : (
              <span>
                <Trans
                  t={t}
                  i18nKey="swapsProgress"
                  count={swaps.length}
                  values={{ done }}
                />
                {!!gone && (
                  <>
                    {' '}
                    <Trans t={t} i18nKey="swapsGone" count={gone} />
                  </>
                )}
              </span>
            )}
          </Typography>
          <Button autoFocus variant="text" onClick={onClose}>
            {t('closeSwaps')}
          </Button>
        </>
      }
    >
      {/* Always there, so that a new message is announced. Empty, it takes no gap. */}
      <Box role="status" sx={{ '&:empty': { mb: -2 } }}>
        {status !== 'live' && (
          <Alert severity="warning" role="presentation">
            {t(status === 'standby' ? 'swapsOtherTab' : 'swapsPaused')}
          </Alert>
        )}
      </Box>
      {previous && (
        <Typography sx={{ overflowWrap: 'anywhere' }}>
          {t('swapsPrevious', { search: previous })}
        </Typography>
      )}
      {!finished && <Typography>{t('swapsHelp')}</Typography>}
      <TargetChanges plan={plan} targetAgent={targetAgent} />
      <SwapRows
        agent={plan.agent}
        kept={plan.kept}
        empty={empty}
        slots={swaps}
        finished={finished}
      />
    </EquipReview>
  )
}
