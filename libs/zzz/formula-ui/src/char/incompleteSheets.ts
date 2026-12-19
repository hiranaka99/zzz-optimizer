import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { ReactNode } from 'react'

export type IncompleteCharSheet = {
  /** What is missing or unverified, shown with the warning on the optimize page */
  note: ReactNode
  /** Tracking issues on hiranaka99/zzz-optimizer. Empty: no issue filed yet */
  issues: number[]
}

// TODO: translation
export const incompleteSheetLabel = 'Incomplete implementation'

export const incompleteSheetIssueUrl = (issue: number) =>
  `https://github.com/hiranaka99/zzz-optimizer/issues/${issue}`

const kitNotModelled =
  'Only base stats and skill hits are calculated. The Core Passive, Additional Ability and Mindscape effects are not modelled yet.'
const counterAssistMissing =
  'The Counter Assist added in 3.4 has no formulas yet.'

/**
 * Agents whose sheet is known to be unfinished. The optimize page shows the sheet anyway and
 * flags it with a warning. Remove an entry once its gaps are closed.
 */
export const incompleteCharSheets: Partial<
  Record<CharacterKey, IncompleteCharSheet>
> = {
  Aria: {
    note: 'Set Fandom Power, Ether Veil and Moment of Delusion manually. Timers and resource recovery are not simulated. Perfect Pitch Abloom uses one Anomaly source at Aria’s level. Its damage is unavailable if the levels differ or Promeia’s squad Abloom bonus applies.',
    issues: [52],
  },
  AstraYao: {
    note: "The Mindscape 4 extra DMG on Attack agents' Quick Assists is unverified.",
    issues: [],
  },
  Caesar: { note: counterAssistMissing, issues: [12] },
  Cissia: { note: kitNotModelled, issues: [58] },
  Dialyn: {
    note: "The previous squad member's ATK or Sheer Force is a manual input, not read from the squad.",
    issues: [],
  },
  NangongYu: { note: kitNotModelled, issues: [55] },
  Norma: {
    note: 'En-Nah Turret attacks keep their generated damage types: whether they count as Special or EX Special Attack DMG is unconfirmed. The Mindscape 6 missiles deal DMG only, since no source confirms they inflict Daze.',
    issues: [254, 257],
  },
  Promeia: { note: kitNotModelled, issues: [53] },
  Remielle: {
    note: 'Solo Attribute Flux is unverified. Add a teammate for direct damage and Special Voidflare Luminize. Each ordinary Voidflare assumes one teammate of Remielle’s level supplies its buildup. Absolute ordinary damage still needs verification.',
    issues: [260, 261, 262, 263],
  },
  Seed: {
    note: 'Vanguard is not modelled correctly: the pick is wrong when Seed has the highest initial ATK, Seed herself can get the Vanguard buffs, and Besiege DMG% is not applied separately to Seed and the Vanguard.',
    issues: [],
  },
  Seth: { note: counterAssistMissing, issues: [12] },
  StarlightBilly: {
    note: 'Only base stats, skill hits and the HP to Sheer Force conversion are calculated. The rest of the Core Passive, the Additional Ability and the Mindscape effects are not modelled yet.',
    issues: [61],
  },
  Sunna: {
    note: 'Set Angelic Chord-ination, Daydreamer’s Counterpoint, Cat’s Gaze stacks and the post-Ultimate bonus manually. Cat’s Gaze scores all three hits for Attack agents, including the Mindscape 2 upgrade. Skill-specific bonuses are excluded because the hit types are unverified. Sunna’s Delusion Reprise, the Mindscape 2 ATK bonus and Mindscape 6 are not modelled yet.',
    issues: [59],
  },
  ZhuYuan: {
    note: 'The Assist Follow-Up hit has no override yet (open TODO in her formula sheet), so hit-specific buffs may be missing from it.',
    issues: [],
  },
}
