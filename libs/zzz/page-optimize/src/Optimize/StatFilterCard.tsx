import {
  CardThemed,
  ColorText,
  DropdownButton,
  NumberInputLazy,
} from '@genshin-optimizer/common/ui'
import { getUnitStr, type UnArray } from '@genshin-optimizer/common/util'
import type { AttributeKey } from '@genshin-optimizer/zzz/consts'
import {
  allAttributeKeys,
  elementalData,
  statKeyTextMap,
} from '@genshin-optimizer/zzz/consts'
import type { StatFilterTag } from '@genshin-optimizer/zzz/db'
import {
  newStatFilterTag,
  type StatFilterStatKey,
  type StatFilters,
  statFilterStatKeys,
  statFilterStatQtKeys,
} from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  useDatabaseContext,
} from '@genshin-optimizer/zzz/db-ui'
import { getTagLabel } from '@genshin-optimizer/zzz/formula-ui'
import { AttributeName, StatDisplay } from '@genshin-optimizer/zzz/ui/character'
import CheckBoxIcon from '@mui/icons-material/CheckBox'
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank'
import DeleteForeverIcon from '@mui/icons-material/DeleteForever'
import TuneIcon from '@mui/icons-material/Tune'
import {
  Box,
  Button,
  CardContent,
  Divider,
  InputAdornment,
  MenuItem,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { memo, useCallback, useContext, useId } from 'react'
import { useTranslation } from 'react-i18next'

export function statLimitLabel({ q, attribute }: StatFilterTag) {
  return statKeyTextMap[getTagLabel({ q, attribute })] ?? q
}

export const StatFilterCard = memo(function StatFilterCard({
  disabled = false,
}: {
  disabled?: boolean
}) {
  const { t } = useTranslation('page_optimize')
  const {
    optConfigId,
    optConfig: { statFilters },
  } = useContext(OptConfigContext)

  const { database } = useDatabaseContext()

  const setStatFilters = useCallback(
    (statFilters: StatFilters) =>
      database.optConfigs.set(optConfigId, { statFilters }),
    [database, optConfigId]
  )
  return (
    <CardThemed bgt="light" sx={{ minWidth: 0, maxWidth: '100%' }}>
      <CardContent>
        <Typography
          component="h2"
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            fontWeight: 'bold',
          }}
        >
          <TuneIcon fontSize="small" />
          {t('statLimits.title')}
        </Typography>
      </CardContent>
      <Divider />
      <CardContent>
        <StatFilterDisplay
          statFilters={statFilters}
          setStatFilters={setStatFilters}
          disabled={disabled}
        />
      </CardContent>
    </CardThemed>
  )
})

