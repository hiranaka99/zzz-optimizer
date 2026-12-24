import type { ZzzDatabase } from '@genshin-optimizer/zzz/db'

export function downloadJSON(name: string, json: string) {
  const date = new Date()
  const dateStr = date
    .toISOString()
    .split('.')[0]
    .replace('T', '_')
    .replaceAll(':', '-')
  const filename = `${name.trim().replaceAll(' ', '_')}_${dateStr}.json`
  const blob = new Blob([json], {
    type: 'application/json;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.download = filename
  a.href = url
  try {
    document.body.appendChild(a)
    a.click()
  } finally {
    a.remove()
    // Let the browser start reading the download before releasing the URL.
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
  }
}

export function downloadDatabase(database: ZzzDatabase) {
  downloadJSON(
    database.dbMeta.get().name,
    JSON.stringify(database.exportZOOD())
  )
}

// Other sites can share this origin's storage. The language is the one entry
// without this app's prefix: i18next writes it.
const isStoredEntry = (key: string) =>
  /^zzz(_|LiveImport)/.test(key) || key === 'i18nextLng'

/** Saves the stored entries of all slots as they are, without opening them. */
export function downloadStoredEntries() {
  const entries = Object.entries(localStorage).filter(([key]) =>
    isStoredEntry(key)
  )
  downloadJSON(
    'Zenless Optimizer stored data',
    JSON.stringify(Object.fromEntries(entries))
  )
}
