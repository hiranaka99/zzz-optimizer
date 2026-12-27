import {
  CardThemed,
  ColorText,
  DropdownButton,
  NumberInputLazy,
} from '@genshin-optimizer/common/ui'
import { getUnitStr } from '@genshin-optimizer/common/util'
import type { AttributeKey } from '@genshin-optimizer/zzz/consts'
import {
  allAttributeKeys,
  elementalData,
  statKeyTextMap,
} from '@genshin-optimizer/zzz/consts'
import type { StatFilterTag } from '@genshin-optimizer/zzz/db'
import {
  newStatFilterTag,
  type StatFilter,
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
import { memo, useContext } from 'react'
import { useTranslation } from 'react-i18next'

export function statLimitLabel({ q, attribute }: StatFilterTag) {
  return statKeyTextMap[getTagLabel({ q, attribute })] ?? q
}

export const StatFilterCard = memo(function StatFilterCard() {
  const { t } = useTranslation('page_optimize')
  const {
    optConfigId,
    optConfig: { statFilters },
  } = useContext(OptConfigContext)

  const { database } = useDatabaseContext()

  function save(filters: StatFilters) {
    database.optConfigs.set(optConfigId, { statFilters: filters })
  }
  function update(index: number, patch: Partial<StatFilter>) {
    save(
      statFilters.map((filter, i) =>
        i === index ? { ...filter, ...patch } : filter
      )
    )
  }
  function add(q: StatFilterStatKey) {
    save([
      ...statFilters,
      { tag: newStatFilterTag(q), value: 0, isMax: false, disabled: false },
    ])
  }

  // Keep the row mounted when its value type or attribute changes.
  const occurrences = new Map<string, number>()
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
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {statFilters.map((filter, index) => {
            const { q } = filter.tag
            const occurrence = occurrences.get(q) ?? 0
            occurrences.set(q, occurrence + 1)
            return (
              <StatFilterItem
                key={`${q}:${occurrence}`}
                statFilter={filter}
                update={(patch) => update(index, patch)}
                remove={() => save(statFilters.filter((_, i) => i !== index))}
              />
            )
          })}
          <DropdownButton
            variant="outlined"
            color="inherit"
            title={t('statLimits.add')}
            sx={{ minHeight: 44 }}
          >
            {statFilterStatKeys.map((statKey) => (
              <MenuItem key={statKey} onClick={() => add(statKey)}>
                <StatDisplay statKey={statKey} showPercent />
              </MenuItem>
            ))}
          </DropdownButton>
        </Box>
      </CardContent>
    </CardThemed>
  )
})

function StatFilterItem({
  statFilter,
  update,
  remove,
}: {
  statFilter: StatFilter
  update: (patch: Partial<StatFilter>) => void
  remove: () => void
}) {
  const { tag, value, isMax, disabled } = statFilter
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
            aria-pressed={!disabled}
            color={disabled ? 'secondary' : 'success'}
            onClick={() => update({ disabled: !disabled })}
            size="small"
            sx={{ minWidth: 44, minHeight: 44 }}
          >
            {disabled ? <CheckBoxOutlineBlankIcon /> : <CheckBoxIcon />}
          </Button>
          <Typography>
            <StatDisplay statKey={tag.q} />
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          <QtDropdown
            stat={stat}
            qt={tag.qt}
            setQt={(qt) => update({ tag: { ...tag, qt } })}
          />
          {tag.q === 'dmg_' && (
            <AttributeDropdown
              tag={tag}
              setAttribute={(ele) => {
                const { attribute, ...rest } = tag
                update({ tag: ele ? { ...rest, attribute: ele } : rest })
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
              next && update({ isMax: next === 'max' })
            }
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
            onChange={(value) => update({ value })}
            size="small"
            slotProps={{
              htmlInput: {
                'aria-label': t(bound, { stat: stat + unit }),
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
            onClick={remove}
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
}: {
  tag: StatFilterTag
  setAttribute: (ele: AttributeKey | null) => void
}) {
  const { t } = useTranslation('page_optimize')
  const attribute = tag.attribute
    ? elementalData[tag.attribute]
    : t('statLimits.noAttribute')
  return (
    <DropdownButton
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
  setQt,
}: {
  qt: StatFilterTag['qt']
  stat: string
  setQt: (qt: (typeof statFilterStatQtKeys)[number]) => void
}) {
  const { t } = useTranslation('page_optimize')
  const type = t(`statLimits.${qt}`)
  return (
    <DropdownButton
      title={type}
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
