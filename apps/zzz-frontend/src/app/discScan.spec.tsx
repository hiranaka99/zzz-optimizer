import { createTestDBStorage } from '@genshin-optimizer/common/database'
import type { DiscSubStatKey } from '@genshin-optimizer/zzz/consts'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import type { IDisc } from '@genshin-optimizer/zzz/schema'
import { theme } from '@genshin-optimizer/zzz/theme'
import {
  DiscEditor,
  DiscEditorSnackbarProvider,
} from '@genshin-optimizer/zzz/ui/disc-editor'
import { testDatabaseContext } from '../../../../tools/testing/testDatabaseContext'
// The editor imports its body on demand. Load it before the tests start.
import '@genshin-optimizer/zzz/ui/disc-editor-body'
import { ThemeProvider } from '@mui/material'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import charNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/charNames_gen.json'
import discNames_gen from '../../../../libs/zzz/dm-localization/assets/locales/en/discNames_gen.json'
import disc from '../../../../libs/zzz/localization/assets/locales/en/disc.json'
import statKey_gen from '../../../../libs/zzz/localization/assets/locales/en/statKey_gen.json'
import ui from '../../../../libs/zzz/localization/assets/locales/en/ui.json'
import { stubReload } from '../../../../tools/testing/stubReload'

const i18n = createInstance()

// The text on the next scanned card. Its set effect repeats the set's name.
let setName = ''
const upgradedCard = [
  'Lv. 12/15',
  'Main Stat',
  'CRIT Rate 19.2%',
  'Sub-Stats',
  'ATK +2 9%',
  'PEN 9',
  'HP +1 224',
  'DEF +1 30',
]
let cardLines = upgradedCard
let cardSlot = '4'
const cardText = () => [`${setName} [${cardSlot}]`, ...cardLines]
const scannedStats = {
  slotKey: '4',
  level: 12,
  rarity: 'S',
  mainStatKey: 'crit_',
  substats: [
    { key: 'atk_', upgrades: 3 },
    { key: 'pen', upgrades: 1 },
    { key: 'hp', upgrades: 2 },
    { key: 'def', upgrades: 2 },
  ],
}

const bbox = { x0: 0, y0: 0, x1: 10, y1: 10 }
const blocks = (texts: string[]) => [
  {
    paragraphs: [{ lines: texts.map((text) => ({ text, bbox, words: [] })) }],
  },
]

let ocrMode:
  | 'ok'
  | 'loadError'
  | 'coreLoadReject'
  | 'recognizeError'
  | 'messageError' = 'ok'
let ocrCreated = 0
let ocrTerminated = 0
let playedSounds: string[] = []
const errorSounds = () =>
  playedSounds.filter((src) => src.includes('scan-error'))
const shutterSounds = () =>
  playedSounds.filter((src) => src.includes('camera-shutter'))

// Stands in for both workers of a scan: the image preprocessing worker and
// the Tesseract worker, which get images and requests of their own.
class ScanWorker {
  onmessage?: (event: { data: unknown }) => void
  onerror?: (event: Event) => void
  onmessageerror?: (event: Event) => void
  isOcr = false
  terminate() {
    if (this.isOcr) ocrTerminated++
  }
  postMessage(message: {
    id?: number
    jobId?: number
    action?: string
    payload?: { image?: Uint8Array }
  }) {
    const reply = (data: unknown) =>
      queueMicrotask(() => this.onmessage?.({ data }))
    if (message.action) {
      if (!this.isOcr) {
        this.isOcr = true
        ocrCreated++
      }
      if (ocrMode === 'loadError') {
        queueMicrotask(() => this.onerror?.(new Event('error')))
        return
      }
      if (message.action === 'load' && ocrMode === 'coreLoadReject') {
        reply({
          jobId: message.jobId,
          status: 'reject',
          data: 'NetworkError: importScripts failed',
        })
        return
      }
      if (message.action === 'recognize' && ocrMode === 'recognizeError') {
        queueMicrotask(() =>
          this.onerror?.(new ErrorEvent('error', { message: 'ocr crashed' }))
        )
        return
      }
      if (message.action === 'recognize' && ocrMode === 'messageError') {
        queueMicrotask(() =>
          this.onmessageerror?.(new MessageEvent('messageerror'))
        )
        return
      }
      const image = message.payload?.image
      const texts = image?.length === 2 ? ['Set Effect', setName] : cardText()
      reply({
        jobId: message.jobId,
        status: 'resolve',
        data: { blocks: blocks(image ? texts : []) },
      })
      return
    }
    const { id } = message
    reply({ id, ocr: new ArrayBuffer(1) })
    reply({
      id,
      result: {
        image: new Blob(),
        imageWidth: 480,
        imageHeight: 860,
        effect: new ArrayBuffer(2),
        effectTop: 570,
      },
    })
  }
}

