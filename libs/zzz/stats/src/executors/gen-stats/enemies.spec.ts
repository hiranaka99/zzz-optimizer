import { readFileSync } from 'node:fs'
import { getAllEnemies, getEnemy } from '../../enemies'
import { getEnemyTable, serializeEnemyTable } from './src/enemyData'

// ZZZ 3.4, HakushinData c89ce79 monster/30042.json, variant 31353:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/monster/30042.json
const thrall = { monsterId: 30042, variantId: 31353 }
const names = () => getAllEnemies().map(({ name }) => name)

describe('Enemy table', () => {
  it('gives the values of the example boss', () => {
    const res = { physical: -20, ice: -20, wind: -20, electric: 20 }
    expect(getEnemy(thrall)).toMatchObject({
      ...thrall,
      name: 'Ye Shiyuan the Thrall',
      boss: true,
      values: {
        def: 953,
        stunMultiplier: 200,
        res_: { ...res, electric: 40, fire: 0, ether: 0 },
        dazeRes_: { ...res, fire: 0, ether: 0 },
        anomBuildupRes_: { ...res, fire: 0, ether: 0 },
      },
    })
  })

  // HakushinData c89ce79 monster/20007.json, Stats.Defence 54. The level curve
  // is 11.84 at 50 and 15.88 from 60, see defAt.
  it('calculates DEF for the level of the fight', () => {
    const def = (level?: number) =>
      getEnemy({ monsterId: 20007, variantId: 11454 }, level)?.values.def
    expect(def(50)).toBe(639)
    expect(def(60)).toBe(858)
    expect(def(82)).toBe(858)
    expect(def()).toBe(858)
  })

  it('tells apart the names that share a variant ID', () => {
    const name = (monsterId: number) =>
      getEnemy({ monsterId, variantId: 31682 })?.name
    expect(name(20022)).toBe('Hornet')
    expect(name(10040)).toBe('Metamorphosed - Hornet')
  })

  it('does not know an enemy that the data lacks', () => {
    expect(getEnemy({ monsterId: 30042, variantId: 1 })).toBeUndefined()
    expect(getEnemy({ monsterId: 1, variantId: 31353 })).toBeUndefined()
  })

  it('lists each name once and variants with equal values as one choice', () => {
    expect(new Set(names()).size).toBe(names().length)
    const listed = getAllEnemies().find(
      ({ name }) => name === 'Ye Shiyuan the Thrall'
    )!
    expect(listed.boss).toBe(true)
    // 31351 and 31353 differ in nothing that the table holds.
    expect(listed.choices).toHaveLength(1)
    expect(listed.choices[0].key).toBe(getEnemy(thrall)!.key)
    // HakushinData c89ce79 monster/30001.json: "Thanatos" has a
    // different RES or DEF in each of its four variants.
    const thanatos = getAllEnemies().find(({ name }) => name === 'Thanatos')!
    expect(
      new Set(thanatos.choices.map(({ values }) => JSON.stringify(values))).size
    ).toBe(4)
  })

  // HakushinData c89ce79, Tag in monster/<id>.json.
  it.each([
    ['Notorious - Hati', 'only Boss', true],
    ['Kusarikku', 'only MainStoryBoss', true],
    ['Dead End Butcher', 'only MainStoryBoss', true],
    ['Wandering Hunter', 'MainStoryBoss and EtherBarrierBoss', true],
    ['Sanguine Sweeper', 'only MainStoryBoss', true],
    ['Flame Cantor', 'Bookemon_Boss, of the board game', false],
    ['Heavy Striker', 'none of them', false],
  ])('groups %s by its tags: %s', (name, _, boss) => {
    expect(getAllEnemies().find((enemy) => enemy.name === name)!.boss).toBe(
      boss
    )
  })

  it('resolves every listed choice to itself', () => {
    for (const { choices } of getAllEnemies())
      for (const choice of choices) expect(getEnemy(choice)).toEqual(choice)
  })

  it('leaves out and reports incomplete variants and placeholder names', () => {
    const { leftOut } = getEnemyTable()
    // The data has no stats for the first two, no Wind values for Huskron and
    // 0 DEF for a Tyrfing of the turn-based board game.
    expect(leftOut).toEqual(
      expect.arrayContaining(
        [
          [200062, 31241],
          [200062, 31242],
          [930172, 31074],
          [930172, 31075],
          [10000, 41011],
        ].map(([monsterId, variantId]) =>
          expect.objectContaining({
            monsterId,
            variantId,
            reason: 'incomplete values',
          })
        )
      )
    )
    expect(leftOut).toContainEqual({
      monsterId: 29999,
      variantId: 11114,
      name: 'Random Enemy Card',
      reason: 'placeholder name',
    })
    expect(names()).not.toContain('Random Enemy Card')
    expect(names().filter((name) => name.includes('_'))).toEqual([])
    expect(getEnemy({ monsterId: 930172, variantId: 31074 })).toBeUndefined()
  })

  it('matches the committed table', () => {
    const file = `${process.env['NX_WORKSPACE_ROOT']}/libs/zzz/stats/src/enemies_gen.json`
    expect(serializeEnemyTable(getEnemyTable().table)).toBe(
      readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
    )
  })
})
