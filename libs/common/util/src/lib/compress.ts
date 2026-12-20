import { gunzipSync, gzipSync, strFromU8, strToU8 } from 'fflate'

export function compressToB64Gzip(obj: object) {
  return gzipText(JSON.stringify(obj), 6)
}

export function gzipText(text: string, level: 1 | 6) {
  return btoa(strFromU8(gzipSync(strToU8(text), { level }), true))
}

export async function gzipTextAsync(text: string) {
  if (typeof CompressionStream === 'undefined') {
    const { gzip } = await import('fflate')
    return new Promise<string>((resolve, reject) => {
      gzip(strToU8(text), (error, bytes) => {
        if (error) reject(error)
        else resolve(btoa(strFromU8(bytes, true)))
      })
    })
  }
  const stream = new Response(text).body!.pipeThrough(
    new CompressionStream('gzip')
  )
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer())
  return btoa(strFromU8(bytes, true))
}

export function unzipFromB64Gzip(b64Gzip: string) {
  return strFromU8(gunzipSync(strToU8(atob(b64Gzip), true)))
}
