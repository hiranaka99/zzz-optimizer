export async function fetchJsonFromUrl(
  url: string,
  debug = false
): Promise<unknown> {
  if (debug) console.log('Fetching', url)
  const response = await fetch(url)
  if (!response.ok) {
    await response.body?.cancel()
    throw new Error(`HTTP ${response.status} fetching ${url}`)
  }
  try {
    return await response.json()
  } catch (error) {
    throw new Error(
      `Failed to parse JSON from ${url}: ${(error as Error).message}`
    )
  }
}
