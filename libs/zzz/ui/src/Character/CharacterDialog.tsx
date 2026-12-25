import { CardThemed, ModalWrapper } from '@genshin-optimizer/common/ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import CloseIcon from '@mui/icons-material/Close'
import { Box, Divider, IconButton, Typography } from '@mui/material'
import { type ReactNode, Suspense, useContext, useEffect, useId } from 'react'
import { useTranslation } from 'react-i18next'
import { GearMoveContext, GearMoveProvider } from '../GearMove'

export function CharacterEditorDialog({
  characterKey,
  onClose,
  children,
}: {
  characterKey: CharacterKey
  onClose: () => void
  children: ReactNode
}) {
  const { t } = useTranslation(['ui', 'charNames_gen'])
  const title = t('editCharacter', { name: t(`charNames_gen:${characterKey}`) })
  // The page below can still show a message, which nobody can reach now.
  const dismissBelow = useContext(GearMoveContext)?.dismiss
  useEffect(() => dismissBelow?.(), [dismissBelow])
  return (
    <CharacterDialog title={title} onClose={onClose}>
      <GearMoveProvider agent={characterKey}>
        <Suspense
          fallback={
            // Marked so that the app may still reload if the editor is missing.
            <Typography role="status" data-loading-dialog sx={{ p: 2 }}>
              {t('loadingCharacterEditor')}
            </Typography>
          }
        >
          {children}
        </Suspense>
      </GearMoveProvider>
    </CharacterDialog>
  )
}

export function CharacterDialog({
  title,
  onClose,
  children,
}: {
  title?: string
  onClose: () => void
  children: ReactNode
}) {
  const { t } = useTranslation('ui')
  const titleId = useId()
  return (
    <ModalWrapper
      open
      onClose={onClose}
      containerProps={{
        role: 'dialog',
        'aria-modal': true,
        'aria-labelledby': titleId,
        sx: { minHeight: 0, height: '100dvh', p: { xs: 1 } },
      }}
    >
      <CardThemed
        sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            pl: 2,
            pr: 0.5,
            py: 0.5,
            gap: 1,
          }}
        >
          <Typography
            component="h2"
            variant="h6"
            id={titleId}
            sx={{ overflowWrap: 'anywhere' }}
          >
            {title ?? t('selectCharacter')}
          </Typography>
          <IconButton
            aria-label={t('close')}
            onClick={onClose}
            sx={{ ml: 'auto', width: 44, height: 44 }}
          >
            <CloseIcon />
          </IconButton>
        </Box>
        <Divider />
        <Box
          sx={{
            overflow: 'auto',
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
          }}
        >
          {children}
        </Box>
      </CardThemed>
    </ModalWrapper>
  )
}
