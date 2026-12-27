export const stopWhileLoading = true

/** Default coordinator, also used explicitly in differential tests. */
export function rustWasm() {
  return new Worker(new URL('./coordinator.mts', import.meta.url), {
    type: 'module',
  })
}

export default rustWasm
