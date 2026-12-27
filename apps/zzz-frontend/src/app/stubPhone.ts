import { vi } from 'vitest'

/** Match the narrow layout without relying on jsdom's viewport. */
export function stubPhone() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('max-width'),
    addEventListener() {},
    removeEventListener() {},
  }))
}
