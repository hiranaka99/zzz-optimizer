import type { SolidToggleButtonGroupProps } from '@genshin-optimizer/common/ui'
import { ImgIcon, SolidToggleButtonGroup } from '@genshin-optimizer/common/ui'
import { handleMultiSelect } from '@genshin-optimizer/common/util'
import { specialtyDefIcon } from '@genshin-optimizer/zzz/assets/common'
import type { SpecialtyKey } from '@genshin-optimizer/zzz/consts'
import { allSpecialtyKeys } from '@genshin-optimizer/zzz/consts'
import CheckIcon from '@mui/icons-material/Check'
import { Chip, ToggleButton, useMediaQuery, useTheme } from '@mui/material'
import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'

type WengineToggleProps = Omit<
  SolidToggleButtonGroupProps,
  'onChange' | 'value'
> & {
  onChange: (value: SpecialtyKey[]) => void
  value: SpecialtyKey[]
  totals: Record<SpecialtyKey, number | { current: number; total: number }>
  showAll?: boolean
  allButtonRef?: Ref<HTMLButtonElement>
}

const wengineTypeHandler = handleMultiSelect([...allSpecialtyKeys])
const focusStyle = {
  '&:focus-visible': { outline: '2px solid white', outlineOffset: -3 },
}
export function WengineToggle({
  value,
  totals,
  onChange,
  showAll,
  allButtonRef,
  sx,
  ...props
}: WengineToggleProps) {
  const { t } = useTranslation('page_wengine')
  const theme = useTheme()
  const xs = !useMediaQuery(theme.breakpoints.up('sm'))
  const compact = xs && props.size === 'small'
  const allSelected = value.length === allSpecialtyKeys.length
  return (
    <SolidToggleButtonGroup
      aria-label={t('specialty.label')}
      value={value}
      {...props}
      sx={[
        props.size === 'small' && {
          maxWidth: '100%',
          flexWrap: 'wrap',
          width: { xs: '100%', sm: 'auto' },
          '& .MuiToggleButton-root': {
            flex: { xs: '1 1 0', sm: '0 0 auto' },
            minWidth: 0,
            px: { xs: 0.5, sm: 1 },
            minHeight: { xs: 40, sm: 32 },
          },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {showAll && (
        <ToggleButton
          ref={allButtonRef}
          value="all"
          selected={allSelected}
          aria-label={t('specialty.allLabel')}
          sx={{
            ...focusStyle,
            width: '4em',
            px: 0.5,
            gap: 0.25,
            '&&&.Mui-selected': {
              color: 'common.black',
              '&:hover': { color: 'common.white' },
            },
          }}
          onClick={() => onChange([...allSpecialtyKeys])}
        >
          {allSelected && <CheckIcon fontSize="inherit" />}
          {t('specialty.all')}
        </ToggleButton>
      )}
      {allSpecialtyKeys.map((sk) => {
        const name = t(`specialty.${sk}`)
        const count = totals[sk]
        const { current, total } =
          typeof count === 'number' ? { current: count, total: count } : count
        return (
          <ToggleButton
            key={sk}
            value={sk}
            title={name}
            aria-label={t('specialty.count', { name, current, total })}
            sx={{
              ...focusStyle,
              p: xs ? 1 : undefined,
              minWidth: xs ? 0 : '6em',
              display: 'flex',
              gap: xs ? 0 : 1,
            }}
            onClick={() => onChange(wengineTypeHandler(value, sk))}
          >
            <ImgIcon src={specialtyDefIcon(sk)} size={2} sideMargin />
            {!compact && (
              <Chip
                label={current === total ? total : `${current}/${total}`}
                size="small"
                sx={{ bgcolor: 'contentDark.main', color: 'common.white' }}
              />
            )}
          </ToggleButton>
        )
      })}
    </SolidToggleButtonGroup>
  )
}
