import { ImageProcessor, type ScanSource } from './prepareImage'

const processor = new ImageProcessor()
type Request = { id: number; source: ScanSource; debug: boolean }
// If a frame cannot be decoded in this realm, even its job ID is unavailable.
self.onmessageerror = () => self.postMessage(null)
self.onmessage = async ({ data }: MessageEvent<Request>) => {
  const { id, source, debug } = data
  try {
    const result = await processor.prepare(source, debug)
    self.postMessage({ id, result }, { transfer: [result.ocr] })
  } catch {
    // Let the page try its native decoder and canvas implementation.
    self.postMessage({ id })
  } finally {
    if ('close' in source) source.close()
  }
}
