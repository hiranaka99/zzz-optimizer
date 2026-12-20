import assert from 'node:assert/strict'

// Read the actual set, slot, stat rolls and stat tooltips at each position.
// The seed has distinct cards. Compare both directions even though the window
// is replaced many times, and check that each screen has no holes.
async function walk(page, count, pitch, reverse) {
  const cards = new Map()
  const screens = Array.from(
    { length: Math.ceil(count / 16) },
    (_, i) => i * 16
  )
  if (reverse) screens.reverse()
  for (const offset of screens) {
    await page.evaluate((y) => scrollTo(0, y), (offset / 4) * pitch)
    const last = Math.min(count, offset + 16)
    const range = page.locator(`[aria-setsize="${count}"][aria-posinset]`)
    await page
      .locator(`[aria-posinset="${reverse ? offset + 1 : last}"] input`)
      .waitFor()
    const screen = await range.evaluateAll((items) =>
      items.map((item) => {
        const { top, left, bottom } = item.getBoundingClientRect()
        return {
          pos: Number(item.getAttribute('aria-posinset')),
          top,
          left,
          bottom,
          text:
            item.textContent +
            [...item.querySelectorAll('[title]')].map((e) => e.title).join(','),
        }
      })
    )
    const visible = screen.filter(({ pos }) => pos > offset && pos <= last)
    assert.equal(visible.length, last - offset)
    for (const [i, item] of visible.entries()) {
      assert.equal(item.pos, offset + i + 1)
      assert(item.top >= 0 && item.bottom <= page.viewportSize().height)
      if (i % 4) assert(item.left > visible[i - 1].left)
      else if (i) assert(item.top >= visible[i - 1].bottom)
      cards.set(item.pos, item.text)
    }
  }
  assert.equal(new Set(cards.values()).size, count)
  return cards
}

