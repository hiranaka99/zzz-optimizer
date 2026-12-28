import { DropdownButton, ImgIcon } from '@genshin-optimizer/common/ui'
import { range } from '@genshin-optimizer/common/util'
import { commonDefIcon } from '@genshin-optimizer/zzz/assets/common'
import {
  coreByLevel,
  type SkillKey,
  skillByLevel,
} from '@genshin-optimizer/zzz/consts'
import {
  useCharacterContext,
  useDatabaseContext,
} from '@genshin-optimizer/zzz/db-ui'
import { MenuItem } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { CoreTooltip, SkillTooltip } from '../GameTooltip'

export function SkillDropdown({ skillKey }: { skillKey: SkillKey | 'core' }) {
  const { database } = useDatabaseContext()
  const { t } = useTranslation('page_characters')
  const character = useCharacterContext()!
  const level = character[skillKey]
  const levels =
    skillKey === 'core'
      ? range(0, coreByLevel(character.level))
      : range(1, skillByLevel(character.level))
  const dropdown = (
    <DropdownButton
      focusMenu
      fullWidth
      title={t(skillKey, { level })}
      color="primary"
      sx={{ minHeight: 44 }}
      startIcon={<ImgIcon src={commonDefIcon(skillKey)} size={1.75} />}
    >
      {levels.map((i) => (
        <MenuItem
          key={i}
          selected={level === i}
          disabled={level === i}
          onClick={() => database.chars.set(character.key, { [skillKey]: i })}
        >
          {t(skillKey, { level: i })}
        </MenuItem>
      ))}
    </DropdownButton>
  )
  return skillKey === 'core' ? (
    <CoreTooltip characterKey={character.key} core={level}>
      {dropdown}
    </CoreTooltip>
  ) : (
    <SkillTooltip
      characterKey={character.key}
      skillKey={skillKey}
      level={level}
    >
      {dropdown}
    </SkillTooltip>
  )
}
