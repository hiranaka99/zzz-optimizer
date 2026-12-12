import SortIcon from '@mui/icons-material/Sort'
import type { ButtonGroupProps } from '@mui/material'
import { Box, Button, ButtonGroup, MenuItem } from '@mui/material'
import { useId } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { DropdownButton } from './DropdownButton'

// Assumes that all the sortKeys has corresponding translations in ui.json sortMap
export function SortByButton<Key extends string>({
  sortKeys,
  value,
  onChange,
  ascending,
  onChangeAsc,
  compact = false,
  focusMenu = false,
  ...props
}: Omit<ButtonGroupProps, 'onChange'> & {
  sortKeys: Key[]
  value: Key
  onChange: (value: Key) => void
  ascending: boolean
  onChangeAsc: (value: boolean) => void
  compact?: boolean
  focusMenu?: boolean
}) {
  const { t } = useTranslation('ui')
  const sortId = useId()
  const direction = ascending
    ? t('ascending', 'Ascending')
    : t('descending', 'Descending')
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
      }}
    >
      {!compact && (
        <Trans t={t} i18nKey="sortBy">
          Sort by:{' '}
        </Trans>
      )}
      <ButtonGroup {...props}>
        <DropdownButton
          id={focusMenu ? sortId : undefined}
          focusMenu={focusMenu}
          title={
            <Trans t={t} i18nKey={`sortMap.${value}`}>
              {{ value: t(`sortMap.${value as string}`) }}
            </Trans>
          }
        >
          {sortKeys.map((key) => (
            <MenuItem
              key={key}
              selected={value === key}
              disabled={value === key}
              onClick={() => onChange(key)}
            >
              {t(`sortMap.${key as string}`)}
            </MenuItem>
          ))}
        </DropdownButton>
        <Button
          onClick={() => onChangeAsc(!ascending)}
          aria-label={compact ? direction : undefined}
          title={compact ? direction : undefined}
          sx={compact ? { '& .MuiButton-startIcon': { m: 0 } } : undefined}
          startIcon={
            <SortIcon
              sx={{ transform: ascending ? 'scale(1, -1)' : 'scale(1)' }}
            />
          }
        >
          {!compact && direction}
        </Button>
      </ButtonGroup>
    </Box>
  )
}
