import type { SolidToggleButtonGroupProps } from '@genshin-optimizer/common/ui'
import { ImgIcon, SolidToggleButtonGroup } from '@genshin-optimizer/common/ui'
import { handleMultiSelect } from '@genshin-optimizer/common/util'
import { specialtyDefIcon } from '@genshin-optimizer/zzz/assets/common'
import type { SpecialtyKey } from '@genshin-optimizer/zzz/consts'
import { allSpecialtyKeys } from '@genshin-optimizer/zzz/consts'
import { Chip, ToggleButton, useMediaQuery, useTheme } from '@mui/material'
import type { ReactNode } from 'react'

type WengineToggleProps = Omit<
  SolidToggleButtonGroupProps,
  'onChange' | 'value'
> & {
  onChange: (value: SpecialtyKey[]) => void
  value: SpecialtyKey[]
  totals: Record<SpecialtyKey, ReactNode>
}

const wengineTypeHandler = handleMultiSelect([...allSpecialtyKeys])
export function WengineToggle({
  value,
  totals,
  onChange,
  sx,
  ...props
}: WengineToggleProps) {
  const theme = useTheme()
  const xs = !useMediaQuery(theme.breakpoints.up('sm'))
  const compact = xs && props.size === 'small'
  return (
    <SolidToggleButtonGroup
      exclusive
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
      {allSpecialtyKeys.map((sk) => (
        <ToggleButton
          key={sk}
          value={sk}
          aria-label={compact ? String(totals[sk]) : undefined}
          sx={{
            p: xs ? 1 : undefined,
            minWidth: xs ? 0 : '6em',
            display: 'flex',
            gap: xs ? 0 : 1,
          }}
          onClick={() => onChange(wengineTypeHandler(value, sk))}
        >
          <ImgIcon src={specialtyDefIcon(sk)} size={2} sideMargin />
          {!compact && <Chip label={totals[sk]} size="small" />}
        </ToggleButton>
      ))}
    </SolidToggleButtonGroup>
  )
}
