import { useBoolState } from '@genshin-optimizer/common/react-util'
import { CardThemed, ModalWrapper } from '@genshin-optimizer/common/ui'
import InfoIcon from '@mui/icons-material/Info'
import {
  Alert,
  Box,
  Button,
  CardContent,
  CardHeader,
  Divider,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material'
import { Suspense } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import card from './card-sc.png'
import full from './full-sc.png'
export function ScanInfoModal() {
  const { t } = useTranslation('disc', { keyPrefix: 'editor.scanInfo' })
  const [show, onOpen, onClose] = useBoolState()
  return (
    <>
      <Button color="info" onClick={onOpen} aria-label={t('title')}>
        <InfoIcon />
      </Button>
      <ModalWrapper
        open={show}
        onClose={onClose}
        containerProps={{ maxWidth: 'sm', 'aria-label': t('title') }}
      >
        <CardThemed>
          <CardHeader title={t('title')} />
          <Divider />
          <CardContent>
            <Suspense
              fallback={
                <Skeleton variant="rectangular" width="100%" height={1000} />
              }
            >
              <Stack spacing={1}>
                <Alert severity="info">{t('language')}</Alert>
                <Typography>
                  <Trans t={t} i18nKey="full" />
                </Typography>
                <Box>
                  <Box
                    component="img"
                    loading="lazy"
                    decoding="async"
                    src={full}
                    alt={t('fullAlt')}
                    sx={{
                      aspectRatio: '1924 / 1081',
                      height: '300px',
                    }}
                  />
                </Box>
                <Typography>
                  <Trans t={t} i18nKey="crop" />
                </Typography>
                <Box>
                  <Box
                    component="img"
                    loading="lazy"
                    decoding="async"
                    src={card}
                    alt={t('cropAlt')}
                    sx={{
                      aspectRatio: '481 / 863',
                      height: '400px',
                    }}
                  />
                </Box>
              </Stack>
            </Suspense>
          </CardContent>
        </CardThemed>
      </ModalWrapper>
    </>
  )
}
