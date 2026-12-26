/** Map with array keys. Keys are equal if they have the same length, and every entry is pairwise equal according to `Map`'s key equality */
export class ArrayMap<Key, Value> {
  internal = new Internal<Key, Value>()

  ref(key: Key[]): { value?: Value } {
    return key.reduce((cur, key) => cur.get(key), this.internal)
  }
}

class Internal<Key, Value> {
  map = new Map<Key, Internal<Key, Value>>()
  value?: Value

  get(key: Key): Internal<Key, Value> {
    const old = this.map.get(key)
    if (old) return old
    const internal = new Internal<Key, Value>()
    this.map.set(key, internal)
    return internal
  }
}
