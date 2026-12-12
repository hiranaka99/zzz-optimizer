import {
  commonDefIcon,
  discDefIcon,
  mindscapeDefIcon,
  wengineAsset,
} from '@genshin-optimizer/zzz/assets'
import type {
  CharacterKey,
  DiscSetKey,
  SkillKey,
  WengineKey,
} from '@genshin-optimizer/zzz/consts'
import { Translate } from '@genshin-optimizer/zzz/i18n/translate'
import type { SxProps, Theme, TooltipProps } from '@mui/material'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { DiscSet2p, DiscSet4p, DiscSetName } from '../Disc/DiscTrans'
import {
  WengineName,
  WengineRefineDesc,
  WengineRefineName,
} from '../Wengine/WengineTrans'
import {
  GameTooltip,
  GameTooltipFlavor,
  GameTooltipHeader,
  GameTooltipSection,
} from './GameTooltip'

type TooltipWrapperProps = {
  children: ReactNode
  placement?: TooltipProps['placement']
  sx?: SxProps<Theme>
}

type MindscapeLevel = 1 | 2 | 3 | 4 | 5 | 6

// Each tooltip is a wrapper plus a separate *Content component, so the
// content's translation namespaces only load once the tooltip opens.

export function MindscapeTooltip({
  characterKey,
  mindscape,
  ...wrapperProps
}: TooltipWrapperProps & {
  characterKey: CharacterKey
  mindscape: MindscapeLevel
}) {
  return (
    <GameTooltip
      {...wrapperProps}
      title={
        <MindscapeTooltipContent
          characterKey={characterKey}
          mindscape={mindscape}
        />
      }
    />
  )
}

function MindscapeTooltipContent({
  characterKey,
  mindscape,
}: {
  characterKey: CharacterKey
  mindscape: MindscapeLevel
}) {
  const { t } = useTranslation('page_characters')
  const ns = `char_${characterKey}_gen`
  return (
    <>
      <GameTooltipHeader
        icon={mindscapeDefIcon(mindscape)}
        title={<Translate ns={ns} key18={`mindscapes.${mindscape}.name`} />}
        meta={t('mindscape', { level: mindscape })}
      />
      <GameTooltipSection>
        <Translate ns={ns} key18={`mindscapes.${mindscape}.desc`} />
      </GameTooltipSection>
      <GameTooltipFlavor>
        <Translate ns={ns} key18={`mindscapes.${mindscape}.flavor`} />
      </GameTooltipFlavor>
    </>
  )
}

/** Every move under one skill tab (Basic Attack, Dodge, ...), as in-game */
export function SkillTooltip({
  characterKey,
  skillKey,
  level,
  ...wrapperProps
}: TooltipWrapperProps & {
  characterKey: CharacterKey
  skillKey: SkillKey
  level?: number
}) {
  return (
    <GameTooltip
      {...wrapperProps}
      title={
        <SkillTooltipContent
          characterKey={characterKey}
          skillKey={skillKey}
          level={level}
        />
      }
    />
  )
}

function SkillTooltipContent({
  characterKey,
  skillKey,
  level,
}: {
  characterKey: CharacterKey
  skillKey: SkillKey
  level?: number
}) {
  const ns = `char_${characterKey}_gen`
  const { t } = useTranslation(['sheet', 'page_characters', ns])
  const abilities = t(`${ns}:${skillKey}`, { returnObjects: true })
  const abilityKeys =
    abilities && typeof abilities === 'object' ? Object.keys(abilities) : []
  return (
    <>
      <GameTooltipHeader
        icon={commonDefIcon(skillKey)}
        title={t(`sheet:skills.${skillKey}`)}
        meta={
          level !== undefined
            ? t('page_characters:charLevel', { level })
            : undefined
        }
      />
      {abilityKeys.map((abilityKey) => (
        <GameTooltipSection
          key={abilityKey}
          heading={
            <Translate ns={ns} key18={`${skillKey}.${abilityKey}.name`} />
          }
        >
          <Translate ns={ns} key18={`${skillKey}.${abilityKey}.desc`} />
        </GameTooltipSection>
      ))}
    </>
  )
}

