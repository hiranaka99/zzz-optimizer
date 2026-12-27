import type { IDisc } from '@genshin-optimizer/zzz/schema'

export const zzzSource = 'Zenless Optimizer' as const

// Scanner files can omit the database version and name a different source.
export interface IZenlessObjectDescription {
  format: string
  source: string
  version: 1
  dbVersion?: number
  discs?: IDisc[]
  [zzzSettingsKey: string]: unknown
}

export interface IZZZDatabase extends IZenlessObjectDescription {
  source: typeof zzzSource
  dbVersion: number
}
