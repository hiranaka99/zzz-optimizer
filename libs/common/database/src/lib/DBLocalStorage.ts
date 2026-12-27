import { DBStorage } from './DBStorage'

export class DBLocalStorage extends DBStorage {
  constructor(protected readonly storage: Storage) {
    super()
  }

  getString(key: string): string | undefined {
    return this.storage.getItem(key) ?? undefined
  }
  setString(key: string, value: string) {
    this.storage.setItem(key, value)
  }
  remove(key: string) {
    this.storage.removeItem(key)
  }
}
