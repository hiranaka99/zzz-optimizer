import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize, resolve } from 'node:path'

/** The path of the live site. What works at the root can fail below it. */
export const sitePath = '/zzz-optimizer/'
const root = resolve(import.meta.dirname, '../../../dist/apps/zzz-frontend')

const contentTypes: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
}

/**
 * Serves the production build like GitHub Pages: below `sitePath`, and with a
 * 404 for everything else. Reporting those here covers every request, whether a
 * page, a worker or the test itself made it.
 */
export async function serveBuild(onMissing: (path: string) => void) {
  let open = 0
  let lastActivity = performance.now()
  const server = createServer(async (request, response) => {
    open++
    // Also when the browser gives up on the response.
    response.on('close', () => {
      open--
      lastActivity = performance.now()
    })
    const { pathname } = new URL(request.url ?? '/', 'http://localhost')
    try {
      if (!pathname.startsWith(sitePath)) throw new Error('Outside the site')
      const file = normalize(
        decodeURIComponent(pathname.slice(sitePath.length)) || 'index.html'
      )
      // `URL` has already resolved any `..`, unless it was encoded.
      if (file.startsWith('..')) throw new Error('Outside the build')
      const body = await readFile(join(root, file))
      const type = contentTypes[extname(file)] ?? 'application/octet-stream'
      response.writeHead(200, { 'Content-Type': type }).end(body)
    } catch {
      onMissing(pathname)
      response.writeHead(404, { 'Content-Type': 'text/html' }).end('Not found')
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address() as AddressInfo
  return {
    url: `http://127.0.0.1:${port}${sitePath}`,
    /** For how many milliseconds nothing has been requested or sent. */
    quietFor: () => (open ? 0 : performance.now() - lastActivity),
    async close() {
      server.closeAllConnections()
      server.close()
      await once(server, 'close')
    },
  }
}
