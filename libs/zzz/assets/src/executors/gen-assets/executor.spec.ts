import executor from './executor'

describe.skip('GenAssets Executor', () => {
  it('can run', async () => {
    const output = await executor({ fetchAssets: 'none' })
    expect(output.success).toBe(true)
  })
})
