import { ColorText, DropdownButton } from '@genshin-optimizer/common/ui'
import {
  type AttributeKey,
  allAttributeKeys,
  elementalData,
  statKeyTextMap,
} from '@genshin-optimizer/zzz/consts'
import type {
  bonusStatQtKeys,
  statFilterStatQtKeys,
} from '@genshin-optimizer/zzz/db'
import { AttributeName } from '@genshin-optimizer/zzz/ui/character'
import { MenuItem } from '@mui/material'
import { useTranslation } from 'react-i18next'

export function StatAttributeDropdown<
  T extends { q: string; attribute?: AttributeKey },
>({
  tag,
  keys,
  onChange,
}: {
  tag: T
  keys?: readonly AttributeKey[]
  onChange: (tag: T) => void
}) {
  return (
    <AttributeDropdown
      attribute={tag.attribute}
      keys={keys}
      stat={statKeyTextMap[tag.q] ?? tag.q}
      onChange={(attribute) => {
        const next = { ...tag }
        if (attribute) next.attribute = attribute
        else delete next.attribute
        onChange(next)
      }}
    />
  )
}

export function AttributeDropdown({
  attribute,
  keys = allAttributeKeys,
  stat,
  onChange,
}: {
  attribute?: AttributeKey
  keys?: readonly AttributeKey[]
  stat: string
  onChange: (attribute: AttributeKey | undefined) => void
}) {
  const { t } = useTranslation('page_optimize')
  const label = attribute
    ? elementalData[attribute]
    : t('statLimits.noAttribute')
  return (
    <DropdownButton
      sx={{ minHeight: 44 }}
      aria-label={t('statLimits.attribute', { stat, attribute: label })}
      title={label}
      color={attribute}
    >
      <MenuItem
        role="menuitemradio"
        aria-checked={!attribute}
        selected={!attribute}
        onClick={() => onChange(undefined)}
      >
        {t('statLimits.noAttribute')}
      </MenuItem>
      {keys.map((attr) => (
        <MenuItem
          key={attr}
          role="menuitemradio"
          aria-checked={attribute === attr}
          selected={attribute === attr}
          onClick={() => onChange(attr)}
        >
          <ColorText color={attr}>
            <AttributeName attribute={attr} />
          </ColorText>
        </MenuItem>
      ))}
    </DropdownButton>
  )
}

type ValueType = (typeof bonusStatQtKeys | typeof statFilterStatQtKeys)[number]

export function ValueTypeDropdown<T extends ValueType>({
  keys,
  qt,
  stat,
  onChange,
}: {
  keys: readonly T[]
  qt: T
  stat: string
  onChange: (qt: T) => void
}) {
  const { t } = useTranslation('page_optimize')
  const label = (key: ValueType) => t(`statLimits.${key}`)
  const type = label(qt)
  return (
    <DropdownButton
      title={type}
      sx={{ minHeight: 44 }}
      aria-label={t('statLimits.valueType', { stat, type })}
    >
      {keys.map((q) => (
        <MenuItem
          key={q}
          role="menuitemradio"
          aria-checked={qt === q}
          onClick={() => onChange(q)}
          selected={qt === q}
          disabled={qt === q}
        >
          {label(q)}
        </MenuItem>
      ))}
    </DropdownButton>
  )
}
