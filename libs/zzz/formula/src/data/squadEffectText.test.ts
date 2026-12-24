import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  allDiscSetKeys,
  allWengineKeys,
  type DiscSetKey,
  type WengineKey,
} from '@genshin-optimizer/zzz/consts'
import { data } from '.'

/** The in-game text (ZZZ 3.4), as the app shows it */
const readText = (file: string) =>
  JSON.parse(
    readFileSync(
      join(
        __dirname,
        '../../../dm-localization/assets/locales/en',
        `${file}_gen.json`
      ),
      'utf8'
    )
  )

const effectTexts: [DiscSetKey | WengineKey, string][] = [
  ...allDiscSetKeys.map((key): [DiscSetKey, string] => {
    const { desc2, desc4 } = readText(`disc_${key}`)
    return [key, `${desc2} ${desc4}`]
  }),
  ...allWengineKeys.map((key): [WengineKey, string] => [
    key,
    readText(`wengine_${key}`).phaseDescs.join(' '),
  ]),
]

const squadGear = effectTexts
  .filter(([, text]) => /all squad members|all units|whole squad/i.test(text))
  .map(([key]) => key)

/** The sheets that give a stat to more than the wearer, or to the enemy */
const sheetsWithSquadEffect = new Set(
  data
    .filter(
      ({ tag: { et, qt } }) =>
        ['teamBuff', 'notOwnBuff', 'enemyDeBuff'].includes(et ?? '') &&
        // Where a buff is listed doesn't say who gets it
        qt !== 'listing'
    )
    .map(({ tag }) => tag.sheet)
)

it('gives a squad or enemy effect to all gear whose text says so', () => {
  // The texts were found and read
  expect(squadGear).toEqual(
    expect.arrayContaining(['ProtoPunk', 'UnfetteredGameBall', 'WeepingCradle'])
  )
  expect(squadGear.filter((key) => !sheetsWithSquadEffect.has(key))).toEqual([])
})