export function StatFilterDisplay({
  statFilters,
  setStatFilters,
  disabled = false,
}: {
  statFilters: StatFilters
  setStatFilters: (statFilters: StatFilters) => void
  disabled: boolean
}) {
  const setTarget = useCallback(
    (tag: StatFilterTag, oldIndex?: number) => {
      const statFilters_ = structuredClone(statFilters)
      if (typeof oldIndex === 'undefined')
        statFilters_.push({
          tag,
          value: 0,
          isMax: false,
          disabled: false,
        })
      else statFilters_[oldIndex].tag = tag
      setStatFilters(statFilters_)
    },
    [setStatFilters, statFilters]
  )

  const delTarget = useCallback(
    (index: number) => {
      const statFilters_ = structuredClone(statFilters)
      statFilters_.splice(index, 1)
      setStatFilters(statFilters_)
    },
    [setStatFilters, statFilters]
  )
  const setTargetValue = useCallback(
    (index: number, value: number) => {
      const statFilters_ = structuredClone(statFilters)
      statFilters_[index].value = value
      setStatFilters(statFilters_)
    },
    [setStatFilters, statFilters]
  )
  const setTargetisMax = useCallback(
    (index: number, isMax: boolean) => {
      const statFilters_ = structuredClone(statFilters)
      statFilters_[index].isMax = isMax
      setStatFilters(statFilters_)
    },
    [setStatFilters, statFilters]
  )
  const setTargetDisabled = useCallback(
    (index: number, disabled: boolean) => {
      const statFilters_ = structuredClone(statFilters)
      statFilters_[index].disabled = disabled
      setStatFilters(statFilters_)
    },
    [setStatFilters, statFilters]
  )
  // Value type and attribute can change while the picker has focus.
  const occurrences = new Map<string, number>()
  const newTarget = (q: StatFilterStatKey) => setTarget(newStatFilterTag(q))

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
      }}
    >
      {statFilters.map((statFilter, i) => {
        const { q } = statFilter.tag
        const occurrence = occurrences.get(q) ?? 0
        occurrences.set(q, occurrence + 1)
        return (
          <StatFilterItem
            statFilter={statFilter}
            delTarget={() => delTarget(i)}
            setTarget={(tag) => setTarget(tag, i)}
            setTargetValue={(val) => setTargetValue(i, val)}
            setTargetisMax={(isMax) => setTargetisMax(i, isMax)}
            setDisabled={(disabled) => setTargetDisabled(i, disabled)}
            disabled={disabled}
            key={`${q}:${occurrence}`}
          />
        )
      })}
      <InitialStatDropdown onSelect={newTarget} disabled={disabled} />
    </Box>
  )
}

function InitialStatDropdown({
  onSelect,
  disabled,
}: {
  onSelect: (key: (typeof statFilterStatKeys)[number]) => void
  disabled: boolean
}) {
  const { t } = useTranslation('page_optimize')
  return (
    <DropdownButton
      variant="outlined"
      color="inherit"
      id={useId()}
      title={t('statLimits.add')}
      disabled={disabled}
      sx={{ minHeight: 44 }}
    >
      {statFilterStatKeys.map((statKey) => (
        <MenuItem key={statKey} onClick={() => onSelect(statKey)}>
          <StatDisplay statKey={statKey} showPercent />
        </MenuItem>
      ))}
    </DropdownButton>
  )
}

