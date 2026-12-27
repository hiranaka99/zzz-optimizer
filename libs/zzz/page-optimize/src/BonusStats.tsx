import { useDataManagerBase } from '@genshin-optimizer/common/database-ui'
import { TextFieldLazy } from '@genshin-optimizer/common/ui'
import type { StatKey } from '@genshin-optimizer/zzz/consts'
import {
  allAttributeAnomalyKeys,
  statKeyTextMap,
} from '@genshin-optimizer/zzz/consts'
import type { BonusStatTag } from '@genshin-optimizer/zzz/db'
import {
  bonusStatDamageTypes,
  bonusStatKeys,
  bonusStatQtKeys,
  bonusStatsWithAttribute,
  bonusStatsWithDamageType1,
  bonusStatsWithDamageType2,
} from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  useDatabaseContext,
  useTargetSetting,
} from '@genshin-optimizer/zzz/db-ui'
import { TagDisplay } from '@genshin-optimizer/zzz/formula-ui'
import { StatDisplay } from '@genshin-optimizer/zzz/ui/character'
import CheckBoxIcon from '@mui/icons-material/CheckBox'
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank'
import { IconButton, Stack, Typography } from '@mui/material'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { AfterShockToggleButton } from './AfterShockToggleButton'
import { DmgTypeDropdown } from './DmgTypeDropdown'
import { StatAttributeDropdown, ValueTypeDropdown } from './StatDropdowns'
import {
  AddStatDropdown,
  createStatRowKey,
  StatEditorRow,
} from './StatEditorControls'

export function BonusStatsSection() {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const { key: characterKey } = useCharacterContext()!
  const rowKey = createStatRowKey()
  const bonusStats = useTargetSetting(characterKey, 'bonusStats')
  const charMetaDesc = useDataManagerBase(
    database.charMeta,
    characterKey
  )?.description
  function setStat(
    tag: BonusStatTag,
    value: number | null,
    disabled: boolean,
    index?: number
  ) {
    database.teams.setBonusStat(characterKey, tag, value, disabled, index)
  }

  return (
    <Stack spacing={1}>
      {bonusStats.map(({ tag, value, disabled }, i) => (
        <BonusStatDisplay
          key={rowKey(tag.q)}
          tag={tag}
          value={value}
          disabled={disabled}
          setValue={(value) => setStat(tag, value, disabled, i)}
          onDelete={() => setStat(tag, null, disabled, i)}
          setTag={(tag) => setStat(tag, value, disabled, i)}
          toggleDisabled={() => setStat(tag, value, !disabled, i)}
        />
      ))}
      <AddStatDropdown
        title="Add bonus stat"
        keys={bonusStatKeys}
        onSelect={(q) => setStat({ q, qt: 'combat' }, 0, false)}
      >
        {(key) => <StatDisplay statKey={key as StatKey} showPercent />}
      </AddStatDropdown>
      <TextFieldLazy
        label={t('bonusStatsNotesLabel')}
        placeholder={t('bonusStatsNotes')}
        slotProps={{ inputLabel: { shrink: true } }}
        value={charMetaDesc}
        onChange={(description) =>
          database.charMeta.set(characterKey, { description })
        }
        multiline
        minRows={3}
        fullWidth
      />
    </Stack>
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
  return (
    <StatEditorRow
      stat={tag.q}
      value={value}
      onChange={setValue}
      deleteLabel="Delete Bonus Stat"
      onDelete={onDelete}
      disabled={disabled}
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
      <ValueTypeDropdown
        keys={bonusStatQtKeys}
        stat={statKeyTextMap[tag.q] ?? tag.q}
        qt={tag.qt}
        onChange={(qt) => setTag({ ...tag, qt })}
      />
      {bonusStatsWithAttribute.includes(tag.q) && (
        <StatAttributeDropdown
          tag={tag}
          keys={allAttributeAnomalyKeys}
          onChange={setTag}
        />
      )}
      {bonusStatsWithDamageType1.includes(tag.q) && (
        <DmgTypeDropdown
          dmgType={tag.damageType1}
          keys={bonusStatDamageTypes}
          setDmgType={(dmgType) => {
            const { damageType1, ...rest } = tag
            setTag(dmgType ? { ...rest, damageType1: dmgType } : rest)
          }}
        />
      )}
      {bonusStatsWithDamageType2.includes(tag.q) && (
        <AfterShockToggleButton
          isAftershock={tag.damageType2 === 'aftershock'}
          setAftershock={(aftershock) => {
            const { damageType2, ...rest } = tag
            setTag(aftershock ? { ...rest, damageType2: 'aftershock' } : rest)
          }}
        />
      )}
    </StatEditorRow>
  )
}