beforeAll(async () => {
  await i18n.init({
    lng: 'en',
    resources: {
      en: { disc, discNames_gen, charNames_gen, statKey_gen, ui },
    },
  })
})
beforeEach(() => {
  ocrMode = 'ok'
  ocrCreated = 0
  ocrTerminated = 0
  playedSounds = []
  cardLines = upgradedCard
  cardSlot = '4'
  vi.stubGlobal('Worker', ScanWorker)
  vi.stubGlobal('OffscreenCanvas', class {})
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:scan')
  vi.spyOn(URL, 'revokeObjectURL').mockReturnValue()
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (
    this: HTMLMediaElement
  ) {
    if (this instanceof HTMLAudioElement) playedSounds.push(this.src)
    return Promise.resolve()
  })
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockReturnValue()
})
afterEach(() => {
  // Closes the capture and its workers while the stand-ins are still there.
  cleanup()
  window.dispatchEvent(new Event('pagehide'))
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  sessionStorage.clear()
})

async function openEditor(saved?: IDisc) {
  const database = new ZzzDatabase(1, createTestDBStorage())
  if (saved) database.discs.set('saved', saved)
  const edited = database.discs.get('saved') ?? {}
  render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={theme}>
        <DatabaseContext.Provider value={testDatabaseContext(database)}>
          <DiscEditorSnackbarProvider>
            <DiscEditor
              allowEmpty
              disc={edited}
              show
              onShowForUpload={() => {}}
              onClose={() => {}}
            />
          </DiscEditorSnackbarProvider>
        </DatabaseContext.Provider>
      </ThemeProvider>
    </I18nextProvider>
  )
  // Inside `act`, React shows the loaded editor without its 300 ms pause.
  await act(() => vi.dynamicImportSettled())
  await screen.findByText('Disc Editor')
  return database
}

const button = (name: string) =>
  screen.getByRole<HTMLButtonElement>('button', { name })
const setPicker = () =>
  screen.getByRole<HTMLInputElement>('combobox', { name: /disc set/i })

function upload() {
  fireEvent.change(document.querySelector('#disc-scan-file-input')!, {
    target: { files: [new File(['image'], 'disc.png')] },
  })
}
async function chooseSet(name: string) {
  fireEvent.mouseDown(setPicker())
  fireEvent.click(await screen.findByRole('option', { name }))
}

/** Open the editor with a screen to share. Its clock is then a fake one. */
async function openCapture() {
  vi.stubGlobal(
    'VideoFrame',
    class {
      close() {}
    }
  )
  const track = Object.assign(new EventTarget(), {
    readyState: 'live',
    stop() {},
  })
  const stream = {
    active: true,
    getTracks: () => [track],
    getVideoTracks: () => [track],
  }
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getDisplayMedia: async () => stream },
  })
  onTestFinished(() => {
    Reflect.deleteProperty(navigator, 'mediaDevices')
  })
  const database = await openEditor()
  vi.useFakeTimers()
  return {
    database,
    startCapture: () =>
      act(async () => {
        fireEvent.click(button('Capture Screen'))
      }),
    nextCapture: () => act(() => vi.advanceTimersByTimeAsync(5_000)),
  }
}

it('closes scan help on Escape and returns to the open disc editor', async () => {
  await openEditor()
  const help = button('How to scan screenshots')
  await act(async () => help.focus())
  fireEvent.click(help)
  const dialog = screen.getByRole('dialog', { name: 'How to scan screenshots' })
  await act(async () => {
    fireEvent.keyDown(dialog, { key: 'Escape' })
  })
  expect(document.activeElement).toBe(help)
  expect(screen.getByRole('dialog', { name: 'Disc Editor' })).toBeTruthy()
})

it('adds a scan without a known set only after the player chooses one', async () => {
  const database = await openEditor()
  // A set chosen before the scan is not the scanned disc's set.
  await chooseSet('Swing Jazz')
  expect(setPicker().value).toBe('Swing Jazz')

  setName = 'Gilded Lantern Waltz'
  upload()
  await screen.findByText(/Could not detect set key\. Choose/)
  await waitFor(() => expect(setPicker().value).toBe(''))
  expect(errorSounds()).toHaveLength(0)
  const add = button('Add Disc')
  expect(add.disabled).toBe(true)

  await chooseSet('Astral Voice')
  expect(add.disabled).toBe(false)
  fireEvent.click(add)
  expect(database.discs.values).toEqual([
    expect.objectContaining({ ...scannedStats, setKey: 'AstralVoice' }),
  ])
})

