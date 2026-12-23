import { ImgIcon } from '@genshin-optimizer/common/ui'
import { shouldShowDevComponents } from '@genshin-optimizer/common/util'
import type { Read } from '@genshin-optimizer/game-opt/engine'
import { useSetDebugTarget } from '@genshin-optimizer/game-opt/formula-ui'
import { commonDefIcon } from '@genshin-optimizer/zzz/assets/common'
import {
  type CharacterKey,
  elementalData,
  isSkillKey,
} from '@genshin-optimizer/zzz/consts'
import type {
  Calculator,
  FormulaRef,
  Tag,
} from '@genshin-optimizer/zzz/formula'
import {
  isGenericDmgInstName,
  isMember,
  lookupFormulaRef,
} from '@genshin-optimizer/zzz/formula'
import HelpIcon from '@mui/icons-material/Help'
import { Box, Typography, useTheme } from '@mui/material'
import { memo, useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { isAbilityFormulaTag } from './abilityTag'
import { withLiveAttribute } from './catalogListing'
import { abilityLabelParts } from './char/abilityFormulaLabels'
import type { TalentSheetElementKey } from './char/consts'
import { damageTypeKeysMap, getVariant } from './char/util'
import { TagTitle } from './components/TagTitle'
import {
  dynamicAttribute,
  hasDynamicAttribute,
  useDynamicAttribute,
} from './hooks/useDynamicAttribute'
import type { useOptCategoryCollapse } from './hooks/useOptCategoryCollapse'
import {
  OptCollapsibleSectionHeader,
  skillSectionFlatIconKey,
  talentSheetElementIcon,
  talentSheetElementLabel,
} from './optPanelSections'
import { readTeamSheets } from './teamSheets'
import { st } from './util'

export const OptTargetSelectedLabel = memo(function OptTargetSelectedLabel({
  formulaRef,
  attribute,
  inline = false,
}: {
  formulaRef: FormulaRef
  /** The live target's attribute, for hits whose attribute depends on the member */
  attribute?: Tag['attribute']
  inline?: boolean
}) {
  const looked = lookupFormulaRef(formulaRef)
  if (!looked) return null
  const tag = withLiveAttribute(looked, attribute)
  if (isAbilityFormulaTag(tag)) {
    return <AbilityOptTargetLabel tag={tag} inline={inline} />
  }
  // A saved target can be displayed outside its team's calculator provider.
  if (isMember(formulaRef.sheet) && !isGenericDmgInstName(formulaRef.name))
    readTeamSheets([formulaRef.sheet], [])
  return <TagTitle tag={tag} />
})

function secondaryDamageType(tag: Tag) {
  return tag.damageType2 && tag.damageType2 in damageTypeKeysMap
    ? damageTypeKeysMap[tag.damageType2 as keyof typeof damageTypeKeysMap]
    : null
}

/** The picker already has the team's sheets. Share translation and
 * attribute subscriptions across hits and keep authored titles for non-ability rows. */
export function useTargetOptionLabel(key: CharacterKey, calc?: Calculator) {
  // Resolves the ability names that `abilityLabelParts` reads
  useTranslation(`char_${key}_gen`)
  const { palette } = useTheme()
  const dynamic = useMemo(
    () => (calc ? dynamicAttribute(key, calc) : undefined),
    [key, calc]
  )
  return useCallback(
    (ref: FormulaRef, live?: Tag['attribute']) => {
      const looked = lookupFormulaRef(ref)
      if (!looked) return null
      const tag = withLiveAttribute(looked, live)
      const parts = abilityLabelParts(tag, true)
      if (!parts) return <TagTitle tag={tag} />
      const attribute =
        tag.sheet === key && hasDynamicAttribute(tag) ? dynamic : undefined
      const variant = attribute ?? getVariant(tag)
      // The picker's headings name the skill
      const details = [
        attribute && elementalData[attribute],
        secondaryDamageType(tag),
      ]
        .filter(Boolean)
        .join(' · ')
      return (
        <>
          <ImgIcon src={commonDefIcon(`${parts.skill}Flat`)} size={1.25} />
          <span style={{ color: variant && palette[variant].main }}>
            {parts.name}
            {parts.hitLabel && (
              <>
                {' · '}
                <strong>{parts.hitLabel}</strong>
              </>
            )}
            {details && <small>{details}</small>}
          </span>
        </>
      )
    },
    [key, dynamic, palette]
  )
}

function AbilityOptTargetLabel({
  tag,
  inline = false,
}: {
  tag: Tag
  /** Single-line layout for compact button titles. */
  inline?: boolean
}) {
  // A saved target can render before its character sheet loads the ability names.
  useTranslation(`char_${tag.sheet}_gen`)
  const dynamic = useDynamicAttribute(tag)
  const parts = abilityLabelParts(tag)
  if (!parts) {
    console.error(
      '[zzz-formula-ui] AbilityOptTargetLabel: tag missing ability identity',
      { tag }
    )
    return null
  }

  const variant = dynamic ?? getVariant(tag)
  const { skill, name: abilityName } = parts
  const skillName = (
    <>
      {dynamic && `${elementalData[dynamic]} · `}
      {st(`skills.${skill}`)}
    </>
  )
  const hitLabel = parts.hitLabel ?? null
  const damageType2Label = secondaryDamageType(tag)
  const iconSize = inline ? 1.1 : 1.25
  const colorSx = variant ? { color: `${variant}.main` } : undefined

  if (inline) {
    return (
      <Box
        sx={{
          display: 'inline-flex',
          gap: 0.75,
          alignItems: 'center',
          minWidth: 0,
          overflow: 'hidden',
          ...colorSx,
        }}
      >
        <ImgIcon src={commonDefIcon(`${skill}Flat`)} size={iconSize} />
        <Typography
          component="span"
          variant="body2"
          sx={{
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: { sm: 'nowrap' },
            // Phones have room for two short lines, but not for the category
            display: { xs: '-webkit-box', sm: 'block' },
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
          }}
        >
          {abilityName}
          <Typography
            component="span"
            variant="body2"
            sx={{
              display: { xs: 'none', sm: 'inline' },
              color: 'text.secondary',
            }}
          >
            {' · '}
            {skillName}
          </Typography>
        </Typography>
        {(hitLabel || damageType2Label) && (
          <Typography
            component="span"
            variant="body2"
            sx={{
              flexShrink: 0,
              maxWidth: '65%',
              whiteSpace: 'normal',
              overflowWrap: 'anywhere',
              color: 'text.primary',
            }}
          >
            {' '}
            {[hitLabel, damageType2Label].filter(Boolean).join(' · ')}
          </Typography>
        )}
      </Box>
    )
  }

  return (
    <Box
      sx={{
        display: 'flex',
        gap: 1,
        alignItems: 'center',
        minWidth: 0,
        ...colorSx,
      }}
    >
      <ImgIcon src={commonDefIcon(`${skill}Flat`)} size={iconSize} />
      <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <Typography
          component="span"
          variant="body2"
          sx={{ overflowWrap: 'anywhere' }}
        >
          {abilityName}
        </Typography>
        <Typography
          component="span"
          variant="caption"
          sx={{
            color: 'text.secondary',
            overflowWrap: 'anywhere',
          }}
        >
          {skillName}
          {hitLabel && ` · ${hitLabel}`}
          {damageType2Label && ` · ${damageType2Label}`}
        </Typography>
      </Box>
    </Box>
  )
}

export function OptTargetCategorySectionHeader({
  category,
  collapse,
}: {
  collapse: ReturnType<typeof useOptCategoryCollapse>
  category: TalentSheetElementKey
}) {
  const headerContent = isSkillKey(category) ? (
    <OptTargetSkillSectionHeaderContent skill={category} />
  ) : (
    <OptTalentSheetSectionHeaderContent sheetKey={category} />
  )

  return (
    <OptCollapsibleSectionHeader sectionKey={category} collapse={collapse}>
      {headerContent}
    </OptCollapsibleSectionHeader>
  )
}

function OptTargetSkillSectionHeaderContent({ skill }: { skill: string }) {
  return (
    <>
      <ImgIcon
        src={commonDefIcon(
          skillSectionFlatIconKey(skill) as Parameters<typeof commonDefIcon>[0]
        )}
        size={1.25}
      />
      {st(`skills.${skill}`)}
    </>
  )
}

function OptTalentSheetSectionHeaderContent({
  sheetKey,
}: {
  sheetKey: string
}) {
  const icon = talentSheetElementIcon(sheetKey)
  return (
    <>
      {icon && <ImgIcon src={icon} size={1.25} />}
      {talentSheetElementLabel(sheetKey)}
    </>
  )
}

/** Dev help icon: opens `DebugReadModal` for the current optimization target. */
export function OptTargetDebugHelp({
  tag,
  calcRead,
}: {
  tag: Tag
  calcRead?: Read<Tag>
}) {
  const setDebugTarget = useSetDebugTarget()

  if (!shouldShowDevComponents || !calcRead) return null

  return (
    <HelpIcon
      fontSize="small"
      aria-label="Debug optimization target formula"
      onClick={(e) => {
        e.stopPropagation()
        setDebugTarget?.(calcRead, tag)
      }}
      sx={{ flexShrink: 0, cursor: 'pointer' }}
    />
  )
}
