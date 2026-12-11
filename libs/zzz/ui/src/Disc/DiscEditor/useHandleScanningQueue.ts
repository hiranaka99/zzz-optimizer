import { shouldShowDevComponents } from '@genshin-optimizer/common/util'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import type { Processed } from '@genshin-optimizer/zzz/disc-scanner'
import { ScanningQueue } from '@genshin-optimizer/zzz/disc-scanner'
import { useCallback, useEffect, useState } from 'react'
import { linesFromImage } from './ScanningUtil'
import { playScanErrorSound } from './scanSounds'

export type ScanPreview = Omit<Processed, 'disc'>

export function useHandleScanningQueue(
  onShow: () => void,
  setDiscFromScan: (disc: Partial<ICachedDisc>) => void
) {
  const [queue] = useState(
    () => new ScanningQueue(linesFromImage, shouldShowDevComponents)
  )

  const [{ processedNum, outstandingNum, scanningNum }, setScanningData] =
    useState({ processedNum: 0, outstandingNum: 0, scanningNum: 0 })
  const [scannedData, setScannedData] = useState<ScanPreview>()

  const queueTotal = processedNum + outstandingNum + scanningNum
  const queueBusy = !!(processedNum || outstandingNum || scanningNum)

  const addCapture = useCallback(
    (panel: ImageData) => {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
      queue.addFiles([{ panel, fName: `screen-capture-${timestamp}.png` }])
    },
    [queue]
  )

  const uploadFiles = useCallback(
    (files?: FileList | null) => {
      if (!files) return
      onShow()
      queue.addFiles(Array.from(files, (f) => ({ f, fName: f.name })))
    },
    [onShow, queue]
  )

  const clearQueue = useCallback(() => {
    queue.clearQueue()
  }, [queue])

  const clearScannedData = useCallback(() => {
    setScannedData(undefined)
  }, [])

  useEffect(() => {
    queue.callback = setScanningData
    return () => {
      queue.callback = () => {}
      queue.clearQueue()
    }
  }, [queue])

  useEffect(() => {
    if (!processedNum || scannedData) return
    const processed = queue.shiftProcessed()
    if (!processed) return
    const { disc: scannedDisc, ...rest } = processed
    setScannedData(rest)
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
    addCapture,
    uploadFiles,
    clearQueue,
    clearScannedData,
  }
}
