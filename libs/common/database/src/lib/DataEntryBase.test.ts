import { expect, it, vi } from 'vitest'
import { Database } from './Database'
import { DataEntryBase } from './DataEntryBase'
import { SandboxStorage } from './SandboxStorage'

it.each(['validate', 'toCache'] as const)(
  'reports a rejected patch once and preserves the saved entry when %s fails',
  (stage) => {
    const storage = new SandboxStorage()
    const entry = new DataEntryBase(
      new Database(storage),
      'settings',
      () => ({ level: 1, active: true }),
      'settings'
    )
    const before = entry.get()
    const notify = vi.fn()
    entry.follow(notify)
    vi.spyOn(entry, stage).mockReturnValueOnce(undefined)

    expect(entry.set({ level: 2 })).toBe(false)
    expect(notify.mock.calls).toEqual([['invalid', { level: 2 }]])
    expect(entry.get()).toBe(before)
    expect(entry.getStorage()).toEqual(before)
  }
)
