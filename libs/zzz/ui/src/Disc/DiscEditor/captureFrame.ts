import { readDiscPanel } from '@genshin-optimizer/zzz/disc-scanner'

/** Read the display stream directly, without a temporary screenshot file. */
export async function captureFrameFromStream(
  stream: MediaStream,
  signal: AbortSignal
) {
  const track = stream.getVideoTracks()[0]
  if (signal.aborted || !track || track.readyState === 'ended') return null

  const video = document.createElement('video')
  video.srcObject = stream
  video.muted = true
  video.playsInline = true
  const detach = () => {
    video.srcObject = null
  }
  signal.addEventListener('abort', detach)
  try {
    await video.play()
    if (signal.aborted || !stream.active) return null
    return readDiscPanel(video, video.videoWidth, video.videoHeight)
  } finally {
    signal.removeEventListener('abort', detach)
    detach()
  }
}
