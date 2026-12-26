import {
  useDataManagerBase,
  useDataManagerValues,
} from '@genshin-optimizer/common/database-ui'
import type { ICachedDisc, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import type { IDisc } from '@genshin-optimizer/zzz/schema'
import { useDatabaseContext } from '../context'

export function useInventoryDiscs() {
  const { database } = useDatabaseContext()
  return useDataManagerValues<string, 'discs', ICachedDisc, IDisc, ZzzDatabase>(
    database.discs
  )
}

export function useDisc(discId: string | undefined) {
  const { database } = useDatabaseContext()
  return useDataManagerBase(database.discs, discId ?? '')
}
