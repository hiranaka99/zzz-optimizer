// @vitest-environment node
import { read } from '@genshin-optimizer/pando/engine'
import type { Command, Response } from './workerHandle.js'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.resetModules()
})

async function startWorker() {
  const replies: Response[] = []
  vi.stubGlobal('onmessage', null)
  vi.stubGlobal('postMessage', (reply: Response) => replies.push(reply))
  await import('./workerHandle.js')
  const dispatch: (event: MessageEvent<Command>) => unknown =
    globalThis.onmessage!
  const send = (data: Command) =>
    dispatch(new MessageEvent('message', { data }))
  await send({
    ty: 'init',
    nodes: [read({ q: 'score' }, 'sum')],
    minimum: [0],
    candidates: [
      [
        { id: 1, score: 9 },
        { id: 2, score: 8 },
        { id: 3, score: 7 },
      ],
    ],
    topN: 3,
  })
  replies.length = 0
  return { send, replies }
}

test('a worker acknowledges a steal request even if it just finished', async () => {
  const { send, replies } = await startWorker()
  await send({ ty: 'work?', maxKeep: 100_000 })
  expect(replies).toEqual([{ ty: 'add', works: [] }])
})

test('a worker batches small groups and accepts a new cutoff between slices', async () => {
  const { send, replies } = await startWorker()
  // The first group takes a full slice. All remaining groups fit in the next.
  vi.spyOn(performance, 'now').mockReturnValueOnce(0).mockReturnValue(20)
  const done = send({
    ty: 'add',
    works: [1, 2, 3].map((id) => ({ ids: [[id]], count: 1 })),
  })
  await send({ ty: 'config', threshold: 10 })
  await done
  expect(replies).toMatchObject([
    { ty: 'progress', idle: false, computed: 1, remaining: 2 },
    {
      ty: 'progress',
      idle: true,
      computed: 0,
      skipped: 2,
      remaining: 0,
      builds: [],
    },
  ])
})
