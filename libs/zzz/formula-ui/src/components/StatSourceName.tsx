import type {
  Calculator,
  TraceSource,
} from '@genshin-optimizer/game-opt/engine'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import type { Conditional } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  allSkillKeys,
  isBangbooKey,
  isDiscSetKey,
  isWengineKey,
} from '@genshin-optimizer/zzz/consts'
import type { Tag } from '@genshin-optimizer/zzz/formula'
import {
  coreSkillStats,
  isMember,
  type Member,
  reader,
  registeredBuffName,
} from '@genshin-optimizer/zzz/formula'
import { BangbooName } from '@genshin-optimizer/zzz/ui/bangboo'
import { CharacterName } from '@genshin-optimizer/zzz/ui/character'
import { DiscSetName } from '@genshin-optimizer/zzz/ui/disc'
import { WengineName } from '@genshin-optimizer/zzz/ui/wengine'
import { Box, Skeleton } from '@mui/material'
import { Fragment, type ReactNode, Suspense, useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { type BuffOnSheet, readBuffOnSheet } from '../buffOnSheet'
import { Set2Display, Set4Display } from '../disc/components/SetDisplay'
import { useZzzCalcContext } from '../hooks/useZzzCalcContext'
import { trans } from '../sheetTranslate'
import { isTagTitleElement, TagTitle } from './TagTitle'

/**
 * Where part of a stat comes from, the way its sheet names it: the sheet, the
 * place on it and the buff's label, and the teammate it belongs to, if any.
 */
export function StatSourceName({ source }: { source: TraceSource }) {
  return (
    // The sheet and its text can still be loading.
    <Suspense fallback={<Skeleton width={160} />}>
      <SourceName source={source} />
    </Suspense>
  )
}

function SourceName({ source }: { source: TraceSource }) {
  const { src } = useContext(TagContext)
  const { entry } = source
  const tag = entry.tag as Tag
  const { sheet } = tag
  // A buff on an Agent's sheet is always theirs, even one that every squad
  // member reads as their own, like the bonuses of `abloomSource`.
  const member = sheet && isMember(sheet) ? sheet : source.member
  const name = registeredBuffName({ tag, value: entry.value })
  const buff = sheet && name ? readBuffOnSheet(sheet, name) : undefined
  const place = name && placeOnSheet(tag, name, buff)
  const namesMember =
    member &&
    isMember(member) &&
    // A member's own sheet already carries their name.
    member !== sheet &&
    // The enemy belongs to nobody, so its debuffs always say who applies them.
    (member !== src || tag.et === 'enemyDeBuff')
  return (
    <>
      <SheetName tag={tag} />
      {place && <> · {place}</>}
      {namesMember && <MemberName member={member} />}
      {name && <BuffLabel tag={tag} name={name} buff={buff} member={member} />}
    </>
  )
}

export function MemberName({ member }: { member: CharacterKey }) {
  return (
    <>
      {' '}
      (<CharacterName characterKey={member} />)
    </>
  )
}

type BuffLabelProps = {
  tag: Tag
  name: string
  buff: BuffOnSheet | undefined
  member: string | undefined
}

/** What tells a buff from the others in its place on the sheet. */
function BuffLabel({ tag, name, buff, member }: BuffLabelProps) {
  const { title, conditional } = buff ?? {}
  // Without a title of its own, a buff goes by the hits it applies to and the
  // setting it is listed under. A title for any hit only repeats the stat.
  const authored = title && !isTagTitleElement(title)
  // So does the type of an Anomaly stat, e.g. "Anomaly CRIT DMG".
  const forSomeHits = [tag.damageType1, tag.damageType2].some(
    (type) => type && !(type === 'anomaly' && tag.q?.startsWith('anom_'))
  )
  const labels: ReactNode[] = authored
    ? [title]
    : [
        forSomeHits && <TagTitle tag={{ ...tag, et: 'display', name }} />,
        conditional && (
          <ConditionalLabel conditional={conditional} member={member} />
        ),
      ].filter(Boolean)
  if (!labels.length) return null
  return (
    <>
      {' '}
      <Box
        component="span"
        sx={{ display: 'block', typography: 'caption', opacity: 0.7 }}
      >
        {labels.map((label, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: at most two, in order
          <Fragment key={i}>
            {!!i && ' · '}
            {label}
          </Fragment>
        ))}
      </Box>
    </>
  )
}

/** Some labels depend on the setting's value, so read it for its owner. */
function ConditionalLabel({
  conditional: { label, metadata },
  member,
}: {
  conditional: Conditional
  member: string | undefined
}) {
  const calc = useZzzCalcContext(typeof label === 'function')
  if (typeof label !== 'function') return label
  if (!calc) return null
  const owned = member ? calc.withTag({ src: member }) : calc
  const { sheet, name } = metadata
  const value = owned.compute(
    reader.withTag({
      et: 'own',
      sheet: sheet as Tag['sheet'],
      qt: 'cond',
      q: name,
    }).max
  ).val
  return label(owned as Calculator, value)
}

function CoreSkillName() {
  return useTranslation('ui').t('statSources.coreSkill')
}

const kitPlace = /^(core|ability|potential|m\d)(?:_|$)/
/** Where on its sheet a buff is. One that no document shows goes by its name. */
function placeOnSheet(
  { sheet }: Tag,
  name: string,
  buff: BuffOnSheet | undefined
): ReactNode {
  if (!sheet) return undefined
  if (name === coreSkillStats) return <CoreSkillName />
  if (isMember(sheet)) return kitPlaceName(sheet, name, buff)
  // Not the stats that every W-Engine has, which it doesn't list as buffs.
  if (isWengineKey(sheet)) return trans('wengine', sheet)[0]('phase')
  if (isBangbooKey(sheet))
    return buff && trans('bangboo', sheet)[0](`${buff.section}.name`)
  if (isDiscSetKey(sheet)) {
    const pieces = buff?.section ?? name.match(/^set(\d)/)?.[1]
    if (pieces === '2') return <Set2Display />
    if (pieces === '4') return <Set4Display />
  }
  return undefined
}

function kitPlaceName(
  key: Member,
  name: string,
  buff: BuffOnSheet | undefined
): ReactNode {
  // Additional Abilities share a section with the Core Passive.
  const section = name.match(kitPlace)?.[1] ?? buff?.section
  const [chg] = trans('char', key)
  switch (section) {
    case undefined:
      return undefined
    case 'core':
    case 'ability':
    case 'potential':
      return chg(`${section}.name`)
  }
  if (section.startsWith('m'))
    return <MindscapeName mindscape={section.slice(1)} />
  if (buff?.abilityKey && allSkillKeys.some((skill) => skill === section))
    return chg(`${section}.${buff.abilityKey}.name`)
  return undefined
}

function MindscapeName({ mindscape }: { mindscape: string }) {
  const { t } = useTranslation('ui')
  return t('statSources.mindscape', { number: mindscape })
}

function SheetName({ tag: { sheet, qt, q, et, preset } }: { tag: Tag }) {
  const { t } = useTranslation('ui')
  // Debuffs are on `enemyDeBuff`, so only settings are entered on the enemy.
  if (et === 'enemy') {
    // The app adds 100% itself. What the player adds to it belongs to a frame.
    if (q === 'unstun_' && !preset) return t('statSources.default')
    return t('statSources.enemySettings')
  }
  if (sheet) {
    if (isMember(sheet)) return <CharacterName characterKey={sheet} />
    if (isWengineKey(sheet)) return <WengineName wKey={sheet} />
    if (isDiscSetKey(sheet)) return <DiscSetName setKey={sheet} />
    if (isBangbooKey(sheet)) return <BangbooName bangbooKey={sheet} />
  }
  switch (sheet) {
    // Main stats and substats, already added together
    case 'dyn':
      return t('statSources.discStats')
    case 'anomaly':
      return t('statSources.anomaly')
    case 'agg':
      // Only what a player sets for a preset is limited to one. The preset is
      // all that tells a custom Base bonus from an Agent's default stats.
      if (preset && et === 'own') return t('statSources.custom')
      if (qt === 'base') return t('statSources.base')
  }
  return t('statSources.other')
}
