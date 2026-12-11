import { fileURLToPath } from 'node:url'
import { Worker as NodeWorker } from 'node:worker_threads'
import { objKeyMap } from '@genshin-optimizer/common/util'
import { type Progress, Solver } from '@genshin-optimizer/game-opt/solver'
import {
  allDiscSlotKeys,
  type DiscSetKey,
  type DiscSlotKey,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc, ICachedWengine } from '@genshin-optimizer/zzz/db'
import { zzzCalculatorWithValues } from '@genshin-optimizer/zzz/formula'
import { buildSync } from 'esbuild'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createOptimizeConfig } from './index'

// Run the coordinator's actual worker entry point, adapting only the Web Worker transport.
let workerSource: string
class TestWorker extends NodeWorker {
  onmessage?: (event: MessageEvent) => void

  constructor(url: URL) {
    workerSource ??= buildSync({
      entryPoints: [fileURLToPath(url)],
      bundle: true,
      platform: 'node',
      write: false,
      banner: {
        js: `
          const { parentPort } = require('node:worker_threads')
          globalThis.postMessage = data => parentPort.postMessage(data)
          globalThis.onmessage = undefined
          parentPort.on('message', data => globalThis.onmessage({ data }))
        `,
      },
    }).outputFiles[0].text
    super(workerSource, { eval: true, execArgv: [] })
    this.on('message', (data) =>
      this.onmessage?.(new MessageEvent('message', { data }))
    )
  }
}

beforeEach(() => {
  vi.stubGlobal('Worker', TestWorker)
})
afterEach(() => vi.unstubAllGlobals())

function disc(slotKey: DiscSlotKey, setKey: DiscSetKey): ICachedDisc {
  return {
    id: `${setKey}-${slotKey}`,
    setKey,
    slotKey,
    rarity: 'S',
    mainStatKey: discSlotToMainStatKeys[slotKey][0],
    substats: [],
    level: 15,
    location: '',
    lock: false,
    trash: false,
  }
}

const engine: ICachedWengine = {
  id: 'engine',
  key: 'DemaraBatteryMarkII',
  level: 60,
  modification: 5,
  phase: 1,
  location: '',
  lock: false,
}

test('the only legal 4+2 build survives stronger individual discs in slots 5 and 6', async () => {
  const discsBySlot = objKeyMap(allDiscSlotKeys, (slot) => [
    disc(slot, 'AstralVoice'),
    ...(slot === '5' || slot === '6' ? [disc(slot, 'BloodwingNocturne')] : []),
  ])
  let progress: Progress | undefined
  const cfg = createOptimizeConfig({
    characterKey: 'Anby',
    calc: zzzCalculatorWithValues([]),
    frames: [
      {
        tag: { et: 'own', sheet: 'AstralVoice', qt: 'common', q: 'count' },
        multiplier: 10,
      },
      {
        tag: {
          et: 'own',
          sheet: 'BloodwingNocturne',
          qt: 'common',
          q: 'count',
        },
        multiplier: 9,
      },
    ],
    allowRainbow: false,
    setFilter2: [],
    setFilter4: [],
    statFilters: [],
    wengines: [engine],
    discsBySlot,
    numWorkers: 1,
    numOfBuilds: 1,
    setProgress: (p) => {
      progress = p
    },
  })
  expect(cfg).not.toBeNull()
  const builds = await new Solver(cfg!).results
  expect({ builds, progress }).toEqual({
    builds: [
      {
        ids: [
          'engine',
          'AstralVoice-1',
          'AstralVoice-2',
          'AstralVoice-3',
          'AstralVoice-4',
          'BloodwingNocturne-5',
          'BloodwingNocturne-6',
        ],
        value: 58,
      },
    ],
    progress: { total: 1, remaining: 0, computed: 1, skipped: 0, failed: 0 },
  })
})
