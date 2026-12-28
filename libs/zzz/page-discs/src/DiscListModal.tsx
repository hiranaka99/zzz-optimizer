import { CardThemed, ModalWrapper } from '@genshin-optimizer/common/ui'
import CloseIcon from '@mui/icons-material/Close'
import {
  CardContent,
  CardHeader,
  Divider,
  IconButton,
  Typography,
} from '@mui/material'
import { type ReactNode, useId } from 'react'
import { useTranslation } from 'react-i18next'

export function DiscListModal({
  title,
  icon,
  onClose,
  children,
}: {
  title: string
  icon: ReactNode
  onClose: () => void
  children: ReactNode
}) {
  const { t } = useTranslation('ui')
  const titleId = useId()
  return (
    <ModalWrapper
      open
      onClose={onClose}
      containerProps={{ 'aria-labelledby': titleId }}
    >
      <CardThemed>
        <CardHeader
          disableTypography
          title={
            <Typography
              id={titleId}
              component="h2"
              variant="h6"
              sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
            >
              {icon}
              {title}
            </Typography>
          }
          action={
            <IconButton
              aria-label={t('close')}
              onClick={onClose}
              sx={{ p: 1.25 }}
            >
              <CloseIcon />
            </IconButton>
          }
        />
        <Divider />
        <CardContent sx={{ px: { xs: 1, sm: 2 } }}>{children}</CardContent>
      </CardThemed>
    </ModalWrapper>
  )
}
