import { readdirSync } from 'node:fs'
import { HAKUSHIN_PATH } from '../../consts'
import { cached, readHakushinJSON } from '../../util'

/** As the data spells them. It has none for Lumiflux. */
export const monsterElements = [
  'Physical',
  'Fire',
  'Ice',
  'Electric',
  'Ether',
  'Wind',
] as const
type MonsterElement = (typeof monsterElements)[number]

/** RES and ratios are in 1/10,000. */
export type MonsterStats = {
  Defence: number
  StunDamageTakenRatio: number
} & Record<`${MonsterElement}${'DamageRes' | 'StunRes' | 'BuildupRes'}`, number>

type MonsterRawData = {
  Id: number
  Name: string
  MonsterInfo: Record<
    string,
    {
      Tag: string[] | null
      /** Some variants lack stats, or those of an element. */
      Stats?: Partial<MonsterStats>
      Curves?: { Defence?: { Curve: number[]; Ratio: number } }
    }
  >
}

/**
 * Reads the folder instead of `monster.json`, which leaves out some monsters
 * that have a file.
 */
export const getMonstersDetailedJSONData = cached(() =>
  readdirSync(`${HAKUSHIN_PATH}/monster`)
    .map(
      (file) =>
        JSON.parse(readHakushinJSON(`monster/${file}`)) as MonsterRawData
    )
    .sort((a, b) => a.Id - b.Id)
)
