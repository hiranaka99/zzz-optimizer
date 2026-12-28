import {
  CardThemed,
  ColorText,
  DropdownButton,
} from '@genshin-optimizer/common/ui'
import { getUnitStr, range, valueString } from '@genshin-optimizer/common/util'
import type { DiscRarityKey } from '@genshin-optimizer/zzz/consts'
import {
  allDiscSubStatKeys,
  discSubstatRollData,
  getDiscSubStatBaseVal,
} from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import type { ISubstat } from '@genshin-optimizer/zzz/schema'
import { StatIcon } from '@genshin-optimizer/zzz/svgicons/stat'
import type { SliderProps } from '@mui/material'
import {
  ListItemIcon,
  ListItemText,
  MenuItem,
  Slider,
  Stack,
  Typography,
} from '@mui/material'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StatDisplay } from '../../Character'

export default function SubstatInput({
  rarity,
  index,
  disc,
  setSubstat,
}: {
  rarity: DiscRarityKey
  index: number
  disc: Partial<ICachedDisc>
  setSubstat: (index: number, substat?: ISubstat) => void
}) {
  const { t } = useTranslation('disc')
  const labelId = useId()
  const { mainStatKey = '' } = disc
  const { key, upgrades = 0 } = disc.substats?.[index] ?? {}
  const isEnabled = index === 0 || disc.substats?.[index - 1]?.key !== undefined

  return (
    <Stack
      direction="row"
      sx={{
        gap: 1,
        alignItems: 'center',
        '@container (max-width: 430px)': {
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) 2em 4em',
        },
      }}
    >
      <DropdownButton
        focusMenu
        id={labelId}
        title={
          key ? (
            <StatDisplay statKey={key} showPercent disableIcon />
          ) : (
            t('editor.substat.substatFormat', { value: index + 1 })
          )
        }
        disabled={!mainStatKey || !isEnabled}
        color={key ? 'success' : 'primary'}
        sx={{
          width: '13em',
          '@container (max-width: 430px)': { width: '100%', px: 1 },
        }}
      >
        {() => [
          key && (
            <MenuItem key="clear" onClick={() => setSubstat(index)}>
              {t('editor.substat.noSubstat')}
            </MenuItem>
          ),
          ...allDiscSubStatKeys
            .filter((key) => mainStatKey !== key)
            .map((k) => (
              <MenuItem
                key={k}
                selected={key === k}
                disabled={key === k}
                onClick={() => setSubstat(index, { key: k, upgrades: 1 })}
              >
                <ListItemIcon>
                  <StatIcon statKey={k} />
                </ListItemIcon>
                <ListItemText>
                  <StatDisplay statKey={k} showPercent disableIcon />
                </ListItemText>
              </MenuItem>
            )),
        ]}
      </DropdownButton>
      <CardThemed
        bgt="light"
        sx={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          overflow: 'visible',
          height: '100%',
          width: '2em',
        }}
      >
        {!!upgrades && (
          <ColorText color={upgrades > 1 ? 'warning' : 'inherit'}>
            +{upgrades - 1}
          </ColorText>
        )}
      </CardThemed>
      <CardThemed
        sx={{
          flexGrow: 1,
          '@container (max-width: 430px)': {
            gridRow: 2,
            gridColumn: '1 / -1',
          },
          px: 2,
          display: 'flex',
          alignItems: 'center',
          overflow: 'visible',
          height: '100%',
        }}
      >
        <SliderWrapper
          labelId={labelId}
          key={upgrades}
          value={upgrades}
          max={discSubstatRollData[rarity].numUpgrades + 1}
          setValue={(v) => {
            key && setSubstat(index, { key, upgrades: v })
          }}
          disabled={!key}
          valueLabelFormat={(v) =>
            key
              ? valueString(
                  v * getDiscSubStatBaseVal(key, rarity),
                  getUnitStr(key)
                )
              : ''
          }
        />
      </CardThemed>
      <CardThemed
        bgt="light"
        sx={{
          px: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'visible',
          height: '100%',
          width: '4em',
        }}
      >
        <Typography>
          {key &&
            valueString(
              (upgrades || 1) * getDiscSubStatBaseVal(key, rarity),
              getUnitStr(key)
            )}
        </Typography>
      </CardThemed>
    </Stack>
  )
}
function SliderWrapper({
  labelId,
  value,
  setValue,
  max,
  disabled,
  valueLabelFormat,
}: {
  labelId: string
  value: number
  setValue: (v: number) => void
  max: number
  disabled: boolean
  valueLabelFormat: SliderProps['valueLabelFormat']
}) {
  const [innerValue, setInnerValue] = useState(value)
  return (
    <Slider
      aria-labelledby={labelId}
      value={innerValue}
      step={null}
      disabled={disabled}
      marks={range(1, max).map((value) => ({ value }))}
      min={1}
      max={max}
      onChange={(_e, v) => setInnerValue(v)}
      onChangeCommitted={(_e, v) => setValue(v)}
      valueLabelDisplay="auto"
      valueLabelFormat={valueLabelFormat}
    />
  )
}
