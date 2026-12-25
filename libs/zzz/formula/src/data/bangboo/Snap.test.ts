import {
  bangbooTagMapNodeEntries,
  charTagMapNodeEntries,
  conditionalEntries,
  loadFormulaSheets,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '../..'

const members = ['Anby', 'Ben'] as const
const agent = {
  level: 60,
  promotion: 5,
  mindscape: 0,
  potential: 0,
  basic: 0,
  dodge: 0,
  special: 0,
  assist: 0,
  chain: 0,
  core: 0,
}

// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/bangboo/54015.json#L215
it.each([
  [1, 0.028],
  [10, 0.1],
])(
  'raises the DMG of only the Agent with the Superstar status, at Active Skill Lv. %i',
  async (activeSkill, bonus) => {
    await loadFormulaSheets(members, [], ['Snap'])
    const squad = zzzCalculatorWithEntries([
      ...teamData(members),
      ...members.flatMap((key) =>
        withMember(key, ...charTagMapNodeEntries({ ...agent, key }))
      ),
      ...bangbooTagMapNodeEntries({
        key: 'Snap',
        level: 60,
        activeSkill,
        additionalAbility: 5,
      }),
      conditionalEntries('Snap', 'Anby', null)('superstar', 1),
    ])
    const bonusOf = (src: (typeof members)[number]) =>
      squad.withTag({ src, dst: src }).compute(own.final.common_dmg_).val
    expect(bonusOf('Anby')).toBeCloseTo(bonus)
    expect(bonusOf('Ben')).toBe(0)
  }
)
