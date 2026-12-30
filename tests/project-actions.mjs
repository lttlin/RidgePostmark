import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import core from '../core.js'
import messages from '../locales.js'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const sample = read('../docs/two-cards.json')
const script = read('../app.js')

// Plain Node stand-ins for inputs and draw calls. No browser, storage, file
// picker or network is involved. Run the application's actual event handlers.
function editor() {
  let focused, download, blob
  function element() {
    const noop = () => {}
    const context = {
      createLinearGradient() {
        return { addColorStop: (offset, color) => { if (offset === 0) this.sky = color } }
      },
      beginPath: noop, closePath: noop, fill: noop, fillRect: noop,
      moveTo() { this.ridges++ }, lineTo: noop, save: noop, restore: noop,
      measureText: (text) => ({ width: text.length * 12 }),
      arc(x, y) {
        this.sun = [x, y]
        this.ridges = 0
      },
      panels: [],
      drawImage(source, x, y) {
        const { sun, sky, ridges, caption, text } = source.getContext()
        this.sun = sun
        this.panels.push({ x, y, width: source.width, height: source.height, sun, sky, ridges, caption, text })
      },
      fillText(text, x) {
        if (x === 82) this.caption = text
        this.text = text
      },
    }
    context.canvas = {
      width: 1800, height: 1125,
      classList: { toggle: noop },
      setAttribute: noop, removeAttribute(name) { delete this[name] },
      addEventListener(type, fn) { this['on' + type] = fn },
      focus() { focused = this },
      click() { if (this.download) download = this.download },
      getContext: () => context, remove: noop,
      toBlob(done) { done({ width: context.canvas.width, height: context.canvas.height, context }) },
      toDataURL: () => 'thumbnail:' + context.sun,
      showModal() { this.open = true },
      close() { this.open = false },
    }
    return context.canvas
  }
  const elements = {}
  for (const match of read('../index.html').matchAll(/\bid="([^"]+)"/g))
    elements[match[1]] = element()
  const { sky, name, fog, projectFile, projectPreview, lang } = elements
  sky.options = [{}, {}, {}]
  sky.value = '0'
  name.value = 'North Cascades'
  fog.value = '6'
  const document = {
    getElementById: (id) => elements[id],
    documentElement: {}, querySelectorAll: () => [], querySelector: element,
    createElement: element, body: { append() {} },
  }
  runInNewContext(script, {
    ...core, messages, document, navigator: { language: 'en' },
    window: { addEventListener() {} }, Blob, setTimeout() {},
    URL: { createObjectURL(value) { blob = value; return 'blob:local' } },
  })
  return {
    ...elements,
    focus: () => focused,
    lang(value) { lang.value = value; lang.onchange() },
    edit(value) { name.value = value; name.oninput() },
    async choose(file) {
      projectFile.files = [typeof file === 'string' ? new Blob([file]) : file]
      await projectFile.onchange()
      assert.equal(projectFile.value, '')
    },
    async png(id) {
      download = blob = undefined
      await elements[id].onclick()
      return { ...blob, download }
    },
    async saved() {
      elements.saveProject.onclick()
      assert.equal(download, 'ridge-postmark.json')
      assert.equal(blob.type, 'application/json')
      return JSON.parse(await blob.text())
    },
    open: () => !!projectPreview.open,
  }
}

test('preview, language switch, cancel and Escape leave both cards untouched', async () => {
  const ui = editor()
  ui.pin.onclick()
  ui.edit('  First draft  ')
  const before = await ui.saved()
  const thumbnail = ui.memory.src
  const art = ui.art.toDataURL()
  await ui.choose(sample)
  assert.ok(ui.open())
  assert.equal(ui.focus(), ui.cancelProject)
  assert.equal(ui.previewCurrentTitle.textContent, '山の朝 · Amanecer')
  assert.equal(ui.previewReferenceTitle.textContent, 'North Cascades')
  assert.equal(ui.art.toDataURL(), art)
  ui.lang('zh-Hans')
  assert.equal(ui.previewCurrentDetails.textContent, '极光 · 8 层山峦')
  ui.cancelProject.onclick()
  assert.equal(ui.focus(), ui.openProject)
  assert.equal(ui.memory.src, thumbnail)
  assert.deepEqual(await ui.saved(), before)
  await ui.choose(sample)
  ui.projectPreview.oncancel({ preventDefault() {} })
  assert.equal(ui.open(), false)
  assert.deepEqual(await ui.saved(), before)
})

test('confirmation restores editable cards, undo restores the prior pair until edited', async () => {
  const ui = editor()
  ui.edit('    ')
  ui.pin.onclick()
  ui.edit('Before')
  const before = await ui.saved()
  await ui.choose(sample)
  ui.confirmProject.onclick()
  assert.equal(ui.open(), false)
  assert.equal(ui.name.value, '山の朝 · Amanecer')
  assert.equal(ui.details.textContent, 'Apricot · 6 ridges')
  assert.deepEqual(await ui.saved(), JSON.parse(sample))
  assert.equal(ui.undoProject.hidden, false)
  ui.undoProject.onclick()
  assert.deepEqual(await ui.saved(), before)
  assert.equal(ui.undoProject.hidden, true)
  await ui.choose(sample)
  ui.confirmProject.onclick()
  ui.swap.onclick()
  assert.equal(ui.undoProject.hidden, true)
  assert.equal(ui.name.value, 'North Cascades')
  assert.equal(ui.label.textContent, '山の朝 · Amanecer')
  ui.restore.onclick()
  assert.equal(ui.name.value, '山の朝 · Amanecer')
})

