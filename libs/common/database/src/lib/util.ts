import { unzipFromB64Gzip } from '@genshin-optimizer/common/util'

export function loadJsonOrB64GzipFromStorage(key: string): any {
  const raw = localStorage.getItem(key)
  if (!raw) return {}
  // All base64-encoded gzip streams start with the header 1f 8b 08.
  return JSON.parse(raw.startsWith('H4sI') ? unzipFromB64Gzip(raw) : raw)
}
