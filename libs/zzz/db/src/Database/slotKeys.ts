export const revisionKey = 'zzz_databaseRevision'
export const slotBackupKey = (slot: number) => `zzz_extraDatabase_${slot}`
export const slotSummaryKey = (slot: number) =>
  `zzz_extraDatabaseSummary_${slot}`
