import { CustomNumberInput } from '@genshin-optimizer/common/ui'
import { discMaxLevel, wengineMaxLevel } from '@genshin-optimizer/zzz/consts'
import { Box, Slider } from '@mui/material'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

export function LevelRangeSlider({
  gear,
  low,
  high,
  onChange,
}: {
  gear: 'disc' | 'wengine'
  low: number
  high: number
  onChange: (low: number, high: number) => void
}) {
  const disc = gear === 'disc'
  const { t } = useTranslation(disc ? 'disc' : 'page_wengine')
  const minimum = disc ? t('inventory.minimum') : t('minLevel')
  const maximum = disc ? t('inventory.maximum') : t('maxLevel')
  const maxLevel = disc ? discMaxLevel['S'] : wengineMaxLevel
  const inputStyle = {
    px: 1,
    flex: disc ? '0 0 3em' : '0 0 3.5em',
    bgcolor: disc ? 'primary.dark' : undefined,
  }
  // Keep the thumb positions local until the drag ends.
  const [drag, setDrag] = useState<number[]>()
  const range = drag ?? [low, high]

  return (
    <Box
      sx={{
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        bgcolor: 'contentLight.main',
      }}
    >
      <CustomNumberInput
        value={range[0]}
        onChange={(value) => onChange(value, high)}
        sx={inputStyle}
        inputProps={{
          'aria-label': minimum,
          min: 0,
          max: high,
          sx: { textAlign: 'center' },
        }}
      />
      <Slider
        sx={{ flex: '0 1 100%', mx: 2 }}
        getAriaLabel={(index) => (index === 0 ? minimum : maximum)}
        value={range}
        onChange={(_, value) => {
          if (Array.isArray(value)) setDrag(value)
        }}
        onChangeCommitted={(_, value) => {
          setDrag(undefined)
          if (Array.isArray(value)) onChange(value[0], value[1])
        }}
        valueLabelDisplay="auto"
        max={maxLevel}
        marks
      />
      <CustomNumberInput
        value={range[1]}
        onChange={(value) => onChange(low, value)}
        sx={inputStyle}
        inputProps={{
          'aria-label': maximum,
          min: low,
          max: maxLevel,
          sx: { textAlign: 'center' },
        }}
      />
    </Box>
  )
}
