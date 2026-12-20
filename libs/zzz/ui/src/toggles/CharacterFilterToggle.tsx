import { ImgIcon, SolidColoredToggleButton } from '@genshin-optimizer/common/ui'
import { handleMultiSelect } from '@genshin-optimizer/common/util'
import {
  rarityDefIcon,
  specialtyDefIcon,
} from '@genshin-optimizer/zzz/assets/common'
import type {
  AttributeKey,
  CharacterRarityKey,
  SpecialtyKey,
} from '@genshin-optimizer/zzz/consts'
import {
  allAttributeKeys,
  allCharacterRarityKeys,
  allSpecialtyKeys,
} from '@genshin-optimizer/zzz/consts'
import { ElementIcon } from '@genshin-optimizer/zzz/svgicons/element'
import {
  Box,
  Chip,
  Stack,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { FilterDrawerButton } from '../Components/CommandBar'

export function CharacterFilters({
  count,
  activeCount,
  onReset,
  children,
}: {
  count: ReactNode
  activeCount: number
  onReset: () => void
  children: ReactNode
}) {
  const narrow = useMediaQuery(useTheme().breakpoints.down('md'))
  if (!narrow) return <>{children}</>
  return (
    <FilterDrawerButton
      count={count}
      activeCount={activeCount}
      onReset={onReset}
      buttonSx={{
        minHeight: 44,
        color: 'text.secondary',
        px: { xs: 0.75, sm: 1 },
        '& .MuiButton-startIcon': { ml: 0, mr: 0.5 },
      }}
    >
      <Stack spacing={2}>{children}</Stack>
    </FilterDrawerButton>
  )
}

export const characterSortSx = {
  '& .MuiButton-root': {
    minHeight: { xs: 44, md: 32 },
    minWidth: { xs: 44, md: 0 },
    px: { xs: 0.75, md: 1 },
  },
}

type FilterProps<Key extends string> = {
  value: Key[]
  onChange: (value: Key[]) => void
  totals: Record<Key, number | string>
}

function CharacterFilterToggle<Key extends string>({
  label,
  keys,
  name,
  icon,
  value,
  onChange,
  totals,
}: FilterProps<Key> & {
  label: string
  keys: readonly Key[]
  name: (key: Key) => string
  icon: (key: Key) => ReactNode
}) {
  const { t } = useTranslation('page_characters')
  const narrow = useMediaQuery(useTheme().breakpoints.down('md'))
  const toggle = handleMultiSelect([...keys])
  return (
    <Box>
      <Typography sx={{ mb: 0.5, display: { md: 'none' } }}>{label}</Typography>
      <ToggleButtonGroup
        aria-label={label}
        value={value}
        size="small"
        sx={(theme) => ({
          display: { xs: 'grid', md: 'inline-flex' },
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(136px, 100%), 1fr))',
          gap: { xs: 0.5, md: 0 },
          '& .MuiToggleButton-root.MuiToggleButtonGroup-grouped': {
            minHeight: { xs: 44, md: 32 },
            minWidth: 0,
            px: 0.5,
            py: 0.25,
            gap: 0.5,
            '&:focus-visible': {
              outline: '2px solid currentColor',
              outlineOffset: -3,
            },
            '&.Mui-selected': { boxShadow: 'inset 0 -2px currentColor' },
          },
          [theme.breakpoints.down('md')]: {
            '& .MuiToggleButton-root.MuiToggleButtonGroup-grouped': {
              borderRadius: 1,
              m: 0,
              '&.Mui-selected': { color: 'common.black' },
            },
          },
        })}
      >
        {keys.map((key) => {
          const title = name(key)
          return (
            <SolidColoredToggleButton
              key={key}
              value={key}
              title={title}
              aria-label={t('filter.option', {
                name: title,
                tally: totals[key],
              })}
              selectedColor={narrow ? 'success' : 'primary'}
              onClick={() => onChange(toggle(value, key))}
            >
              {icon(key)}
              <Box
                component="span"
                sx={{
                  display: { md: 'none' },
                  flex: 1,
                  overflowWrap: 'anywhere',
                }}
              >
                {title}
              </Box>
              <Chip
                label={totals[key]}
                size="small"
                sx={{
                  display: { xs: 'none', sm: 'inline-flex' },
                  fontVariantNumeric: 'tabular-nums',
                  bgcolor: 'contentDark.main',
                  color: 'common.white',
                  '& .MuiChip-label': { px: 0.75 },
                }}
              />
            </SolidColoredToggleButton>
          )
        })}
      </ToggleButtonGroup>
    </Box>
  )
}

export function CharSpecialtyToggle(props: FilterProps<SpecialtyKey>) {
  const { t } = useTranslation('page_wengine')
  return (
    <CharacterFilterToggle
      {...props}
      keys={allSpecialtyKeys}
      label={t('specialty.label')}
      name={(key) => t(`specialty.${key}`)}
      icon={(key) => <ImgIcon src={specialtyDefIcon(key)} size={2} />}
    />
  )
}

export function ElementToggle(props: FilterProps<AttributeKey>) {
  const { t } = useTranslation(['page_characters', 'sheet'])
  return (
    <CharacterFilterToggle
      {...props}
      keys={allAttributeKeys}
      label={t('filter.attribute')}
      name={(key) => t(`sheet:attributes.${key}`)}
      icon={(key) => <ElementIcon ele={key} />}
    />
  )
}

export function CharacterRarityToggle(props: FilterProps<CharacterRarityKey>) {
  const { t } = useTranslation('page_characters')
  return (
    <CharacterFilterToggle
      {...props}
      keys={allCharacterRarityKeys}
      label={t('filter.rank')}
      name={(rank) => t('filter.rankName', { rank })}
      icon={(key) => <ImgIcon src={rarityDefIcon(key)} size={1.5} />}
    />
  )
}
