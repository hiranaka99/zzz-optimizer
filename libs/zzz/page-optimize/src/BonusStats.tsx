import { useDataManagerBase } from '@genshin-optimizer/common/database-ui'
import {
  CardThemed,
  ColorText,
  DropdownButton,
  NumberInputLazy,
  TextFieldLazy,
} from '@genshin-optimizer/common/ui'
import { stableArr } from '@genshin-optimizer/common/util'
import type { StatKey } from '@genshin-optimizer/zzz/consts'
import { allAttributeAnomalyKeys } from '@genshin-optimizer/zzz/consts'
import type {
  BonusStatKey,
  BonusStatTag,
  TeamBonusStat,
} from '@genshin-optimizer/zzz/db'
import {
  bonusStatDamageTypes,
  bonusStatDmgTypeIncStats,
  bonusStatKeys,
  bonusStatQtKeys,
  newBonusStatTag,
} from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  useDatabaseContext,
  useTeamSlice,
} from '@genshin-optimizer/zzz/db-ui'
import type { Attribute, Tag } from '@genshin-optimizer/zzz/formula'
import { qtMap, TagDisplay } from '@genshin-optimizer/zzz/formula-ui'
import { AttributeName, StatDisplay } from '@genshin-optimizer/zzz/ui/character'
import CheckBoxIcon from '@mui/icons-material/CheckBox'
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank'
import DeleteForeverIcon from '@mui/icons-material/DeleteForever'
import {
  CardContent,
  IconButton,
  InputAdornment,
  MenuItem,
  Stack,
  Typography,
} from '@mui/material'
import { useCallback, useId } from 'react'
import { useTranslation } from 'react-i18next'
import { AfterShockToggleButton } from './AfterShockToggleButton'
import { DmgTypeDropdown } from './DmgTypeDropdown'

export function BonusStatsSection() {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const { key: characterKey } = useCharacterContext()!
  const bonusStats =
    useTeamSlice(characterKey, (team) => team.frames[0]?.bonusStats) ??
    stableArr<TeamBonusStat>()
  const charMetaDesc = useDataManagerBase(
    database.charMeta,
    characterKey
  )?.description
  const setStat = useCallback(
    (
      tag: BonusStatTag,
      value: number | null,
      isEnabled: boolean,
      index?: number
    ) =>
      database.teams.setFrameBonusStat(
        characterKey,
        0,
        tag,
        value,
        isEnabled,
        index
      ),
    [database.teams, characterKey]
  )
  const newTarget = (q: BonusStatKey) =>
    database.teams.setFrameBonusStat(
      characterKey,
      0,
      newBonusStatTag(q),
      0,
      false
    )
  const setDescription = useCallback(
    (description: string | undefined) => {
      database.charMeta.set(characterKey, { description })
    },
    [database.charMeta, characterKey]
  )

  return (
    <Stack spacing={1}>
      {bonusStats.map(({ tag, value, disabled }, i) => (
        <BonusStatDisplay
          key={`${tag.q}:${tag.qt}:${tag.attribute}:${tag.damageType1}:${tag.damageType2}:${i}`}
          tag={tag}
          value={value}
          disabled={disabled}
          setValue={(value) => setStat(tag, value, disabled, i)}
          onDelete={() => setStat(tag, null, disabled, i)}
          setTag={(tag) => setStat(tag, value, disabled, i)}
          toggleDisabled={() => setStat(tag, value, !disabled, i)}
        />
      ))}
      <InitialStatDropdown onSelect={newTarget} />
      <TextFieldLazy
        label={t('bonusStatsNotesLabel')}
        placeholder={t('bonusStatsNotes')}
        slotProps={{ inputLabel: { shrink: true } }}
        value={charMetaDesc}
        disabled={!characterKey}
        onChange={(value) => setDescription(value)}
        multiline
        minRows={3}
        fullWidth
      />
    </Stack>
  )
}

function InitialStatDropdown({
  tag,
  onSelect,
}: {
  tag?: Tag
  onSelect: (key: BonusStatKey) => void
}) {
  return (
    <DropdownButton
      variant="outlined"
      color="inherit"
      sx={{ alignSelf: 'flex-start', minHeight: { xs: 44, sm: 36 } }}
      title={(tag && <TagDisplay tag={tag} />) ?? 'Add bonus stat'}
    >
      {bonusStatKeys.map((statKey) => (
        <MenuItem key={statKey} onClick={() => onSelect(statKey)}>
          <StatDisplay statKey={statKey as StatKey} showPercent />
        </MenuItem>
      ))}
    </DropdownButton>
  )
}

