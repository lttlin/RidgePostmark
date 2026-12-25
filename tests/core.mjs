import assert from 'node:assert/strict'
import test from 'node:test'
import core from '../core.js'

const { seedOf, rng, makeView, sameView, titleLayout } = core

test('seeds use NFC, preserve case and reproduce the original sequence', () => {
  const r = rng(seedOf('岚'))
  assert.equal(r(), rng(seedOf('岚'))())
  assert.notEqual(seedOf('me'), seedOf('Me'))
  assert.equal(seedOf('é'), seedOf('e\u0301'))
  assert.equal(seedOf('North Cascades'), 0x4bcc59c9)
})

test('the original six ridges, sun and stars retain their positions', () => {
  const { scene } = makeView('North Cascades', 0, 6)
  assert.deepEqual(scene.sun, [721.3581006973982, 360.52688874071464])
  assert.equal(scene.stars.length, 120)
  assert.equal(scene.stars[0][0], 898.1749231461436)
  assert.equal(scene.layers.length, 6)
  for (const layer of scene.layers) {
    assert.equal(layer.length, 6 * 128)
    assert.equal(layer.at(-1)[0], 1800)
  }
  assert.ok(Math.abs(scene.layers[0][0][1] - 463.8663305822657) < 1e-9)
  assert.ok(Math.abs(scene.layers[5].at(-1)[1] - 945.8691699833427) < 1e-9)
})

test('changing only light reuses the composition and preserves the pinned view', () => {
  const first = makeView('  山  ', 0, 3)
  const second = makeView(first.title, 1, 3, first)
  const third = makeView(first.title, 2, 3, second)
  assert.equal(first.scene, second.scene)
  assert.equal(second.scene, third.scene)
  assert.deepEqual(third.scene, makeView('山', 2, 3).scene)
  assert.equal(first.light, 0)
  assert.equal(first.title, '  山  ')
  assert.ok(!sameView(first, third))
  assert.ok(sameView(first, makeView(first.title, 0, 3, third)))
  const more = makeView(first.title, 0, 10, first)
  assert.equal(first.scene.layers.length, 3)
  assert.equal(more.scene.layers.length, 10)
  assert.ok(!sameView(first, more))
  assert.ok(!sameView(first, makeView('山', 0, 3, first)))
  assert.notDeepEqual(makeView('川', 0, 3, first).scene.sun, first.scene.sun)
})

test('blank titles have a stable caption and retain their exact input', () => {
  for (const title of ['', '   ', '\t\u3000']) {
    const view = makeView(title, 1, 6)
    assert.equal(view.title, title)
    assert.equal(view.caption, '…')
    assert.equal(view.seed, seedOf('…'))
  }
})

test('long titles fit beside the postmark without shortening the seed', () => {
  const measure = (text, size) => [...text].length * size
  assert.deepEqual(titleLayout('云海', measure), { size: 90, lines: ['云海'] })
  const mixed = 'Mountain ridge above the valley'
  const { lines } = titleLayout(mixed, measure)
  assert.equal(lines.length, 2)
  assert.equal(lines.join(' '), mixed)
  for (const title of ['山'.repeat(48), 'W'.repeat(600), '山岚 云海 '.repeat(50)]) {
    const { size, lines } = titleLayout(title, measure)
    assert.equal(lines.length, 2)
    for (const line of lines) assert.ok(measure(line, size) <= 1250)
    assert.equal(lines[1].endsWith('…'), title.length > 48)
    const view = makeView(title, 1, 8)
    assert.equal(view.title, title)
    assert.notEqual(view.seed, makeView(title + '山', 1, 8).seed)
  }
})

test('a wrapped title never splits a combined character', () => {
  const combined = 'e\u0301'
  const measure = (text, size) => [...text.normalize('NFC')].length * size
  const { lines } = titleLayout(combined.repeat(40), measure)
  assert.equal(lines.length, 2)
  assert.equal(lines.join(''), combined.repeat(40))
  assert.ok(lines.every((line) => line.endsWith(combined)))
})
