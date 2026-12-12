import { once } from 'node:events'
import { createServer } from 'node:http'
import { fetchJsonFromUrl } from './fetch'

it('rejects error responses even if the body contains valid JSON', async () => {
  vi.stubGlobal('fetch', async () => Response.json({}, { status: 503 }))
  try {
    await expect(fetchJsonFromUrl('https://example.test/data')).rejects.toThrow(
      /503.*example.test/
    )
  } finally {
    vi.unstubAllGlobals()
  }
})

it('reuses connections and decodes JSON across split UTF-8 characters', async () => {
  const bytes = Buffer.from('{"name":"猫"}')
  let connections = 0
  const server = createServer((_, response) => {
    response.write(bytes.subarray(0, 10))
    setImmediate(() => response.end(bytes.subarray(10)))
  })
  server.on('connection', () => connections++)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const address = server.address()
    if (!address || typeof address === 'string') throw Error('Expected TCP')
    for (let i = 0; i < 4; i++) {
      expect(
        await fetchJsonFromUrl(`http://127.0.0.1:${address.port}`)
      ).toEqual({
        name: '猫',
      })
    }
    expect(connections).toBeLessThan(4)
  } finally {
    server.close()
  }
})