function StatFilterItem({
  statFilter,
  delTarget,
  setTarget,
  setTargetValue,
  setTargetisMax,
  setDisabled,
  disabled,
}: {
  statFilter: UnArray<StatFilters>
  delTarget: () => void
  setTarget: (tag: StatFilterTag) => void
  setTargetValue: (value: number) => void
  setTargetisMax: (isMax: boolean) => void
  setDisabled: (disabled: boolean) => void
  disabled: boolean
}) {
  const { tag, value, isMax, disabled: valueDisabled } = statFilter
  const { t } = useTranslation('page_optimize')
  const stat = statLimitLabel(tag)
  const unit = getUnitStr(tag.q)
  const bound = isMax ? 'statLimits.maximum' : 'statLimits.minimum'
  return (
    <CardThemed>
      <CardContent
        sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Button
            aria-label={t('statLimits.enable', { stat })}
            aria-pressed={!valueDisabled}
            color={valueDisabled ? 'secondary' : 'success'}
            onClick={() => setDisabled(!valueDisabled)}
            disabled={disabled}
            size="small"
            sx={{ minWidth: 44, minHeight: 44 }}
          >
            {valueDisabled ? <CheckBoxOutlineBlankIcon /> : <CheckBoxIcon />}
          </Button>
          <Typography>
            <StatDisplay statKey={tag.q} />
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          <QtDropdown
            stat={stat}
            disabled={disabled}
            qt={tag.qt}
            setQt={(qt) => setTarget({ ...tag, qt })}
          />
          {tag.q === 'dmg_' && (
            <AttributeDropdown
              tag={tag}
              disabled={disabled}
              setAttribute={(ele) => {
                const { attribute, ...rest } = tag
                setTarget(ele ? { ...rest, attribute: ele } : rest)
              }}
            />
          )}
        </Box>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            flex: '1 1 17rem',
            minWidth: 0,
          }}
        >
          <ToggleButtonGroup
            exclusive
            size="small"
            value={isMax ? 'max' : 'min'}
            onChange={(_, next: 'min' | 'max' | null) =>
              next && setTargetisMax(next === 'max')
            }
            disabled={disabled}
            aria-label={t('statLimits.bound', { stat })}
          >
            {(['min', 'max'] as const).map((side) => (
              <ToggleButton
                key={side}
                value={side}
                sx={{ minHeight: 44, px: 1.5 }}
              >
                {t(`statLimits.${side}`)}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>

          <NumberInputLazy
            float
            value={value}
            sx={{ flex: 1, minWidth: 0 }}
            disabled={disabled}
            onChange={setTargetValue}
            size="small"
            slotProps={{
              htmlInput: {
                'aria-label': t(bound, { stat: stat + unit }),
                inputMode: 'decimal',
                sx: { textAlign: 'right' },
              },
              input: {
                sx: { minHeight: 44 },
                endAdornment: unit && (
                  <InputAdornment position="end">{unit}</InputAdornment>
                ),
              },
            }}
          />
          <Button
            size="small"
            variant="contained"
            color="error"
            aria-label={t('statLimits.delete', { stat })}
            disabled={disabled}
            onClick={delTarget}
            sx={{ minWidth: 44, height: 44, p: 0 }}
          >
            <DeleteForeverIcon />
          </Button>
        </Box>
      </CardContent>
    </CardThemed>
  )
}
export function AttributeDropdown({
  tag,
  setAttribute,
  disabled = false,
}: {
  tag: StatFilterTag
  setAttribute: (ele: AttributeKey | null) => void
  disabled?: boolean
}) {
  const { t } = useTranslation('page_optimize')
  const attribute = tag.attribute
    ? elementalData[tag.attribute]
    : t('statLimits.noAttribute')
  return (
    <DropdownButton
      id={useId()}
      disabled={disabled}
      sx={{ minHeight: 44 }}
      aria-label={t('statLimits.attribute', {
        stat: statKeyTextMap[tag.q],
        attribute,
      })}
      title={attribute}
      color={tag.attribute}
    >
      <MenuItem
        role="menuitemradio"
        aria-checked={!tag.attribute}
        selected={!tag.attribute}
        onClick={() => setAttribute(null)}
      >
        {t('statLimits.noAttribute')}
      </MenuItem>
      {allAttributeKeys.map((attr) => (
        <MenuItem
          key={attr}
          role="menuitemradio"
          aria-checked={tag.attribute === attr}
          selected={tag.attribute === attr}
          onClick={() => setAttribute(attr)}
        >
          <ColorText color={attr}>
            <AttributeName attribute={attr} />
          </ColorText>
        </MenuItem>
      ))}
    </DropdownButton>
  )
}

export function QtDropdown({
  qt = 'final',
  stat,
  disabled = false,
  setQt,
}: {
  qt: StatFilterTag['qt']
  stat: string
  disabled?: boolean
  setQt: (qt: (typeof statFilterStatQtKeys)[number]) => void
}) {
  const { t } = useTranslation('page_optimize')
  const type = t(`statLimits.${qt}`)
  return (
    <DropdownButton
      id={useId()}
      title={type}
      disabled={disabled}
      sx={{ minHeight: 44 }}
      aria-label={t('statLimits.valueType', { stat, type })}
    >
      {statFilterStatQtKeys.map((q) => (
        <MenuItem
          key={q}
          role="menuitemradio"
          aria-checked={qt === q}
          onClick={() => setQt(q)}
          selected={qt === q}
          disabled={qt === q}
        >
          {t(`statLimits.${q}`)}
        </MenuItem>
      ))}
    </DropdownButton>
  )
}
