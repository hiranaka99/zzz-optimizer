import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { nameToKey } from '@genshin-optimizer/common/util'
import {
  allCharacterKeys,
  allSkillKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import { getCharactersDetailedJSONData } from '@genshin-optimizer/zzz/dm'
import type { CharacterDatum } from '@genshin-optimizer/zzz/stats/character'
import { workspaceRoot } from '@nx/devkit'
import { dumpChars } from './dumpChars'

type Ability = { name: string; params: string[] }

const shippedStats = (key: CharacterKey): CharacterDatum =>
  JSON.parse(
    readFileSync(
      join(workspaceRoot, `libs/zzz/stats/Data/Characters/${key}.json`),
      'utf8'
    )
  )

const dir = mkdtempSync(join(tmpdir(), 'zzz-locale-'))
beforeAll(() => dumpChars(dir))
afterAll(() => rmSync(dir, { recursive: true }))

function readLocale(charKey: CharacterKey) {
  return JSON.parse(readFileSync(join(dir, `char_${charKey}_gen.json`), 'utf8'))
}

function abilities(charKey: CharacterKey): Record<string, Ability> {
  const locale = readLocale(charKey)
  return Object.assign({}, ...allSkillKeys.map((skill) => locale[skill]))
}

// Rows from 3.4 HakushinData c89ce79, character/<id>.json.
it.each<[CharacterKey, string, string[]]>([
  ['AstraYao', 'Special Attack: "Windchimes & Oaths"', ['Minimum', 'Maximum']],
  // The game leaves this row unnamed, though it divides the skill by 29.
  ['Grace', 'Special Attack: Obstruction Removal - Cycle', ['Per throw']],
  [
    'Norma',
    'EX Special Attack: En-Nah Barrage',
    [
      'Shot',
      'Armor-Piercing Warhead',
      'High-Explosive Warhead',
      'Extended Shot Per Sec',
      'Extended Shot Armor-Piercing Warhead Per Sec',
      'Extended Shot High-Explosive Warhead Per Sec',
    ],
  ],
  [
    'Roxy',
    "EX Special Attack: Don't Catch a Chill",
    ['', 'Whirlwind Per Second'],
  ],
  [
    'Severian',
    'EX Special Attack: Swiftwind Rupture',
    ['Combo Skill', 'Wind Blade Max'],
  ],
  [
    'Yanagi',
    'EX Special Attack: Gekka Ruten',
    ['Thrust Attack', 'Downward Attack'],
  ],
  [
    'Yixuan',
    'EX Special Attack: Ink Manifestation',
    [
      '',
      'Additional on Full Charge',
      'EX Special Attack: Celestial Cloud Blitz - Break Total',
      'EX Special Attack: Qingming Eruption - Break Total',
    ],
  ],
  [
    'YeShunguang',
    'EX Special Attack: Enlightened Mind - Soaring Light',
    ['1 Qingming Sword Force Consumed', '6 Qingming Sword Force Consumed'],
  ],
  // The hit table spells this name with U+FFFD instead of the dash.
  [
    'Corin',
    'Defensive Assist: P—Please Allow Me!',
    ['Light Defensive', 'Heavy Defensive', 'Chain Defensive'],
  ],
])('labels only the hits of %s, %s', (charKey, name, labels) => {
  const { params } = abilities(charKey)[nameToKey(name)]
  expect(params.map((label) => label.trim())).toEqual(labels)
})

it.each(allCharacterKeys)('labels every hit of %s once', (key) => {
  const { skillParams } = shippedStats(key)
  const locale = abilities(key)
  // The three labels of Condensed Cyclone break its one row down.
  for (const [name, hits] of Object.values(skillParams).flatMap((skill) =>
    Object.entries(skill)
  ))
    if (locale[name] && name !== 'CondensedCyclone')
      expect(locale[name].params.length, name).toBe(hits.length)
})

it.each(allCharacterKeys)('has a text for every skill of %s', (key) => {
  const locale = readLocale(key)
  const missing = Object.entries(shippedStats(key).skillParams).flatMap(
    ([skill, abilities]) =>
      Object.keys(abilities).filter((name) => !locale[skill][name]?.name)
  )
  expect(missing).toEqual([])
})

// The game attaches a skill data table to every hit row and to no cost, duration
// or buff row.
it.each(allCharacterKeys)(
  'takes no hit label of %s from a non-hit row',
  (key) => {
    const locale = abilities(key)
    const nonHitLabels: string[] = []
    for (const { Description } of Object.values(
      getCharactersDetailedJSONData()[key].skills
    )) {
      for (const { Name, Param } of Description) {
        const labels = (hit: boolean) =>
          (Param ?? [])
            .filter((row) => !!Object.keys(row.Param ?? {}).length === hit)
            .map((row) => row.Name.replace(/\s*(DMG|Daze) Multiplier/, ''))
        const hitLabels = labels(true)
        nonHitLabels.push(
          ...labels(false).filter(
            (label) =>
              !hitLabels.includes(label) &&
              locale[nameToKey(Name)]?.params.some((p) => p.trim() === label)
          )
        )
      }
    }
    expect(nonHitLabels).toEqual([])
  }
)
