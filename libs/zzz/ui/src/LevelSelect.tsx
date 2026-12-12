import { DropdownButton, NumberInputLazy } from '@genshin-optimizer/common/ui'
import { clamp } from '@genshin-optimizer/common/util'
import {
  ambiguousLevel,
  ambiguousLevelLow,
  type MilestoneKey,
  maxLevel,
  maxLevelLow,
  milestoneLevels,
  milestoneLevelsLow,
  milestoneMaxLevel,
  milestoneMaxLevelLow,
} from '@genshin-optimizer/zzz/consts'
import { Box, Button, InputAdornment, MenuItem } from '@mui/material'
import { type Ref, useCallback } from 'react'
import { useTranslation } from 'react-i18next'

export function levelSelection(value: number, useLow = false) {
  const level = clamp(value, 1, useLow ? maxLevelLow : maxLevel)
  const limits = useLow ? milestoneMaxLevelLow : milestoneMaxLevel
  const milestone = limits.findIndex((limit) => level <= limit) as MilestoneKey
  return { level, milestone }
}

export function LevelSelect({
  level,
  milestone,
  setBoth,
  inputRef,
  useLow = false,
  disabled = false,
  warning = false,
}: {
  level: number
  milestone: MilestoneKey
  setBoth: (action: { level?: number; milestone?: MilestoneKey }) => void
  inputRef?: Ref<HTMLInputElement>
  useLow?: boolean
  disabled?: boolean
  warning?: boolean
}) {
  const { t } = useTranslation('ui')
  const milestoneMaxLevels = useLow ? milestoneMaxLevelLow : milestoneMaxLevel
  const setAscension = useCallback(() => {
    const lowerAscension = milestoneMaxLevels.findIndex(
      (ascenML) => level !== 60 && level === ascenML
    ) as MilestoneKey
    if (milestone === lowerAscension)
      setBoth({ level, milestone: (milestone + 1) as MilestoneKey })
    else setBoth({ level, milestone: lowerAscension })
  }, [setBoth, milestoneMaxLevels, milestone, level])
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', rowGap: '4px' }}>
      <NumberInputLazy
        inputRef={inputRef}
        variant="filled"
        value={level}
        disabled={disabled}
        onChange={(e) => {
          setBoth(levelSelection(e || 1, useLow))
        }}
        type="number"
        slotProps={{
          htmlInput: {
            min: 0,
            max: 60,
            sx: { width: '4em' },
          },
          input: {
            endAdornment: (
              <InputAdornment position="end" sx={{ width: '100%' }}>
                <Button
                  sx={{ ml: 'auto' }}
                  disabled={
                    !(useLow ? ambiguousLevelLow : ambiguousLevel)(level) ||
                    disabled
                  }
                  onClick={setAscension}
                  color={warning ? 'warning' : undefined}
                >
                  <strong>/ {milestoneMaxLevel[milestone]}</strong>
                </Button>
              </InputAdornment>
            ),
          },
        }}
        color={warning ? 'warning' : undefined}
        focused={warning ? true : undefined}
        sx={{ height: '100%', mr: '4px', flexGrow: 1 }}
        label={t('sortMap.level')}
      />
      <DropdownButton
        title={t('selectlevel')}
        sx={{ borderRadius: '4px', width: '100px', flexGrow: 1 }}
        disabled={disabled}
        color={warning ? 'warning' : undefined}
      >
        {[...(useLow ? milestoneLevelsLow : milestoneLevels)].map(
          ([lv, as]) => {
            const selected = lv === level && as === milestone

            return (
              <MenuItem
                key={`${lv}/${as}`}
                selected={selected}
                disabled={selected}
                onClick={() => setBoth({ level: lv, milestone: as })}
              >
                {lv === milestoneMaxLevels[as]
                  ? `Lv. ${lv}`
                  : `Lv. ${lv}/${milestoneMaxLevels[as]}`}
              </MenuItem>
            )
          }
        )}
      </DropdownButton>
    </Box>
  )
}
