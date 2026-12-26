import type { DmgQ } from '@genshin-optimizer/zzz/formula'

/** Every DMG formula kind needs a label */
const DMG_DIM_LABEL: Record<DmgQ, string> = {
  standardDmg: 'DMG',
  sheerDmg: 'DMG',
  sharpDmg: 'DMG',
  derivedDmg: 'DMG',
  anomalyDmg: 'Anom',
}

/** Shared dim labels for opt chrome, MultiTagField, and generated-build prefixes. */
const DIM_LABEL: Record<string, string> = {
  ...DMG_DIM_LABEL,
  dazeBuildup: 'Daze',
  anomBuildup: 'Anom',
  final: 'Final',
  initial: 'Initial',
  common: 'Common',
}

export function dimLabel(dim: string): string {
  return DIM_LABEL[dim] ?? dim
}
