import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

test('the optional browser check uses a temporary profile and an isolated password store', () => {
  // Inspect the command without starting a browser during the Node test suite.
  const source = readFileSync(new URL('./browser/run.mjs', import.meta.url), 'utf8')
  const launch = source.slice(source.indexOf('spawn(chrome,'), source.indexOf('child.stderr'))
  for (const flag of ['--use-mock-keychain', '--password-store=basic', '--disable-sync']) {
    assert.ok(launch.includes("'" + flag + "'"), flag)
  }
  assert.ok(launch.includes("'--user-data-dir=' + join(dir, 'profile')"))
  assert.match(launch, /env:\s*\{\s*HOME: dir, TMPDIR: dir, LANG: 'en_US.UTF-8'\s*\}/)
  assert.doesNotMatch(launch, /process\.env/)
})
