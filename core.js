'use strict'
function seedOf(name) {
  let n = 719
  for (const c of name.normalize('NFC'))
    n = (Math.imul(n, 31) + c.codePointAt(0)) >>> 0
  return n
}
function rng(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
if (typeof module !== 'undefined') module.exports = { seedOf, rng }