/** Core Passive at the given Core level, plus the Additional Ability */
export function CoreTooltip({
  characterKey,
  core,
  ...wrapperProps
}: TooltipWrapperProps & {
  characterKey: CharacterKey
  core: number
}) {
  return (
    <GameTooltip
      {...wrapperProps}
      title={<CoreTooltipContent characterKey={characterKey} core={core} />}
    />
  )
}

function CoreTooltipContent({
  characterKey,
  core,
}: {
  characterKey: CharacterKey
  core: number
}) {
  const { t } = useTranslation(['sheet', 'page_characters'])
  const ns = `char_${characterKey}_gen`
  return (
    <>
      <GameTooltipHeader
        icon={commonDefIcon('core')}
        title={t('sheet:skills.core')}
        meta={t('page_characters:charLevel', { level: core })}
      />
      <GameTooltipSection heading={<Translate ns={ns} key18="core.name" />}>
        <Translate ns={ns} key18={`core.desc.${core}`} />
      </GameTooltipSection>
      <GameTooltipSection heading={<Translate ns={ns} key18="ability.name" />}>
        <Translate ns={ns} key18="ability.desc" />
      </GameTooltipSection>
    </>
  )
}

/** W-Engine effect at the given Phase, with the item's own description */
export function WengineTooltip({
  wengineKey,
  phase,
  ...wrapperProps
}: TooltipWrapperProps & {
  wengineKey: WengineKey
  phase: number
}) {
  return (
    <GameTooltip
      {...wrapperProps}
      title={<WengineTooltipContent wengineKey={wengineKey} phase={phase} />}
    />
  )
}

function WengineTooltipContent({
  wengineKey,
  phase,
}: {
  wengineKey: WengineKey
  phase: number
}) {
  const { t } = useTranslation('ui')
  return (
    <>
      <GameTooltipHeader
        icon={wengineAsset(wengineKey, 'icon')}
        title={<WengineName wKey={wengineKey} />}
        meta={t('phase', { value: phase })}
      />
      <GameTooltipSection heading={<WengineRefineName wKey={wengineKey} />}>
        <WengineRefineDesc wKey={wengineKey} phase={phase} />
      </GameTooltipSection>
      <GameTooltipFlavor>
        <Translate ns={`wengine_${wengineKey}_gen`} key18="desc3" />
      </GameTooltipFlavor>
    </>
  )
}

/**
 * 2-piece and 4-piece bonuses of a Disc set. With `pieces`, bonuses that
 * aren't active at that piece count are greyed out.
 */
export function DiscSetTooltip({
  setKey,
  pieces,
  ...wrapperProps
}: TooltipWrapperProps & {
  setKey: DiscSetKey
  pieces?: number
}) {
  return (
    <GameTooltip
      {...wrapperProps}
      title={<DiscSetTooltipContent setKey={setKey} pieces={pieces} />}
    />
  )
}

function DiscSetTooltipContent({
  setKey,
  pieces,
}: {
  setKey: DiscSetKey
  pieces?: number
}) {
  const { t } = useTranslation('disc')
  return (
    <>
      <GameTooltipHeader
        icon={discDefIcon(setKey)}
        title={<DiscSetName setKey={setKey} />}
      />
      <GameTooltipSection
        heading={t('setEffectNum', { setNum: 2 })}
        inactive={pieces !== undefined && pieces < 2}
      >
        <DiscSet2p setKey={setKey} />
      </GameTooltipSection>
      <GameTooltipSection
        heading={t('setEffectNum', { setNum: 4 })}
        inactive={pieces !== undefined && pieces < 4}
      >
        <DiscSet4p setKey={setKey} />
      </GameTooltipSection>
    </>
  )
}
