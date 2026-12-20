import cameraShutterSound from './camera-shutter-01.mp3'
import scanErrorSound from './scan-error.mp3'

let captureShutterAudio: HTMLAudioElement | undefined
let scanErrorAudio: HTMLAudioElement | undefined

export function playCaptureShutterSound() {
  captureShutterAudio ??= new Audio(cameraShutterSound)
  captureShutterAudio.currentTime = 0
  void captureShutterAudio.play().catch(() => {})
}

export function playScanErrorSound() {
  scanErrorAudio ??= new Audio(scanErrorSound)
  scanErrorAudio.currentTime = 0
  void scanErrorAudio.play().catch(() => {})
}
