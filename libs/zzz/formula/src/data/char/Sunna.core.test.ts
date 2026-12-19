import { ownBuff } from '../util'
import { squad } from './testSquad'

const key = 'Sunna'
const hit = 'BasicAttackMischiefMeteorHammer_0:standardDmg'

// ZZZ 3.4, HakushinData c89ce79 character/1491.json:1569–1653.
// The extra 200 combat ATK is synthetic and must never increase the grant.
it.each([
  [0, 1749, 524.7],
  [0, 1750, 525],
  [0, 1751, 525],
  [6, 3499, 1049.7],
  [6, 3500, 1050],
  [6, 3501, 1050],
])(
  'at Core %i and %i initial ATK, Angelic Chord-ination grants the squad %f ATK',
  (core, atk, grant) => {
    const base = squad([{ key, core }]).initial(key, 'atk')
    const build = (conds?: Record<string, number>) =>
      squad([
        { key: 'Anby' },
        {
          key,
          core,
          conds,
          stats: [
            ownBuff.initial.atk.add(atk - base),
            ownBuff.combat.atk.add(200),
          ],
        },
        { key: 'Ellen' },
      ])
    const off = build()
    const on = build({ angelicChordination: 1 })
    expect(off.final(key, 'atk')).toBeCloseTo(atk + 200)
    expect(on.initial(key, 'atk')).toBeCloseTo(atk)
    for (const member of [key, 'Anby', 'Ellen'] as const) {
      expect(on.final(member, 'atk') - off.final(member, 'atk')).toBeCloseTo(
        grant
      )
    }
  }
)

it('ignores saved placeholder settings for Sunna and her teammate', () => {
  const build = (conds?: Record<string, number>) =>
    squad([{ key, mindscape: 6, conds }, { key: 'Anby' }])
  const plain = build()
  const old = build({
    boolConditional: 1,
    listConditional: 1,
    numConditional: 2,
  })
  expect(old.formula(key, hit)).toBeCloseTo(plain.formula(key, hit))
  expect(old.formula('Anby', 'standardDmgInst')).toBeCloseTo(
    plain.formula('Anby', 'standardDmgInst')
  )
})