it('pauses automatic capture on a scan without a known set until the player chooses one', async () => {
  const { database, startCapture, nextCapture } = await openCapture()

  setName = 'Gilded Lantern Waltz'
  await startCapture()
  await nextCapture()
  expect(screen.getByText(/Could not detect set key\. Choose/)).toBeTruthy()
  expect(errorSounds()).toHaveLength(1)

  setName = 'Swing Jazz'
  await nextCapture()
  await nextCapture()
  expect(screen.getByText(disc.editor.capturePausedInvalid)).toBeTruthy()
  expect(errorSounds()).toHaveLength(1)
  expect(database.discs.values).toEqual([])

  // Starting the capture again doesn't replace the scan either, and alerts
  // again when the restarted capture pauses on the unresolved disc.
  fireEvent.click(button('Stop Capture'))
  await startCapture()
  expect(errorSounds()).toHaveLength(1)
  await nextCapture()
  await nextCapture()
  expect(setPicker().value).toBe('')
  expect(screen.getByText(disc.editor.capturePausedInvalid)).toBeTruthy()
  expect(errorSounds()).toHaveLength(2)
  expect(database.discs.values).toEqual([])

  fireEvent.mouseDown(setPicker())
  fireEvent.click(screen.getByRole('option', { name: 'Astral Voice' }))
  await nextCapture()
  expect(database.discs.values).toEqual([
    expect.objectContaining({ ...scannedStats, setKey: 'AstralVoice' }),
  ])
})

it('captures Lv. 0 discs one after another without pausing', async () => {
  const { database, startCapture, nextCapture } = await openCapture()
  const paused = () => screen.queryByText(disc.editor.capturePausedInvalid)

  setName = 'Swing Jazz'
  cardLines = [
    'Lv. 00/15',
    'Main Stat',
    'CRIT Rate 6%',
    'Sub-Stats',
    'ATK 3%',
    'PEN 9',
    'HP 112',
  ]
  await startCapture()
  await nextCapture()
  expect(screen.queryByText(/Could not detect/)).toBeNull()

  // The next capture adds the disc before it.
  setName = 'Astral Voice'
  cardLines = [
    'Lv. 00/12',
    'Main Stat',
    'CRIT Rate 4%',
    'Sub-Stats',
    'ATK 2%',
    'PEN 6',
  ]
  await nextCapture()
  expect(paused()).toBeNull()
  expect(screen.queryByText(/Could not detect/)).toBeNull()

  // One starting substat is valid on a B-rank disc (#798).
  setName = 'Chaotic Metal'
  cardLines = ['Lv. 00/9', 'Main Stat', 'ATK 2.5%', 'Sub-Stats', 'DEF 5']
  await nextCapture()
  expect(paused()).toBeNull()
  expect(screen.queryByText(/Could not detect/)).toBeNull()
  await nextCapture()
  expect(paused()).toBeNull()
  expect(shutterSounds()).toHaveLength(4)
  expect(errorSounds()).toHaveLength(0)

  const lv0 = { slotKey: '4', level: 0, mainStatKey: 'crit_' }
  const atk = { key: 'atk_', upgrades: 1 }
  const pen = { key: 'pen', upgrades: 1 }
  expect(database.discs.values).toEqual([
    expect.objectContaining({
      ...lv0,
      setKey: 'SwingJazz',
      rarity: 'S',
      substats: [atk, pen, { key: 'hp', upgrades: 1 }],
    }),
    expect.objectContaining({
      ...lv0,
      setKey: 'AstralVoice',
      rarity: 'A',
      substats: [atk, pen],
    }),
    expect.objectContaining({
      ...lv0,
      setKey: 'ChaoticMetal',
      rarity: 'B',
      mainStatKey: 'atk_',
      substats: [{ key: 'def', upgrades: 1 }],
    }),
  ])
})

it('dates each captured disc when it is added, but not one that it recognizes', async () => {
  const { database, startCapture, nextCapture } = await openCapture()
  const start = Date.now()
  const dates = () =>
    Object.fromEntries(
      database.discs.values.map(({ setKey, addedDate }) => [setKey, addedDate])
    )
  setName = 'Swing Jazz'
  await startCapture()
  await nextCapture()
  // Each capture saves the disc before it.
  setName = 'Astral Voice'
  await nextCapture()
  setName = 'Swing Jazz'
  await nextCapture()
  await nextCapture()
  const added = dates()
  expect(added.SwingJazz).toBeGreaterThan(start)
  expect(added.AstralVoice).toBe(added.SwingJazz! + 5_000)

  await nextCapture()
  expect(database.discs.size).toBe(2)
  expect(dates()).toEqual(added)
})

