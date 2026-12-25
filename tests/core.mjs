import assert from 'node:assert/strict'
import test from 'node:test'
import core from '../core.js'
const { seedOf, rng } = core
test('RidgePostmark · seedOf rng', () => {
  const r = rng(seedOf('岚'))
  assert.equal(r(), rng(seedOf('岚'))())
  assert.notEqual(seedOf('me'), seedOf('Me'))
  assert.equal(seedOf('é'), seedOf('e\u0301'))
})
