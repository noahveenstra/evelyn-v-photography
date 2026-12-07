import assert from 'node:assert/strict'

// Uses the guarded Worker and synthetic admin established by the browser suite.
export async function checkEditorKeyboard(page, origin) {
  const focused = (locator) => locator.evaluate(node => node === document.activeElement)
  async function tabTo(control) {
    for (let n = 0; n < 50; n++) {
      if (await focused(control)) return
      await page.keyboard.press('Tab')
    }
    assert.fail('Control could not be reached by Tab: ' + control)
  }
  const button = name => page.getByRole('button', { name, exact: true })
  const status = page.getByRole('status')
  const headings = page.getByRole('textbox', { name: 'Headline', exact: true })
  await page.goto(origin + '/api/v1/admin/content')
  await status.getByText('Saved draft loaded').waitFor()
  const newId = page.getByRole('textbox', { name: 'Page address' })
  await tabTo(newId)
  await page.keyboard.type('keyboard-fixture')
  await page.keyboard.press('Tab')
  assert.ok(await focused(button('Create page')))
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => document.querySelector('#pages').value === 'keyboard-fixture' && !document.querySelector('#controls').disabled)
  assert.ok(await focused(button('Create page')), 'Create should retain focus when controls are re-enabled')
  for (const [width, endKey, preview] of [[1440, 'Home', '1200'], [768, 't', '768'], [320, 'End', '375']]) {
    await page.setViewportSize({width, height: 850})
    const select = page.getByRole('combobox', { name: 'Preview width' })
    await tabTo(select)
    await page.keyboard.press(endKey)
    assert.equal(await select.inputValue(), preview)
    await tabTo(button('Add copy section'))
    await page.keyboard.press('Enter')
    const headline = headings.last()
    assert.ok(await focused(headline), 'Add should focus the new editable headline')
    assert.ok(await headline.evaluate(node => node.matches(':focus-visible')))
    await page.keyboard.type('Fixture ' + width)
    await page.keyboard.press('Tab')
    assert.ok(await focused(page.getByRole('textbox', {name: 'Body', exact: true}).last()))
    await page.keyboard.type('Synthetic body')
    await status.getByText('Draft saved').waitFor()
    const tree = await page.locator('#canvas').ariaSnapshot()
    for (const name of ['Headline', 'Body']) assert.ok(tree.includes('textbox "' + name + '"'))
    assert.ok(tree.includes('button "Choose library photo"'))
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  const sections = page.locator('#canvas section')
  await tabTo(sections.last().getByRole('button', {name: 'Move up'}))
  await page.keyboard.press('Space')
  assert.equal(await headings.nth(1).inputValue(), 'Fixture 320')
  assert.ok(await focused(headings.nth(1)), 'Reordering should retain focus in the moved section')
  await tabTo(sections.nth(1).getByRole('button', {name: 'Remove'}))
  await page.keyboard.press('Enter')
  assert.equal(await headings.nth(1).inputValue(), 'Fixture 768')
  assert.ok(await focused(headings.nth(1)), 'Removing should focus the adjacent surviving section')
  await tabTo(button('Publish page'))
  await page.keyboard.press('Enter')
  await status.getByText('Published', {exact:true}).waitFor()
  assert.ok(await focused(button('Publish page')))
  for (let count = 2; count > 0; count--) {
    await tabTo(sections.last().getByRole('button', {name: 'Remove'}))
    await page.keyboard.press('Enter')
    assert.equal(await sections.count(), count - 1)
  }
  assert.ok(await focused(button('Add copy section')), 'Removing the last section should return focus to Add')
  await tabTo(button('Undo'))
  await page.keyboard.press('Space')
  assert.equal(await sections.count(), 1)
  await tabTo(button('Redo'))
  await page.keyboard.press('Space')
  assert.equal(await sections.count(), 0)
  await status.getByText('Draft saved').waitFor()
}
