import type { CaptureFrame } from '@genshin-optimizer/zzz/disc-scanner'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createFrameReader } from './captureFrame'
import { playCaptureShutterSound } from './scanSounds'

export const CAPTURE_INTERVAL_MS = 5000

export type CapturePhase = 'countdown' | 'paused'
export type CycleTickResult = 'proceed' | 'pause'

export function useGameCapture({
  onShow,
  onCapture,
  queueBusy,
  onCycleTick,
}: {
  onShow: () => void
  onCapture: (panel: CaptureFrame) => void
  queueBusy: boolean
  onCycleTick: () => CycleTickResult
}) {
  const [capturePhase, setCapturePhase] = useState<CapturePhase | null>(null)
  const [captureDeadlineAt, setCaptureDeadlineAt] = useState<number | null>(
    null
  )

  const sessionRef = useRef<{
    controller: AbortController
    readFrame?: ReturnType<typeof createFrameReader>
  } | null>(null)
  const cycleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const capturePhaseRef = useRef(capturePhase)
  capturePhaseRef.current = capturePhase

  const runCycleTickRef = useRef<() => Promise<void>>(async () => {})

  const onCycleTickRef = useRef(onCycleTick)
  onCycleTickRef.current = onCycleTick

  const isCapturing = capturePhase !== null

  const clearCycleTimer = useCallback(() => {
    if (cycleTimerRef.current !== null) {
      clearTimeout(cycleTimerRef.current)
      cycleTimerRef.current = null
    }
  }, [])

  const scheduleCycleTimer = useCallback(() => {
    clearCycleTimer()
    setCapturePhase('countdown')
    setCaptureDeadlineAt(Date.now() + CAPTURE_INTERVAL_MS)

    cycleTimerRef.current = setTimeout(() => {
      cycleTimerRef.current = null
      void runCycleTickRef.current()
    }, CAPTURE_INTERVAL_MS)
  }, [clearCycleTimer])

  const runCycleTick = useCallback(async () => {
    const session = sessionRef.current
    if (!session?.readFrame) return
    if (capturePhaseRef.current === 'paused') return

    if (queueBusy) {
      scheduleCycleTimer()
      return
    }

    if (onCycleTickRef.current() === 'pause') {
      clearCycleTimer()
      setCaptureDeadlineAt(null)
      setCapturePhase('paused')
      return
    }

    const { signal } = session.controller
    try {
      const panel = await session.readFrame()
      if (panel && !signal.aborted) {
        playCaptureShutterSound()
        onCapture(panel)
      } else if (panel && 'close' in panel) panel.close()
    } catch (error) {
      if (!signal.aborted) console.error('Failed to capture screenshot:', error)
    }
    if (!signal.aborted) scheduleCycleTimer()
  }, [onCapture, clearCycleTimer, queueBusy, scheduleCycleTimer])

  runCycleTickRef.current = runCycleTick

  const stopCapture = useCallback(() => {
    clearCycleTimer()
    sessionRef.current?.controller.abort()
    sessionRef.current = null
    setCapturePhase(null)
    setCaptureDeadlineAt(null)
  }, [clearCycleTimer])

  const startCapture = useCallback(async () => {
    stopCapture()
    const controller = new AbortController()
    const { signal } = controller
    try {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        alert(
          'Screen capture is not supported in this browser. Please use a modern browser like Chrome, Firefox, or Edge.'
        )
        return
      }

      sessionRef.current = { controller }
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
      })

      if (signal.aborted) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }

      signal.addEventListener(
        'abort',
        () => stream.getTracks().forEach((track) => track.stop()),
        { once: true }
      )
      sessionRef.current.readFrame = createFrameReader(stream, signal)
      onShow()
      scheduleCycleTimer()

      const videoTrack = stream.getVideoTracks()[0]
      if (videoTrack) {
        videoTrack.addEventListener('ended', stopCapture, {
          once: true,
          signal,
        })
      }
    } catch (error) {
      if (signal.aborted) return
      console.error('Failed to start screen capture:', error)
      stopCapture()
      if (error instanceof Error && error.name === 'NotAllowedError') {
        alert(
          'Screen capture permission was denied. Please allow screen sharing to use this feature.'
        )
      } else {
        alert(
          'Failed to start screen capture. Please ensure you grant permission to share your screen.'
        )
      }
    }
  }, [onShow, scheduleCycleTimer, stopCapture])

  useEffect(() => () => stopCapture(), [stopCapture])

  return {
    capturePhase,
    captureDeadlineAt,
    isCapturing,
    startCapture,
    stopCapture,
    scheduleCycleTimer,
  }
}