function BonusStatDisplay({
  tag,
  setTag,
  value,
  disabled,
  setValue,
  onDelete,
  toggleDisabled,
}: {
  tag: BonusStatTag
  setTag: (tag: BonusStatTag) => void
  value: number
  disabled: boolean
  setValue: (value: number) => void
  onDelete: () => void
  toggleDisabled: () => void
}) {
  const { t } = useTranslation('page_optimize')
  const titleId = useId()
  const isPercent = tag.q?.endsWith('_')
  return (
    <CardThemed bgt="light" sx={{ opacity: disabled ? 0.4 : undefined }}>
      <CardContent
        sx={{
          display: 'flex',
          gap: 1,
          justifyContent: 'space-around',
          alignItems: 'center',
          flexWrap: 'wrap',
        }}
      >
        <IconButton
          id={`${titleId}-enable`}
          aria-label={t('enable')}
          aria-labelledby={`${titleId}-enable ${titleId}`}
          aria-pressed={!disabled}
          onClick={toggleDisabled}
        >
          {disabled ? <CheckBoxOutlineBlankIcon /> : <CheckBoxIcon />}
        </IconButton>
        <Typography id={titleId}>
          <TagDisplay tag={tag} />
        </Typography>
        <QtDropdown qt={tag.qt} setQt={(qt) => setTag({ ...tag, qt })} />
        {['dmg_', 'sheer_dmg_', 'resIgn_', 'sharp_dmg_'].includes(tag.q) && (
          <AttributeDropdown
            tag={tag}
            setAttribute={(ele) => {
              const { attribute, ...rest } = tag
              setTag(ele ? { ...rest, attribute: ele } : rest)
            }}
          />
        )}
        {bonusStatDmgTypeIncStats.includes(
          tag.q as (typeof bonusStatDmgTypeIncStats)[number]
        ) && (
          <DmgTypeDropdown
            dmgType={tag.damageType1}
            keys={bonusStatDamageTypes}
            setDmgType={(dmgType) => {
              const { damageType1, ...rest } = tag
              setTag(dmgType ? { ...rest, damageType1: dmgType } : rest)
            }}
          />
        )}
        {/* in-game there is only buffs that increase aftershock dmg_ and crit_dmg_ */}
        {(['dmg_', 'crit_dmg_'] as const).includes(
          tag.q as 'dmg_' | 'crit_dmg_'
        ) && (
          <AfterShockToggleButton
            isAftershock={tag.damageType2 === 'aftershock'}
            setAftershock={(aftershock) => {
              const { damageType2, ...rest } = tag
              setTag(aftershock ? { ...rest, damageType2: 'aftershock' } : rest)
            }}
          />
        )}
        <NumberInputLazy
          float
          value={value}
          sx={{ flexBasis: 150, flexGrow: 1, height: '100%' }}
          onChange={setValue}
          placeholder="Stat Value"
          size="small"
          slotProps={{
            htmlInput: { sx: { textAlign: 'right' } },
            input: {
              endAdornment: (
                <InputAdornment position="end" sx={{ ml: 0 }}>
                  {isPercent ? '%' : undefined}{' '}
                  <IconButton
                    aria-label="Delete Bonus Stat"
                    onClick={onDelete}
                    edge="end"
                  >
                    <DeleteForeverIcon fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ),
            },
          }}
        />
      </CardContent>
    </CardThemed>
  )
}

function AttributeDropdown({
  tag,
  setAttribute,
}: {
  tag: BonusStatTag
  setAttribute: (ele: Attribute | null) => void
}) {
  return (
    <DropdownButton
      title={
        tag.attribute ? (
          <AttributeName attribute={tag.attribute} />
        ) : (
          'No Attribute'
        )
      }
      color={tag.attribute!}
    >
      <MenuItem onClick={() => setAttribute(null)}>No Attribute</MenuItem>
      {allAttributeAnomalyKeys.map((attr) => (
        <MenuItem key={attr} onClick={() => setAttribute(attr)}>
          <ColorText color={attr}>
            <AttributeName attribute={attr} />
          </ColorText>
        </MenuItem>
      ))}
    </DropdownButton>
  )
}

function QtDropdown({
  qt,
  setQt,
}: {
  qt: Tag['qt']
  setQt: (ele: (typeof bonusStatQtKeys)[number]) => void
}) {
  return (
    <DropdownButton title={qt && qtMap[qt as keyof typeof qtMap]}>
      {bonusStatQtKeys.map((q) => (
        <MenuItem
          key={q}
          onClick={() => setQt(q)}
          selected={qt === q}
          disabled={qt === q}
        >
          {qtMap[q]}
        </MenuItem>
      ))}
    </DropdownButton>
  )
}
