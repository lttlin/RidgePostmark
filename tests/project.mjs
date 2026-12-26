import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import core from '../core.js'

const { makeView, encodeProject, readProject, projectByteLimit, ProjectError } = core
const sample = JSON.parse(readFileSync(new URL('../docs/two-cards.json', import.meta.url)))
const file = (project) => new Blob([JSON.stringify(project)])
const invalid = { name: 'Error', message: 'projectInvalid' }

test('a saved project is compact and contains only versioned inputs', async () => {
  const { current, reference } = await readProject(file(sample))
  assert.deepEqual(current, makeView('山の朝 · Amanecer', 2, 8))
  assert.deepEqual(reference, makeView('North Cascades', 0, 6))
  const json = encodeProject(current, reference)
  assert.equal(json, JSON.stringify(sample))
  assert.ok(new Blob([json]).size < 256)
  assert.deepEqual(await readProject(new Blob([json])), { current, reference })
})

test('single cards preserve the exact text and seed across languages and whitespace', async () => {
  for (const title of ['', '    ', '\t　', '  晚霞 · 晩霞 · 노을 · Peña 🏔️  ', 'aaa'.repeat(1800)]) {
    const current = makeView(title, 1, 10)
    const json = encodeProject(current)
    assert.equal(JSON.parse(json).reference, null)
    assert.deepEqual(await readProject(new Blob([json])), { current, reference: null })
  }
  const { reference, ...single } = sample
  assert.equal((await readProject(file(single))).reference, null)
})

test('strict validation rejects foreign, malformed and unsupported project files', async () => {
  for (const value of [null, [], {}, 'RidgePostmark', { ...sample, format: 'unknown' },
    { ...sample, version: '1' }, { ...sample, current: null }, { ...sample, path: 'unused' }])
    await assert.rejects(readProject(file(value)), invalid)
  for (const bytes of ['', '{', 'null', '[]', new Uint8Array([255])])
    await assert.rejects(readProject(new Blob([bytes])), invalid)
  const badUTF8 = new Blob([JSON.stringify(sample).split('Amanecer')[0],
    new Uint8Array([255]), JSON.stringify(sample).split('Amanecer')[1]])
  await assert.rejects(readProject(badUTF8), invalid)
  await assert.rejects(readProject(file({ ...sample, version: 2 })), { message: 'projectVersion' })
})

test('one invalid card rejects the whole project without coercion or truncation', async () => {
  for (const slot of ['current', 'reference']) {
    for (const changes of [
      { light: '1' }, { light: -1 }, { light: 3 }, { light: 1.5 },
      { ridges: 2 }, { ridges: 11 }, { ridges: 5.25 }, { ridges: '6' },
      { title: false }, { title: null }, { title: 'two\nlines' }, { title: 'two\rlines' },
      { title: undefined }, { image: 'ignored' }, { seed: 123 },
    ]) {
      const project = { ...sample, [slot]: { ...sample[slot], ...changes } }
      await assert.rejects(readProject(file(project)), invalid)
    }
  }
})

test('the 64 KiB limit counts UTF-8 bytes in both directions, before reading a file', async () => {
  assert.equal(projectByteLimit, 65536)
  const card = { title: '山', light: 0, ridges: 3 }
  const available = projectByteLimit - new Blob([encodeProject(card)]).size
  card.title += 'a'.repeat(available)
  const atLimit = new Blob([encodeProject(card)])
  assert.equal(atLimit.size, projectByteLimit)
  assert.equal((await readProject(atLimit)).current.title, card.title)
  card.title += 'a'
  assert.throws(() => encodeProject(card), { message: 'projectLarge' })
  let read = false
  const oversized = { size: 65537, arrayBuffer() { read = true } }
  await assert.rejects(readProject(oversized), (error) =>
    error instanceof ProjectError && error.message === 'projectLarge')
  assert.equal(read, false)
})
