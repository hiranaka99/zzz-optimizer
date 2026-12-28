import type { AnyNode } from '@genshin-optimizer/pando/engine'
import {
  allBangbooKeys,
  allCharacterKeys,
  allWengineKeys,
  isDiscSetKey,
  isWengineKey,
} from '@genshin-optimizer/zzz/consts'
import { data } from './data'
import { loadFormulaSheets } from './data/runtime'
import { coreSkillStats, isMember } from './data/util'
import { registeredBuffEntryType, registeredBuffName } from './registeredBuff'

it('tells every listed buff from the others on its sheet', async () => {
  await loadFormulaSheets(allCharacterKeys, allWengineKeys, allBangbooKeys)
  const buffs = data.filter(
    ({ tag }) =>
      tag.et === 'display' &&
      // Inputs of a non-stacking buff have no sheet, and never reach a stat.
      tag.sheet &&
      // These are copies, to read all equipment at once.
      tag.sheet !== 'wengine' &&
      tag.sheet !== 'disc'
  )
  expect(buffs.length).toBeGreaterThan(900)
  const mixedUp = buffs.flatMap(({ tag, value }) => {
    const name = registeredBuffName({ tag, value: value as AnyNode })
    return name === tag.name ? [] : [`${tag.sheet} ${tag.name}: ${name}`]
  })
  expect(mixedUp).toEqual([])
})

const unnamed = [
  'Kafka anom_flat_dmg', // Part of her Polarity Disorder hits, not a buff
  'Sunna guaranteedCrit', // Not a stat, so there is nothing to open
]

it('names every buff an Agent’s sheet applies, also one listed another way', async () => {
  await loadFormulaSheets(allCharacterKeys, allWengineKeys)
  const applied = data.filter(
    ({ tag }) =>
      (tag.sheet === 'anomaly' || isMember(tag.sheet!)) &&
      tag.et !== 'display' &&
      (tag.qt === 'combat' || tag.qt === 'dmg' || tag.qt === 'common') &&
      tag.q !== 'count'
  )
  expect(applied.length).toBeGreaterThan(500)
  const missing = applied
    .filter(
      ({ tag, value }) =>
        // Everybody has this hit, see `sunnaCatsGaze.ts`.
        tag.name !== 'catsGaze' &&
        !registeredBuffName({ tag, value: value as AnyNode })
    )
    .map(({ tag }) => `${tag.sheet} ${tag.q}`)
  expect([...new Set(missing)].sort()).toEqual(unnamed)
})

// Gear adds its sheet to every value, so the entries differ from the named ones
it('names every bonus that gear applies per hit type', async () => {
  await loadFormulaSheets(allCharacterKeys, allWengineKeys)
  const applied = data.filter(
    ({ tag }) =>
      (isWengineKey(tag.sheet) || isDiscSetKey(tag.sheet)) &&
      tag.et !== 'display' &&
      (tag.damageType1 || tag.damageType2 || tag.skillType1 || tag.skillType2)
  )
  expect(applied.length).toBeGreaterThan(50)
  const missing = applied
    .filter(
      ({ tag, value }) => !registeredBuffName({ tag, value: value as AnyNode })
    )
    .map(({ tag }) => `${tag.sheet} ${tag.q}`)
  expect([...new Set(missing)]).toEqual([])
})

it('does not name what a sheet does not list', async () => {
  await loadFormulaSheets(['Anby'], ['SteamOven'])
  const names = data
    .filter(
      ({ tag }) =>
        (tag.sheet === 'Anby' || tag.sheet === 'SteamOven') && tag.qt === 'base'
    )
    .map(({ tag, value }) =>
      registeredBuffName({ tag, value: value as AnyNode })
    )
  expect(names.length).toBeGreaterThan(1)
  // The Core Skill also gives base stats, which have a name of their own.
  expect([...new Set(names)]).toEqual([undefined, coreSkillStats])
})

it('reports the applied entry type for every listed gear buff', async () => {
  await loadFormulaSheets([], allWengineKeys)
  const gearBuffs = data.filter(
    ({ tag }) =>
      tag.et === 'display' &&
      tag.qt !== 'stackIn' &&
      (isDiscSetKey(tag.sheet) || isWengineKey(tag.sheet))
  )
  expect(gearBuffs.length).toBeGreaterThan(200)
  const missing = gearBuffs
    .filter(({ tag }) => !registeredBuffEntryType(tag))
    .map(({ tag }) => `${tag.sheet}:${tag.name}`)
  expect(missing).toEqual([])
  const byKey = new Map(
    gearBuffs.map(({ tag }) => [
      `${tag.sheet}:${tag.name}`,
      registeredBuffEntryType(tag),
    ])
  )
  expect(byKey.get('SwingJazz:set4_cond_chain_or_ult')).toBe('teamBuff')
  expect(
    byKey.get('ProtoPunk:set4_cond_def_assist_or_evasive_assist_dmg_')
  ).toBe('teamBuff')
  expect(byKey.get('JoyauDore:passive_anomProf')).toBe('own')
  expect(byKey.get('JoyauDore:cond_anomProf')).toBe('teamBuff')
  expect(byKey.get('CrimsonMoonCasket:cond_common_dmg_')).toBe('notOwnBuff')
  expect(byKey.get('FreedomBlues:ice_anomBuildupRes_')).toBe('enemyDeBuff')
  expect(byKey.get('SpectralGaze:cond_defRed_')).toBe('enemyDeBuff')
})