test('no reference clears the old pin only on confirmation, and can be undone', async () => {
  const ui = editor()
  ui.pin.onclick()
  const before = await ui.saved()
  const single = core.encodeProject(core.makeView('   ', 1, 3))
  await ui.choose(single)
  assert.ok(ui.previewReferenceCard.hidden)
  assert.equal(ui.projectWarning.textContent, messages.en.projectNoReference)
  assert.ok(ui.memory.src)
  ui.confirmProject.onclick()
  assert.equal(ui.name.value, '   ')
  assert.ok(ui.compare.hidden)
  assert.ok(!ui.memory.src)
  ui.undoProject.onclick()
  assert.deepEqual(await ui.saved(), before)
})

test('a failed or superseded read cannot change the active work or a newer preview', async () => {
  const ui = editor()
  ui.pin.onclick()
  ui.edit('Still editing')
  const before = await ui.saved()
  for (const [file, expected] of [
    ['{', 'projectInvalid'], [{ size: 65537 }, 'projectLarge'],
    [{ size: 15, arrayBuffer() { throw Error('read error') } }, 'projectReadFailed'],
  ]) {
    await ui.choose(file)
    assert.equal(ui.projectStatus.textContent, messages.en[expected])
    assert.ok(!ui.open())
    assert.deepEqual(await ui.saved(), before)
  }
  let finish
  const slow = ui.choose({ size: 1, arrayBuffer: () => new Promise((done) => { finish = done }) })
  await ui.choose(sample)
  finish(new Uint8Array([0]))
  await slow
  assert.ok(ui.open())
  assert.equal(ui.previewCurrentTitle.textContent, '山の朝 · Amanecer')
  ui.cancelProject.onclick()
  assert.deepEqual(await ui.saved(), before)
})

test('PNG export after opening uses the imported scene without consuming undo', async () => {
  const ui = editor()
  await ui.choose(sample)
  ui.confirmProject.onclick()
  const project = await ui.saved()
  const single = await ui.png('save')
  assert.equal(single.download, 'ridge-postmark.png')
  assert.deepEqual([single.width, single.height], [1800, 1125])
  assert.deepEqual(single.context.sun, core.makeView('山の朝 · Amanecer', 2, 8).scene.sun)
  const strip = await ui.png('triptych')
  assert.equal(strip.download, 'ridge-postmark-triptych.png')
  assert.deepEqual([strip.width, strip.height], [5400, 1125])
  assert.deepEqual(strip.context.panels.map((panel) => panel.x), [0, 1800, 3600])
  assert.equal(new Set(strip.context.panels.map((panel) => panel.sky)).size, 3)
  for (const panel of strip.context.panels) {
    assert.deepEqual(panel.sun, single.context.sun)
    assert.equal(panel.text, single.context.text)
  }
  assert.deepEqual(await ui.saved(), project)
  assert.equal(ui.undoProject.hidden, false)
})

test('an unavailable preview canvas leaves the previous project intact', async () => {
  const ui = editor()
  ui.pin.onclick()
  ui.edit('Unchanged')
  const before = await ui.saved()
  ui.previewReference.getContext = () => null
  await ui.choose(sample)
  assert.equal(ui.open(), false)
  assert.equal(ui.projectStatus.textContent, messages.en.projectReadFailed)
  assert.deepEqual(await ui.saved(), before)
})

test('pair matches the full-size singles, follows swap and preserves project undo', async () => {
  const ui = editor()
  const single = async (x) => {
    const { width, height, context } = await ui.png('save')
    const { sun, sky, ridges, caption, text } = context
    return { x, y: 0, width, height, sun, sky, ridges, caption, text }
  }
  const left = await single(0) // The default postcard is the sample's reference.
  await ui.choose(sample)
  ui.confirmProject.onclick()
  const right = await single(1800)
  const pair = await ui.png('pair')
  assert.equal(pair.download, 'ridge-postmark-pair.png')
  assert.deepEqual([pair.width, pair.height], [3600, 1125])
  assert.deepEqual(pair.context.panels, [left, right])
  assert.deepEqual(await ui.saved(), JSON.parse(sample))
  assert.equal(ui.undoProject.hidden, false)
  ui.lang('zh-Hans')
  assert.equal(ui.exportStatus.textContent, messages['zh-Hans'].pairReady)
  assert.equal(ui.pairSize.textContent, '3600 × 1125 像素')
  ui.swap.onclick()
  const swapped = await ui.png('pair')
  assert.deepEqual(swapped.context.panels, [{ ...right, x: 0 }, { ...left, x: 1800 }])
})

test('pair requires a pin and discards an encode if the pin is cleared', async () => {
  const ui = editor()
  assert.equal((await ui.png('pair')).download, undefined)
  ui.pin.onclick()
  assert.equal(ui.pair.hidden, false)
  assert.equal(ui.pair.disabled, false)
  const same = await ui.png('pair')
  assert.equal(same.context.panels[0].text, same.context.panels[1].text)
  ui.edit('Other postcard')
  const pending = ui.png('pair')
  ui.clear.onclick()
  assert.equal((await pending).download, undefined)
  assert.equal(ui.pair.hidden, true)
  assert.equal(ui.pair.disabled, true)
  assert.equal((await ui.png('pair')).download, undefined)
  assert.equal((await ui.png('save')).download, 'ridge-postmark.png')
})
