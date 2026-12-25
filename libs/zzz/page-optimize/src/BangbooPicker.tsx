import { CardThemed, ImgIcon, ModalWrapper } from '@genshin-optimizer/common/ui'
import { bangbooAsset } from '@genshin-optimizer/zzz/assets/bangboos'
import { rarityDefIcon } from '@genshin-optimizer/zzz/assets/common'
import { allBangbooKeys, type BangbooKey } from '@genshin-optimizer/zzz/consts'
import { getBangbooStat } from '@genshin-optimizer/zzz/stats/bangboo'
import { BangbooName } from '@genshin-optimizer/zzz/ui/bangboo'
import BlockIcon from '@mui/icons-material/Block'
import CloseIcon from '@mui/icons-material/Close'
import {
  Box,
  Button,
  CardContent,
  Divider,
  IconButton,
  Typography,
} from '@mui/material'
import { type ReactNode, useId } from 'react'
import { useTranslation } from 'react-i18next'

export function BangbooPicker({
  onClose,
  onSelect,
}: {
  onClose: () => void
  onSelect: (key: BangbooKey | null) => void
}) {
  const { t } = useTranslation(['page_optimize', 'ui'])
  const titleId = useId()
  const hintId = useId()
  return (
    <ModalWrapper
      open
      onClose={onClose}
      containerProps={{
        role: 'dialog',
        'aria-modal': true,
        'aria-labelledby': titleId,
        'aria-describedby': hintId,
        maxWidth: 'sm',
        sx: { p: 1 },
      }}
    >
      <CardThemed>
        <Box sx={{ display: 'flex', alignItems: 'center', pl: 2, p: 0.5 }}>
          <Typography component="h2" variant="h6" id={titleId} sx={{ pl: 1.5 }}>
            {t('bangboo.choose')}
          </Typography>
          <IconButton
            aria-label={t('ui:close')}
            onClick={onClose}
            sx={{ ml: 'auto', width: 44, height: 44 }}
          >
            <CloseIcon />
          </IconButton>
        </Box>
        <Divider />
        <CardContent>
          <Typography id={hintId} sx={{ mb: 1 }}>
            {t('bangboo.listed')}
          </Typography>
          <Box
            sx={{
              display: 'grid',
              gap: 1,
              gridTemplateColumns: {
                xs: 'minmax(0, 1fr)',
                sm: 'repeat(2, minmax(0, 1fr))',
              },
            }}
          >
            <Choice
              icon={<BlockIcon sx={{ fontSize: '4em' }} />}
              onClick={() => onSelect(null)}
            >
              {t('bangboo.none')}
            </Choice>
            {allBangbooKeys.map((key) => (
              <Choice
                key={key}
                icon={
                  <ImgIcon
                    src={bangbooAsset(key, 'icon')}
                    size={4}
                    style={{ marginTop: 0, marginBottom: 0 }}
                  />
                }
                onClick={() => onSelect(key)}
              >
                <BangbooName bangbooKey={key} />
                <ImgIcon
                  src={rarityDefIcon(getBangbooStat(key).rarity)}
                  size={1.5}
                />
              </Choice>
            ))}
          </Box>
        </CardContent>
      </CardThemed>
    </ModalWrapper>
  )
}

function Choice({
  icon,
  onClick,
  children,
}: {
  icon: ReactNode
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Button
      color="inherit"
      variant="outlined"
      onClick={onClick}
      sx={{ justifyContent: 'flex-start', gap: 1, textAlign: 'left' }}
    >
      {icon}
      {children}
    </Button>
  )
}
