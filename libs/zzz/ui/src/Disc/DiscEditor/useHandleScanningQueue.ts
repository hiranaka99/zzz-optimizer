import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import type {
  CaptureFrame,
  Processed,
} from '@genshin-optimizer/zzz/disc-scanner'
import { ScanningQueue } from '@genshin-optimizer/zzz/disc-scanner'
import { useCallback, useEffect, useState } from 'react'
import { discardIdleOcr, linesFromImage, prewarmOcr } from './ScanningUtil'
import { playScanErrorSound } from './scanSounds'

export type ScanPreview = Omit<Processed, 'disc'> & {
  /** The scan read a disc, but not its set. */
  setMissing: boolean
}

export function useHandleScanningQueue(
  setDiscFromScan: (disc: Partial<ICachedDisc>) => void
) {
  const [queue] = useState(() => new ScanningQueue(linesFromImage))

  const [{ processedNum, outstandingNum, scanningNum }, setScanningData] =
    useState({ processedNum: 0, outstandingNum: 0, scanningNum: 0 })
  const [scannedData, setScannedData] = useState<ScanPreview>()

  const queueTotal = processedNum + outstandingNum + scanningNum
  const queueBusy = !!(processedNum || outstandingNum || scanningNum)

  const addCapture = useCallback(
    (panel: CaptureFrame) => {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
      queue.addFiles([{ panel, fName: `screen-capture-${timestamp}.png` }])
    },
    [queue]
  )

  const uploadFiles = useCallback(
    (files?: FileList | File[] | null) => {
      if (!files) return
      queue.addFiles(Array.from(files, (f) => ({ f, fName: f.name })))
    },
    [queue]
  )

  const clearQueue = useCallback(() => {
    discardIdleOcr()
    queue.clearQueue()
    setScannedData(undefined)
  }, [queue])

  const warmOcr = useCallback(() => prewarmOcr(queue.signal), [queue])

  const clearScannedData = useCallback(() => {
    setScannedData(undefined)
  }, [])

  useEffect(() => {
    queue.callback = setScanningData
    return () => {
      queue.callback = () => {}
      if (queue.isScanning) discardIdleOcr()
      queue.clearQueue()
    }
  }, [queue])

  useEffect(() => {
    if (!processedNum || scannedData) return
    const processed = queue.shiftProcessed()
    if (!processed) return
    const { disc: scannedDisc, ...rest } = processed
    setScannedData({
      ...rest,
      setMissing: !!scannedDisc && !scannedDisc.setKey,
    })
    setDiscFromScan((scannedDisc ?? {}) as Partial<ICachedDisc>)
    if (!scannedDisc && rest.texts.length > 0) {
      playScanErrorSound()
    }
  }, [queue, processedNum, scannedData, setDiscFromScan])

  return {
    scannedData,
    processedNum,
    scanningNum,
    queueTotal,
    queueBusy,
    hasUploads: queue.hasUploads,
    addCapture,
    warmOcr,
    uploadFiles,
    setScanDebug: (enabled: boolean) => {
      queue.debug = enabled
    },
    clearQueue,
    clearScannedData,
  }
}
