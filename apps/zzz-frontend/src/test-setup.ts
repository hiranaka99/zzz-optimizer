import '../../../tools/testing/dom'
import { configure } from '@testing-library/react'

// Whatever loads first imports its page cold, which takes seconds on a busy CI
// worker. Keep `testTimeout` in vite.config.mts longer than this and the 60s
// waits of the Agent editor, so a failed wait reports its own error.
configure({ asyncUtilTimeout: 20_000 })
