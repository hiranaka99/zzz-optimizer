import { configure } from '@testing-library/react'

// Whatever loads first imports its page cold, which takes seconds on a busy CI
// worker. Keep `testTimeout` in vite.config.mts longer than this and the 60s
// waits of the Agent editor, so a failed wait reports its own error.
configure({ asyncUtilTimeout: 20_000 })

// jsdom has neither, and a test of the image plugin runs without jsdom
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (typeof Element !== 'undefined')
  Element.prototype.scrollIntoView ??= () => {}
