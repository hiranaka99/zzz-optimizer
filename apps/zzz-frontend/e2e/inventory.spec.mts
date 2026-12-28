import { readFile } from 'node:fs/promises'
import { expect, test } from './site.mjs'

test('A downloaded backup restores equipment and search results in an empty slot', async ({
  site,
}) => {
  const { page } = site
  await site.open('Optimize')
  await site.search()
  await site.openFromHeader('Settings')

  const downloads = page.getByRole('button', { name: 'Download', exact: true })
  async function download(index: number) {
    const pending = page.waitForEvent('download')
    await downloads.nth(index).click()
    return readFile(await (await pending).path())
  }

  const bytes = await download(0)
  const original = JSON.parse(bytes.toString())
  const build = original.generatedBuildList[0].builds[0]
  expect(build.wengineId).toBe(original.wengines[0].id)
  expect(Object.keys(build.discIds)).toHaveLength(6)

  await expect(downloads.nth(1)).toBeDisabled()
  await page.getByRole('button', { name: 'Upload', exact: true }).nth(1).click()
  const dialog = page.getByRole('dialog', { name: 'Database Upload' })
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: bytes,
  })
  await dialog.getByRole('button', { name: 'Update Database' }).click()
  await expect(dialog).toBeHidden()
  await page.reload()

  const restored = JSON.parse((await download(1)).toString())
  const byId = (a: { id: string }, b: { id: string }) =>
    a.id.localeCompare(b.id)
  expect(restored.discs.sort(byId)).toEqual(original.discs.sort(byId))
  expect(restored.wengines).toEqual(original.wengines)
  expect(restored.characters).toEqual(original.characters)
  expect(restored.teams).toEqual(original.teams)
  expect(restored.generatedBuildList).toEqual(original.generatedBuildList)
})

for (const [name, prefix] of [
  ['Discs', 'zzz_disc_'],
  ['W-Engines', 'zzz_wengine_'],
] as const)
  test(`${name} keep Tab order across cards as the owner picker activates`, async ({
    site,
  }) => {
    const { page } = site
    await site.open(name)
    await page.evaluate((prefix) => {
      const copy = JSON.parse(localStorage.getItem(`${prefix}0`)!)
      copy.location = ''
      for (let i = 100; i < 500; i++)
        localStorage.setItem(prefix + i, JSON.stringify(copy))
    }, prefix)
    await page.reload()
    const first = page.locator('[aria-posinset="1"][aria-setsize]')
    const total = Number(await first.getAttribute('aria-setsize'))
    expect(total).toBeGreaterThan(400)
    const card = (i: number) =>
      page.locator(`[aria-setsize="${total}"][aria-posinset="${i}"]`)
    await page.keyboard.press('End')
    await expect(card(total)).toBeInViewport()
    await expect(first).toHaveCount(0)

    const previous = card(total - 1).getByRole('button', { name: /^Edit / })
    const details = card(total).getByRole('button').first()
    const picker = card(total).getByRole('combobox')
    await previous.focus()
    await page.keyboard.press('Tab')
    await expect(details).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(picker).toBeFocused()
    await expect(picker).toBeEditable()
    await page.keyboard.press('Shift+Tab')
    await expect(details).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(previous).toBeFocused()
  })
