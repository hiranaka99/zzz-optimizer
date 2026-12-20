import { useBoolState } from '@genshin-optimizer/common/react-util'
import { CardThemed, ModalWrapper } from '@genshin-optimizer/common/ui'
import type { Team } from '@genshin-optimizer/zzz/db'
import CheckBoxIcon from '@mui/icons-material/CheckBox'
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank'
import CloseIcon from '@mui/icons-material/Close'
import FilterAltIcon from '@mui/icons-material/FilterAlt'
import {
  Button,
  type ButtonProps,
  CardContent,
  CardHeader,
  Divider,
  IconButton,
  Skeleton,
  Stack,
} from '@mui/material'
import { type ReactNode, type Ref, Suspense } from 'react'
import { useTranslation } from 'react-i18next'

const focusRing = { outline: '2px solid white', outlineOffset: -3 }

export const filterConditionals = (team?: Team) =>
  team?.frames[0]?.conditionals ?? []

export function EquipmentFilterDialog({
  opener,
  title,
  disabled,
  children,
}: {
  opener: Ref<HTMLButtonElement>
  title: string
  disabled?: boolean
  children: ReactNode
}) {
  const [show, onOpen, onClose] = useBoolState()
  const { t } = useTranslation('ui')
  return (
    <>
      <Button
        ref={opener}
        variant="contained"
        color="info"
        size="small"
        fullWidth
        onClick={onOpen}
        aria-haspopup="dialog"
        disabled={disabled}
        sx={{ minHeight: { xs: 44, sm: 32 } }}
      >
        {title}
      </Button>
      <ModalWrapper
        open={show}
        onClose={onClose}
        containerProps={{
          role: 'dialog',
          'aria-modal': true,
          'aria-label': title,
        }}
      >
        <CardThemed
          sx={{
            '& button:focus-visible, & input[type="number"]:focus-visible':
              focusRing,
          }}
        >
          <CardHeader
            title={
              <>
                <FilterAltIcon sx={{ verticalAlign: 'middle', mr: 1 }} />
                {title}
              </>
            }
            slotProps={{ title: { component: 'h2' } }}
            action={
              <IconButton autoFocus onClick={onClose} aria-label={t('close')}>
                <CloseIcon />
              </IconButton>
            }
          />
          <Divider />
          <CardContent>
            <Suspense fallback={<Skeleton width="100%" height={500} />}>
              <Stack spacing={1}>{children}</Stack>
            </Suspense>
          </CardContent>
        </CardThemed>
      </ModalWrapper>
    </>
  )
}

export function EquipmentFilterToggle({
  selected,
  ...props
}: ButtonProps & { selected: boolean }) {
  return (
    <Button
      aria-pressed={selected}
      startIcon={selected ? <CheckBoxIcon /> : <CheckBoxOutlineBlankIcon />}
      color={selected ? 'success' : 'secondary'}
      sx={{ '&:focus-visible': focusRing }}
      {...props}
    />
  )
}
