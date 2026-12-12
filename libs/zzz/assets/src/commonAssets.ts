import type {
  FactionKey,
  Raritykey,
  SpecialtyKey,
} from '@genshin-optimizer/zzz/consts'
import commonImages from './common'
import faction from './common/faction'
import mindscape from './common/mindscape'
import rarity from './common/rarity'
import skill from './common/skill'
import specialty from './common/specialty'

type CommonImagesKey = 'discDrive'

export function specialtyDefIcon(profKey: SpecialtyKey) {
  return profKey ? specialty[profKey] : ''
}

export function rarityDefIcon(rarityKey: Raritykey) {
  return rarityKey ? rarity[rarityKey] : ''
}

export function factionDefIcon(factionKey: FactionKey) {
  return factionKey ? faction[factionKey] : ''
}

export function commonDefIcon(key: keyof typeof skill) {
  return key ? skill[key] : ''
}

export function commonDefImages(key: CommonImagesKey) {
  return key ? commonImages[key] : ''
}

export function mindscapeDefIcon(ms: 1 | 2 | 3 | 4 | 5 | 6) {
  return ms ? mindscape[`m${ms}`] : ''
}
