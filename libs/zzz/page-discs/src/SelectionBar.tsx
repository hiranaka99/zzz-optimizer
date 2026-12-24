import { useBoolState } from '@genshin-optimizer/common/react-util'
import { useInventoryDiscs } from '@genshin-optimizer/zzz/db-ui'
import UpgradeIcon from '@mui/icons-material/Upgrade'
import { Box, Button, LinearProgress, Typography } from '@mui/material'
import { lazy, Suspense, useMemo } from 'react'
import { useTranslation } from 'react-i18next'

const UpgradesModal = lazy(() =>
  import('./UpgradesModal.js').then(({ UpgradesModal }) => ({
    default: UpgradesModal,
  }))
)

/** What the player can do with the discs that they selected. */
export function SelectionBar({
  selected,
  onClear,
}: {
  selected: ReadonlySet<string>
  onClear: () => void
}) {
  const { t } = useTranslation('disc')
  const [show, onShow, onHide] = useBoolState()
  const discs = useInventoryDiscs()
  // Live Import can remove a selected disc.
  const ids = useMemo(
    () => discs.flatMap(({ id }) => (selected.has(id) ? [id] : [])),
    [discs, selected]
  )
  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 1,
        '& > button': { minHeight: { xs: 44, sm: 36 } },
      }}
    >
      <Typography
        role="status"
        variant="body2"
        sx={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {ids.length
          ? t('selection.count', { count: ids.length })
          : t('selection.hint')}
      </Typography>
      <Button
        size="small"
        disabled={!ids.length}
        onClick={onShow}
        startIcon={<UpgradeIcon />}
      >
        {t('selection.check')}
      </Button>
      <Button
        size="small"
        variant="text"
        color="secondary"
        disabled={!ids.length}
        aria-label={t('selection.clearLabel')}
        onClick={onClear}
      >
        {t('selection.clear')}
      </Button>
      {show && (
        <Suspense
          fallback={
            <LinearProgress
              aria-label={t('selection.loading')}
              sx={{ flexBasis: '100%' }}
            />
          }
        >
          <UpgradesModal discIds={ids} onHide={onHide} />
        </Suspense>
      )}
    </Box>
  )
}
