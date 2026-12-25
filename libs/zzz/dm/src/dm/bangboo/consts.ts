import type {
  BangbooKey,
  BangbooRarityKey,
} from '@genshin-optimizer/zzz/consts'

export const BangbooIdMap = {
  '54015': 'Snap',
  '53017': 'Knightboo',
  '54010': 'BiggestFan',
  '54024': 'Sleepwalkerboo',
  '54025': 'PomPom',
} as const satisfies Record<string, BangbooKey>

export const bangbooRarityMap: Record<number, BangbooRarityKey> = {
  4: 'S',
  3: 'A',
}
