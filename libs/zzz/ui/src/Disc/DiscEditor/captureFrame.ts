import { readDiscPanel } from '@genshin-optimizer/zzz/disc-scanner'

/** Keep the same live video source for every tick of a capture session. */
export function createFrameReader(stream: MediaStream, signal: AbortSignal) {
  const track = stream.getVideoTracks()[0]
  const video = document.createElement('video')
  video.srcObject = stream
  video.muted = true
  video.playsInline = true
  signal.addEventListener(
    'abort',
    () => {
      video.pause()
      video.srcObject = null
    },
    { once: true }
  )

  return async () => {
    if (signal.aborted || !track || track.readyState === 'ended') return null
    if (video.paused) await video.play()
    if (signal.aborted || !stream.active) return null
    return readDiscPanel(video, video.videoWidth, video.videoHeight)
  }
}
