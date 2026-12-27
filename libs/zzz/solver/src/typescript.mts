export const stopWhileLoading = false

export default function createCoordinator() {
  return new Worker(new URL('./coordinator.ts', import.meta.url), {
    type: 'module',
  })
}
