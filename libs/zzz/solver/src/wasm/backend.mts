export const stopWhileLoading = true

/** Pass as createBuildSolver({ experimentalBackend: rustWasm }). */
export function rustWasm() {
  return new Worker(new URL('./coordinator.mts', import.meta.url), {
    type: 'module',
  })
}

export default rustWasm
