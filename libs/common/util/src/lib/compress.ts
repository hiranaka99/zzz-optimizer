export { compressToB64Gzip, gzipText, unzipFromB64Gzip } from './gzip'

let codec: typeof import('./gzip.js') | undefined

// Settings and Live Import can synchronously read old gzip slots after
// loading this alongside their other dependencies.
export async function loadBackupCodec() {
  return (codec ??= await import('./gzip.js'))
}

export function decodeBackupSync(text: string) {
  if (!codec) throw Error('Load the backup codec before reading a gzip slot')
  return codec.unzipFromB64Gzip(text)
}

// pagehide and storage transfers cannot await imports. The snapshot reader
// accepts the same compact line format with or without a gzip envelope.
export function encodeBackupSync(text: string) {
  return codec ? codec.gzipText(text, 1) : text
}

export async function gzipTextAsync(text: string) {
  const codec = await loadBackupCodec()
  return codec.gzipTextAsync(text)
}