it('pauses automatic capture on a Lv. 0 disc with too few substats', async () => {
  const { database, startCapture, nextCapture } = await openCapture()

  setName = 'Swing Jazz'
  cardLines = [
    'Lv. 00/15',
    'Main Stat',
    'CRIT Rate 6%',
    'Sub-Stats',
    'ATK 3%',
    'PEN 9',
  ]
  await startCapture()
  await nextCapture()
  expect(errorSounds()).toHaveLength(1)
  await nextCapture()
  expect(screen.getByText(disc.editor.capturePausedInvalid)).toBeTruthy()
  expect(errorSounds()).toHaveLength(1)
  expect(
    screen.getByText(
      'S-rank disc (level 0) should have at least 3 substats. It currently has 2 substats.'
    )
  ).toBeTruthy()

  // It stays paused, and nothing is added.
  await nextCapture()
  expect(screen.getByText(disc.editor.capturePausedInvalid)).toBeTruthy()
  expect(errorSounds()).toHaveLength(1)
  expect(database.discs.values).toEqual([])
})

it('lets the player choose the set of a scan made while editing a saved disc', async () => {
  const database = await openEditor({
    setKey: 'SwingJazz',
    slotKey: '4',
    level: 15,
    rarity: 'S',
    mainStatKey: 'hp_',
    substats: [],
    location: '',
    lock: false,
    trash: false,
  })
  setName = 'Gilded Lantern Waltz'
  upload()
  await screen.findByText(/Could not detect set key\. Choose/)
  await waitFor(() => expect(setPicker().value).toBe(''))
  expect(button('Save Disc').disabled).toBe(true)

  // A wrong choice can be corrected.
  await chooseSet('Proto Punk')
  await chooseSet('Astral Voice')
  fireEvent.click(button('Save Disc'))
  expect(database.discs.values).toEqual([
    expect.objectContaining({ ...scannedStats, setKey: 'AstralVoice' }),
  ])
})

// ZZZ 3.4, one roll of HP (11103) and ATK (12103): 75 and 13 on A-Rank discs, 37
// and 6 on B-Rank ones. The HP main stat of a B-Rank disc goes from 183 to 732.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/FileCfg/RandPropertyLibraryTemplateTb.json#L453-L572
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/FileCfg/RandPropertyLibraryTemplateTb.json#L3-L8
it.each<{
  card: string[]
  shown: string[]
  stored: Pick<IDisc, 'rarity' | 'slotKey' | 'mainStatKey'>
  rolls: Partial<Record<DiscSubStatKey, number>>
}>([
  {
    card: [
      'Lv. 12/12',
      'Main Stat',
      'CRIT Rate 16%',
      'Sub-Stats',
      'HP +2 225',
      'ATK +1 26',
      'DEF 10',
      'PEN 6',
    ],
    shown: ['225', '26'],
    stored: { rarity: 'A', slotKey: '4', mainStatKey: 'crit_' },
    rolls: { hp: 3, atk: 2, def: 1, pen: 1 },
  },
  {
    card: [
      'Lv. 09/09',
      'Main Stat',
      'ATK 104',
      'Sub-Stats',
      'HP +1 74',
      'DEF 5',
      'PEN 3',
      'CRIT Rate 0.8%',
    ],
    shown: ['74'],
    stored: { rarity: 'B', slotKey: '2', mainStatKey: 'atk' },
    rolls: { hp: 2, def: 1, pen: 1, crit_: 1 },
  },
  {
    card: [
      'Lv. 09/09',
      'Main Stat',
      'HP 732',
      'Sub-Stats',
      'ATK +1 12',
      'DEF 5',
      'PEN 3',
      'CRIT Rate 0.8%',
    ],
    shown: ['732', '12'],
    stored: { rarity: 'B', slotKey: '1', mainStatKey: 'hp' },
    rolls: { atk: 2, def: 1, pen: 1, crit_: 1 },
  },
])(
  'shows the values $shown of a scanned $stored.rarity-Rank disc and stores its rolls',
  async ({ card, shown, stored, rolls }) => {
    setName = 'Swing Jazz'
    cardSlot = stored.slotKey
    cardLines = card
    const database = await openEditor()
    upload()
    await waitFor(() => expect(button('Add Disc').disabled).toBe(false))
    for (const text of shown)
      expect(screen.queryAllByText(text), text).not.toEqual([])
    fireEvent.click(button('Add Disc'))
    expect(database.discs.values).toEqual([
      expect.objectContaining({
        ...stored,
        substats: Object.entries(rolls).map(([key, upgrades]) => ({
          key,
          upgrades,
        })),
      }),
    ])
  }
)

