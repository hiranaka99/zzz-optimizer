import { afterAll, beforeAll } from 'vitest'
import { resetFormulaSheets } from './data/runtime'

// Reset runtime sheet loaders between non-isolated test files so a test that
// forgets to call loadFormulaSheets still fails, while keeping V8's module
// cache warm across the worker.
beforeAll(() => {
  resetFormulaSheets()
})
afterAll(() => {
  resetFormulaSheets()
})
