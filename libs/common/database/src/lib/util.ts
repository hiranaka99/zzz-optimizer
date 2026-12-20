import { unzipFromB64Gzip } from '@genshin-optimizer/common/util'

// Snapshot values are already single-line JSON. A JSON key list keeps their
// order and lets us recover the exact strings without parsing every record.
export function serializeSnapshot(snapshot: Record<string, string>) {
  return [
    JSON.stringify(Object.keys(snapshot)),
    ...Object.values(snapshot),
  ].join('\n')
}

export function loadJsonOrB64GzipFromStorage(key: string): any {
  const raw = localStorage.getItem(key)
  if (!raw) return {}
  // All base64-encoded gzip streams start with the header 1f 8b 08.
  const text = raw.startsWith('H4sI') ? unzipFromB64Gzip(raw) : raw
  if (!text.startsWith('[')) return JSON.parse(text)
  const lines = text.split('\n')
  const keys: string[] = JSON.parse(lines[0])
  if (keys.length !== lines.length - 1) throw Error('Incomplete snapshot')
  const snapshot: Record<string, string> = Object.create(null)
  keys.forEach((key, index) => {
    snapshot[key] = lines[index + 1]
  })
  return snapshot
}
