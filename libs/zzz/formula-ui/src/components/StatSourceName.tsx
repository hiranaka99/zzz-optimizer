import type { TraceSource } from '@genshin-optimizer/game-opt/engine'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { isDiscSetKey, isWengineKey } from '@genshin-optimizer/zzz/consts'
import type { Tag } from '@genshin-optimizer/zzz/formula'
import { isMember } from '@genshin-optimizer/zzz/formula'
import { CharacterName } from '@genshin-optimizer/zzz/ui/character'
import { DiscSetName } from '@genshin-optimizer/zzz/ui/disc'
import { WengineName } from '@genshin-optimizer/zzz/ui/wengine'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'

/** Where part of a stat comes from, and the member it belongs to if unclear. */
export function StatSourceName({ source }: { source: TraceSource }) {
  const { src } = useContext(TagContext)
  const { member, entry } = source
  const namesMember =
    member &&
    isMember(member) &&
    // A member's own sheet already carries their name.
    member !== entry.tag.sheet &&
    // The enemy belongs to nobody, so its debuffs always say who applies them.
    (member !== src || entry.tag.et === 'enemyDeBuff')
  return (
    <>
      <SheetName tag={entry.tag as Tag} />
      {namesMember && <MemberName member={member} />}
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
  }
  switch (sheet) {
    // Main stats and substats, already added together
    case 'dyn':
      return t('statSources.discStats')
    case 'anomaly':
      return t('statSources.anomaly')
    case 'agg':
      if (qt === 'base') return t('statSources.base')
  }
  return t('statSources.other')
}
