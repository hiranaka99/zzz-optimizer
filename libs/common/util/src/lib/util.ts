export function evalIfFunc<T, X extends unknown[]>(
  value: T | ((...args: X) => T),
  ...args: X
): T {
  return typeof value === 'function' ? (value as any)(...args) : value
}

export function assertUnreachable(value: never): never {
  throw new Error(`Should not reach this with value ${value}`)
}

export function isIn<T>(values: readonly T[], val: unknown): val is T {
  const candidates: readonly unknown[] = values
  return candidates.includes(val)
}

export function nameToKey(name: string) {
  if (!name) name = ''
  return name
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .split(' ')
    .map((str) => str.charAt(0).toUpperCase() + str.slice(1))
    .join('')
}
