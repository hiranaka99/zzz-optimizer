import { DBStorage } from './DBStorage'

export class SandboxStorage extends DBStorage {
  constructor(protected readonly storage: Record<string, string> = {}) {
    super()
  }

  getString(key: string): string | undefined {
    return this.storage[key]
  }
  setString(key: string, value: string): void {
    this.storage[key] = value
  }
  remove(key: string): void {
    delete this.storage[key]
  }
}