it.each(['loadError', 'coreLoadReject'] as const)(
  'ends the scan with a reload message without auto-reloading when OCR fails with %s',
  async (mode) => {
    const reload = stubReload()
    ocrMode = mode
    setName = 'Swing Jazz'
    await openEditor()
    // Opening the editor warms OCR silently without showing an error.
    expect(screen.queryByRole('alert')).toBeNull()

    upload()
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toMatch(/could not be loaded/i)
    expect(screen.queryByText(/Clear file-queue/)).toBeNull()
    expect(reload).not.toHaveBeenCalled()
    fireEvent.click(button('Reload'))
    expect(reload).toHaveBeenCalledOnce()

    // Once the worker is available again, a new upload clears the error and succeeds.
    ocrMode = 'ok'
    upload()
    await waitFor(() => expect(button('Add Disc').disabled).toBe(false))
    expect(screen.queryByRole('alert')).toBeNull()
  }
)

it('stops automatic screen capture and shows a reload message when the OCR worker cannot load', async () => {
  const reload = stubReload()
  ocrMode = 'loadError'
  setName = 'Swing Jazz'
  const { startCapture, nextCapture } = await openCapture()

  await startCapture()
  await nextCapture()
  const alert = screen.getByRole('alert')
  expect(alert.textContent).toMatch(/could not be loaded/i)
  expect(button('Capture Screen')).toBeTruthy()
  expect(screen.queryByText(/Clear file-queue/)).toBeNull()
  expect(reload).not.toHaveBeenCalled()
  expect(errorSounds()).toHaveLength(1)
})

it('plays the error sound once when automatic capture pauses on an unreadable screenshot', async () => {
  const { database, startCapture, nextCapture } = await openCapture()

  cardLines = ['Not a disc']
  await startCapture()
  await nextCapture()
  expect(
    screen.getByText('Could not detect main stat, substats or set effect.')
  ).toBeTruthy()
  expect(errorSounds()).toHaveLength(1)

  await nextCapture()
  expect(screen.getByText(disc.editor.capturePausedInvalid)).toBeTruthy()
  expect(errorSounds()).toHaveLength(1)
  expect(database.discs.values).toEqual([])
})

it('plays the error sound when automatic capture stops on an OCR recognition error', async () => {
  ocrMode = 'recognizeError'
  setName = 'Swing Jazz'
  const { startCapture, nextCapture } = await openCapture()

  await startCapture()
  await nextCapture()
  const alert = screen.getByRole('alert')
  expect(alert.textContent).toMatch(/could not scan/i)
  expect(button('Capture Screen')).toBeTruthy()
  expect(errorSounds()).toHaveLength(1)
})

it('plays the error sound when saving a captured disc fails and pauses capture', async () => {
  const { database, startCapture, nextCapture } = await openCapture()
  vi.spyOn(database.discs, 'new').mockReturnValue('')

  setName = 'Swing Jazz'
  await startCapture()
  await nextCapture()
  expect(errorSounds()).toHaveLength(0)

  await nextCapture()
  expect(errorSounds()).toHaveLength(1)
  expect(database.discs.values).toEqual([])
})

it('plays the error sound on a manual upload that cannot be read as a disc', async () => {
  await openEditor()
  cardLines = ['Not a disc']
  upload()
  await screen.findByText('Could not detect main stat, substats or set effect.')
  // An effect plays it right after the message appears
  await waitFor(() => expect(errorSounds()).toHaveLength(1))
})

it.each(['recognizeError', 'messageError'] as const)(
  'recovers cleanly when the OCR worker hits %s during recognition',
  async (mode) => {
    setName = 'Swing Jazz'
    await openEditor()
    ocrMode = mode
    upload()
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toMatch(/could not scan/i)
    expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull()
    expect(screen.queryByText(/Clear file-queue/)).toBeNull()
    expect(ocrTerminated).toBeGreaterThanOrEqual(1)

    // The broken worker is not reused; the next scan starts a fresh one.
    const before = ocrCreated
    ocrMode = 'ok'
    upload()
    await waitFor(() => expect(button('Add Disc').disabled).toBe(false))
    expect(ocrCreated).toBeGreaterThan(before)
  }
)
