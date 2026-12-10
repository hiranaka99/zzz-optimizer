import type { CharacterKey } from '@genshin-optimizer/zzz/consts'

export type IncompleteCharSheet = {
  /** What is missing or unverified, shown with the warning on the optimize page */
  note: string
  /** Tracking issues on hiranaka99/zzz-optimizer. Empty: no issue filed yet */
  issues: number[]
}

// TODO: translation
export const incompleteSheetLabel = 'Incomplete implementation'

export const incompleteSheetIssueUrl = (issue: number) =>
  `https://github.com/hiranaka99/zzz-optimizer/issues/${issue}`

const kitNotModelled =
  'Only base stats and skill hits are calculated. The Core Passive, Additional Ability and Mindscape effects are not modelled yet.'
const armorerGenericTarget =
  'The generic attribute DMG target is calculated from ATK and CRIT DMG, not from DEF and Laceration DMG. Use a skill hit as the optimization target.'
const counterAssistMissing =
  'The Counter Assist added in 3.4 has no formulas yet.'

/**
 * Agents whose sheet is known to be unfinished. The optimize page shows the sheet anyway and
 * flags it with a warning. Remove an entry once its gaps are closed.
 */
export const incompleteCharSheets: Partial<
  Record<CharacterKey, IncompleteCharSheet>
> = {
  Aria: { note: kitNotModelled, issues: [52] },
  AstraYao: {
    note: "The Mindscape 4 extra DMG on Attack agents' Quick Assists is unverified.",
    issues: [],
  },
  Caesar: { note: counterAssistMissing, issues: [12] },
  Cissia: { note: kitNotModelled, issues: [58] },
  Claret: { note: armorerGenericTarget, issues: [51] },
  Dialyn: {
    note: "The previous squad member's ATK or Sheer Force is a manual input, not read from the squad.",
    issues: [],
  },
  JuFufu: {
    note: 'The 3.4 enhanced kit (Impact from ATK, Stun multiplier, Potential effects) is not modelled yet.',
    issues: [15],
  },
  NangongYu: { note: kitNotModelled, issues: [55] },
  Norma: { note: kitNotModelled, issues: [57] },
  Promeia: { note: kitNotModelled, issues: [53] },
  Pyrois: { note: kitNotModelled, issues: [60, 14] },
  Remielle: { note: kitNotModelled, issues: [50] },
  Seed: {
    note: 'Vanguard is not modelled correctly: the pick is wrong when Seed has the highest initial ATK, Seed herself can get the Vanguard buffs, and Besiege DMG% is not applied separately to Seed and the Vanguard.',
    issues: [],
  },
  Seth: { note: counterAssistMissing, issues: [12] },
  Sigrid: { note: kitNotModelled, issues: [56] },
  StarlightBilly: {
    note: 'Only base stats, skill hits and the HP to Sheer Force conversion are calculated. The rest of the Core Passive, the Additional Ability and the Mindscape effects are not modelled yet.',
    issues: [61],
  },
  Sunbringer: { note: armorerGenericTarget, issues: [51] },
  Sunna: { note: kitNotModelled, issues: [59] },
  Velina: { note: kitNotModelled, issues: [54] },
  Vivian: {
    note: 'The 3.4 enhanced kit and Potential Awakening effects are not modelled yet, and Mindscape 2 adds a flat bonus to Abloom DMG instead of scaling it.',
    issues: [13, 44, 69, 70, 71, 72],
  },
  ZhuYuan: {
    note: 'The Assist Follow-Up hit has no override yet (open TODO in her formula sheet), so hit-specific buffs may be missing from it.',
    issues: [],
  },
}