export async function checkInventory(page, count) {
  assert(count >= 500, 'Use at least 500 discs')
  const viewport = page.viewportSize()
  await page.getByRole('button', { name: 'Edit Disc' }).first().waitFor()
  const card = (position) =>
    page.locator(`[aria-posinset="${position}"][aria-setsize="${count}"]`)
  await page.keyboard.press('End')
  // End must reach the actual final item, even on a fresh visit.
  await card(count).waitFor()
  assert((await card(count).boundingBox()).y < viewport.height)
  await page.keyboard.press('Home')
  await page.waitForFunction(() => window.scrollY === 0)
  await card(1).waitFor()

  const pitch =
    (await card(5).boundingBox()).y - (await card(1).boundingBox()).y
  const down = await walk(page, count, pitch, false)
  const up = await walk(page, count, pitch, true)
  assert.deepEqual(up, down)
  const slot = page
    .getByRole('group', { name: 'Slot', exact: true })
    .getByRole('button', { name: 'Slot 1', exact: true })
  const expected = [...down.values()].filter((text) => text.includes('Slot 1'))
  await slot.click()
  await page.locator(`[aria-setsize="${expected.length}"]`).first().waitFor()
  const filtered = await walk(page, expected.length, pitch, false)
  assert.deepEqual([...filtered.values()], expected)
  await slot.click()
  await page.locator(`[aria-setsize="${count}"]`).first().waitFor()
  await page.evaluate((y) => scrollTo(0, y), 100 * pitch)
  const anchor = card(401)
  const original = await anchor.textContent()
  for (const width of [850, 390, viewport.width]) {
    await page.setViewportSize({ ...viewport, width })
    await page.waitForFunction(
      ([width, position]) => {
        const card = document.querySelector(`[aria-posinset="${position}"]`)
        const rect = card?.getBoundingClientRect()
        return (
          rect &&
          rect.width > 300 &&
          rect.width < width &&
          rect.top > 0 &&
          rect.bottom < innerHeight
        )
      },
      [width, 401],
      { timeout: 5000 }
    )
    assert.equal(await anchor.textContent(), original)
  }

  // When the grid narrows, a focused disc several rows below the top
  // should still be usable without hunting for it by scrolling.
  const active = card(410).getByRole('button', { name: 'Edit Disc' })
  await active.focus()
  for (const [width, columns] of [
    [390, 1],
    [viewport.width, 4],
  ]) {
    await page.setViewportSize({ ...viewport, width })
    await page.waitForFunction(
      (columns) => {
        const active = document.activeElement
        const grid = active.closest('[aria-posinset="410"]')?.parentElement
        const { x, y, width, height } = active.getBoundingClientRect()
        return (
          grid &&
          getComputedStyle(grid).gridTemplateColumns.split(' ').length ===
            columns &&
          active.contains(
            document.elementFromPoint(x + width / 2, y + height / 2)
          )
        )
      },
      columns,
      { timeout: 3000 }
    )
  }
  await page.evaluate((y) => scrollTo(0, y), 100 * pitch)
  const target = card(421)
  const picker = target.getByRole('combobox')
  const setDetails = target.getByRole('button').first()
  const focused = async (control) =>
    assert(await control.evaluate((el) => el === document.activeElement))
  assert((await picker.boundingBox()).y >= viewport.height)
  await card(420).getByRole('button', { name: 'Edit Disc' }).focus()
  await page.keyboard.press('Tab')
  await focused(setDetails)
  const tooltip = page.getByRole('tooltip')
  await tooltip.waitFor()
  assert.equal(
    await setDetails.getAttribute('aria-describedby'),
    await tooltip.getAttribute('id')
  )
  await page.keyboard.press('Escape')
  await tooltip.waitFor({ state: 'hidden' })
  await focused(setDetails)
  await page.keyboard.press('Tab')
  await focused(picker)
  // MUI's focused outlined input adds an aria-hidden zero-width space to
  // the fieldset legend. Compare the same card text in both picker states.
  const cardText = async (card) =>
    (await card.textContent()).replaceAll('\u200b', '')
  const text = await cardText(target)
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
  await card(count).waitFor()
  assert.equal(await picker.count(), 1, 'Scrolling removed the focused disc')
  await focused(picker)
  await page.keyboard.press('Shift+Tab')
  await focused(setDetails)
  await page.keyboard.press('Shift+Tab')
  await focused(card(420).getByRole('button', { name: 'Edit Disc' }))
  await page.keyboard.press('Tab')
  await focused(setDetails)
  await page.keyboard.press('Tab')
  await focused(picker)
  assert.equal(await cardText(target), text)
  assert.equal(
    await target.getByRole('combobox', { name: /Characters/ }).count(),
    1
  )

  await page.keyboard.press('ArrowDown')
  await page.getByRole('option', { name: 'Inventory' }).waitFor()
  await page.keyboard.type('Nicole')
  await page.keyboard.press('Enter')
  assert.equal(await picker.inputValue(), 'Nicole')
  assert.equal(await card(420).getByRole('combobox').inputValue(), 'Inventory')
  await page.keyboard.press('Tab')
  await focused(target.getByRole('button', { name: 'Unlocked' }))
  await page.keyboard.press('Space')
  await focused(target.getByRole('button', { name: 'Locked', exact: true }))
  await page.keyboard.press('Tab')
  const edit = target.getByRole('button', { name: 'Edit Disc' })
  await focused(edit)
  const before = await page.evaluate(() => scrollY)
  await page.keyboard.press('Enter')
  await page.getByText('Before Edit').waitFor()
  const equipped = page
    .getByRole('combobox')
    .and(page.locator('input[value="Nicole"]'))
  await equipped.fill('Anby')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Save Disc' }).click()
  await page.getByText('Before Edit').waitFor({ state: 'hidden' })
  await page.waitForFunction(() => document.activeElement !== document.body)
  await page.keyboard.press('Escape')
  await focused(edit)
  assert.equal(await page.evaluate(() => scrollY), before)
  assert.equal(await picker.inputValue(), 'Anby')
  assert.equal(await cardText(target), text)

  // Hide unequipped discs. Only the disc edited above should survive this
  // filter, regardless of how the browser orders storage keys on reload.
  await page.getByRole('button', { name: 'More filters' }).click()
  await page.getByRole('button', { name: /All Unequipped Discs/ }).click()
  await page.keyboard.press('Escape')
  const only = page.locator('[aria-posinset="1"][aria-setsize="1"]')
  assert.equal(await cardText(only), text)
  await page.goto(new URL('/?lng=de#/discs', page.url()).href)
  await only.getByRole('combobox').waitFor()
  assert.equal(await cardText(only), text)
  assert.equal(
    await only
      .getByRole('button', { name: 'Locked', exact: true })
      .getAttribute('aria-pressed'),
    'true'
  )
  const choice = only.getByRole('combobox')
  assert.equal(await choice.inputValue(), 'Anby')
  await choice.press('ArrowDown')
  await page.getByRole('option', { name: 'Inventar' }).waitFor()
  await page.getByRole('option', { name: 'Anby', exact: true }).waitFor()
}

