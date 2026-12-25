import { isLoadError } from '@genshin-optimizer/common/util'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import type {
  CaptureFrame,
  Processed,
} from '@genshin-optimizer/zzz/disc-scanner'
import { ScanningQueue } from '@genshin-optimizer/zzz/disc-scanner'
import { assetMissing, reloadTimeout } from '@genshin-optimizer/zzz/util'
import { useCallback, useEffect, useRef, useState } from 'react'
import { discardIdleOcr, linesFromImage, prewarmOcr } from './ScanningUtil'
import { playScanErrorSound } from './scanSounds'

export type ScanPreview = Omit<Processed, 'disc'> & {
  /** The scan read a disc, but not its set. */
  setMissing: boolean
}

export type ScanError = 'load' | 'failed'

export function useHandleScanningQueue(
  setDiscFromScan: (disc: Partial<ICachedDisc>) => void
) {
  const [queue] = useState(() => new ScanningQueue(linesFromImage))

  const [{ processedNum, outstandingNum, scanningNum }, setScanningData] =
    useState({ processedNum: 0, outstandingNum: 0, scanningNum: 0 })
  const [scannedData, setScannedData] = useState<ScanPreview>()
  const [scanError, setScanError] = useState<ScanError>()
  const reloadTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const queueTotal = processedNum + outstandingNum + scanningNum
  const queueBusy = !!(processedNum || outstandingNum || scanningNum)

  const clearScanError = useCallback(() => {
    clearTimeout(reloadTimer.current)
    reloadTimer.current = undefined
    setScanError(undefined)
  }, [])

  const addCapture = useCallback(
    (panel: CaptureFrame) => {
      clearScanError()
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
      queue.addFiles([{ panel, fName: `screen-capture-${timestamp}.png` }])
    },
    [clearScanError, queue]
  )

  const uploadFiles = useCallback(
    (files?: FileList | File[] | null) => {
      if (!files?.length) return
      clearScanError()
      queue.addFiles(Array.from(files, (f) => ({ f, fName: f.name })))
    },
    [clearScanError, queue]
  )

  const clearQueue = useCallback(() => {
    clearScanError()
    discardIdleOcr()
    queue.clearQueue()
    setScannedData(undefined)
  }, [clearScanError, queue])

  const warmOcr = useCallback(() => prewarmOcr(queue.signal), [queue])

  const clearScannedData = useCallback(() => {
    clearScanError()
    setScannedData(undefined)
  }, [clearScanError])

  useEffect(() => {
    queue.callback = setScanningData
    queue.onError = (error) => {
      clearTimeout(reloadTimer.current)
      reloadTimer.current = undefined
      if (isLoadError(error)) {
        if (assetMissing()) {
          reloadTimer.current = setTimeout(
            () => setScanError('load'),
            reloadTimeout
          )
        } else {
          setScanError('load')
        }
      } else {
        setScanError('failed')
      }
    }
    return () => {
      clearTimeout(reloadTimer.current)
      reloadTimer.current = undefined
      queue.callback = () => {}
      queue.onError = () => {}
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
    scanError,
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
