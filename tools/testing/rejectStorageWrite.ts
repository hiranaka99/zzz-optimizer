import type { DBStorage } from '@genshin-optimizer/common/database'
import { vi } from 'vitest'

/** Fails every write of one entry, as when the browser's storage is full. */
export function rejectStorageWrite(
  { storage }: { storage: DBStorage },
  key: string
) {
  const save = storage.set.bind(storage)
  const saveRaw = storage.setString.bind(storage)
  const reject = (id: string) => {
    if (id === key) throw new DOMException('Storage full', 'QuotaExceededError')
  }
  const parsed = vi.spyOn(storage, 'set').mockImplementation((id, value) => {
    reject(id)
    save(id, value)
  })
  const raw = vi.spyOn(storage, 'setString').mockImplementation((id, value) => {
    reject(id)
    saveRaw(id, value)
  })
  return {
    mockRestore() {
      parsed.mockRestore()
      raw.mockRestore()
    },
  }
}