export async function profileScroll(page, count) {
  await page.getByRole('button', { name: 'Edit Disc' }).first().waitFor()
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  const metrics = async () => {
    const { metrics } = await cdp.send('Performance.getMetrics')
    return Object.fromEntries(metrics.map(({ name, value }) => [name, value]))
  }
  const result = {}
  for (const pass of ['first', 'repeat']) {
    const start = await metrics()
    const stats = await page.evaluate(async (count) => {
      // The old inventory grows in batches. Measure the same distance and
      // wait for the next batch if we reach a temporary end.
      const buttons = [
        ...document.querySelectorAll('button[aria-label="Edit Disc"]'),
      ]
      const tops = buttons.map((b) => b.getBoundingClientRect().top)
      const columns = tops.findIndex((top) => top > tops[0])
      if (columns <= 0) throw Error('Expected at least two rows')
      const pitch = tops[columns] - tops[0]
      const end =
        tops[0] + (Math.ceil(count / columns) - 1) * pitch - innerHeight + 50
      const frame = () => new Promise(requestAnimationFrame)
      const gaps = []
      let blocking = 0
      const observer = new PerformanceObserver((list) => {
        for (const task of list.getEntries()) blocking += task.duration - 50
      })
      observer.observe({ type: 'longtask' })
      const start = await frame()
      let last = start
      let stalled = 0
      let previous = -1
      for (const target of [end, 0]) {
        while (Math.abs(scrollY - target) > 1) {
          // A fast End can leave the old load-more trigger in view. Back up
          // a screen to cross it again if the list has stopped advancing.
          stalled = previous === scrollY ? stalled + 1 : 0
          previous = scrollY
          if (stalled === 12) scrollBy(0, -innerHeight)
          else if (!stalled)
            scrollBy(
              0,
              Math.sign(target - scrollY) *
                Math.min(4 * pitch, Math.abs(target - scrollY))
            )
          const now = await frame()
          if (now - start > 120000) throw Error('Inventory stopped scrolling')
          gaps.push(now - last)
          last = now
        }
        await frame()
        await frame()
      }
      observer.disconnect()
      gaps.sort((a, b) => a - b)
      return {
        p95: Math.round(gaps[Math.floor(0.95 * gaps.length)]),
        blocking: Math.round(blocking),
      }
    }, count)
    const stop = await metrics()
    await cdp.send('HeapProfiler.collectGarbage')
    const { JSHeapUsedSize, Nodes } = await metrics()
    Object.assign(result, {
      [`${pass}FrameP95Ms`]: stats.p95,
      [`${pass}BlockingMs`]: stats.blocking,
      [`${pass}TaskMs`]: Math.round(
        (stop.TaskDuration - start.TaskDuration) * 1000
      ),
      [`${pass}HeapMiB`]: Math.round(JSHeapUsedSize / 2 ** 20),
      [`${pass}Nodes`]: Nodes,
    })
  }
  return result
}
