import { DropdownButton, NumberInputLazy } from '@genshin-optimizer/common/ui'
import { clamp } from '@genshin-optimizer/common/util'
import {
  ambiguousLevel,
  type MilestoneKey,
  maxLevel,
  milestoneLevels,
  milestoneMaxLevel,
} from '@genshin-optimizer/zzz/consts'
import SwapVertIcon from '@mui/icons-material/SwapVert'
import { Box, Button, InputAdornment, MenuItem, TextField } from '@mui/material'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

export function levelSelection(value: number) {
  const level = clamp(value, 1, maxLevel)
  const milestone = milestoneMaxLevel.findIndex(
    (limit) => level <= limit
  ) as MilestoneKey
  return { level, milestone }
}

export type LevelDraft = {
  value: string
  onChange: (value: string) => void
  error?: string
}

export function LevelSelect({
  level,
  milestone,
  setBoth,
  draft,
  disabled = false,
  warning = false,
  focusMenu = false,
}: {
  level: number
  milestone: MilestoneKey
  setBoth: (action: { level?: number; milestone?: MilestoneKey }) => void
  draft?: LevelDraft
  disabled?: boolean
  warning?: boolean
  focusMenu?: boolean
}) {
  const { t } = useTranslation('ui')
  const setAscension = useCallback(() => {
    const lowerAscension = milestoneMaxLevel.findIndex(
      (ascenML) => level !== 60 && level === ascenML
    ) as MilestoneKey
    if (milestone === lowerAscension)
      setBoth({ level, milestone: (milestone + 1) as MilestoneKey })
    else setBoth({ level, milestone: lowerAscension })
  }, [setBoth, milestone, level])
  const canChangeCap = !disabled && !draft?.error && ambiguousLevel(level)
  const cap = milestoneMaxLevel[milestone]
  const field = {
    variant: 'filled',
    disabled,
    type: 'number',
    slotProps: {
      htmlInput: {
        min: draft ? 1 : 0,
        max: maxLevel,
        inputMode: 'numeric',
        sx: { width: '4em' },
      },
      input: {
        endAdornment: (
          <InputAdornment position="end" sx={{ width: '100%' }}>
            <Button
              sx={{ ml: 'auto' }}
              disabled={!canChangeCap}
              aria-label={
                draft
                  ? t(canChangeCap ? 'changeLevelCap' : 'levelCap', { cap })
                  : undefined
              }
              endIcon={draft && canChangeCap ? <SwapVertIcon /> : undefined}
              onClick={setAscension}
              color={warning ? 'warning' : undefined}
            >
              <strong>/ {cap}</strong>
            </Button>
          </InputAdornment>
        ),
      },
    },
    color: warning ? 'warning' : undefined,
    focused: warning ? true : undefined,
    sx: {
      height: draft ? 'auto' : '100%',
      mr: '4px',
      flexGrow: 1,
      ...(draft && {
        minWidth: 0,
        '& .MuiFilledInput-root:not(.Mui-error)::after': {
          borderColor: 'text.primary',
        },
        '& .MuiFormHelperText-root.Mui-error, & .MuiInputLabel-root.Mui-error, & .MuiInputLabel-root.Mui-focused':
          {
            color: 'text.primary',
          },
      }),
    },
    label: t('sortMap.level'),
  } as const
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', rowGap: '4px' }}>
      {draft ? (
        <TextField
          {...field}
          value={draft.value}
          onFocus={(event) => event.target.select()}
          onChange={(event) => draft.onChange(event.target.value)}
          error={!!draft.error}
          helperText={draft.error}
        />
      ) : (
        <NumberInputLazy
          {...field}
          value={level}
          onChange={(value) => setBoth(levelSelection(value || 1))}
        />
      )}
      <DropdownButton
        focusMenu={focusMenu}
        title={t('selectlevel')}
        sx={{ borderRadius: '4px', width: '100px', flexGrow: 1 }}
        disabled={disabled}
        color={warning ? 'warning' : undefined}
      >
        {milestoneLevels.map(([lv, as]) => {
          const selected = !draft?.error && lv === level && as === milestone

          return (
            <MenuItem
              key={`${lv}/${as}`}
              selected={selected}
              disabled={selected}
              onClick={() => setBoth({ level: lv, milestone: as })}
            >
              {lv === milestoneMaxLevel[as]
                ? `Lv. ${lv}`
                : `Lv. ${lv}/${milestoneMaxLevel[as]}`}
            </MenuItem>
          )
        })}
      </DropdownButton>
    </Box>
  )
}
