import {
  useDataManagerBase,
  useDataManagerValues,
} from '@genshin-optimizer/common/database-ui'
import { useDatabaseContext } from '../context'

export function useInventoryDiscs() {
  const { database } = useDatabaseContext()
  return useDataManagerValues(database.discs)
}

export function useDisc(discId: string | undefined) {
  const { database } = useDatabaseContext()
  return useDataManagerBase(database.discs, discId)
}
