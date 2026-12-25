import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import core from '../core.js'
import messages from '../locales.js'

const { detectLanguage } = core

test('explicit scripts take priority over Chinese regions', () => {
  for (const tag of ['zh-Hans-TW', 'zh-hans-HK', 'ZH_HANS_MO', 'zh-CN', 'zh-SG', 'zh'])
    assert.equal(detectLanguage([tag]), 'zh-Hans', tag)
  for (const tag of ['zh-Hant-CN', 'zh-Hant', 'zh-HK', 'zh-tw', 'ZH_mo'])
    assert.equal(detectLanguage([tag]), 'zh-Hant', tag)
})

test('automatic mode uses the first supported locale, then the browser fallback', () => {
  assert.equal(detectLanguage(['de', 'ja-JP', 'zh-TW'], 'en'), 'ja')
  assert.equal(detectLanguage(['es-419', 'en-GB']), 'es')
  assert.equal(detectLanguage(['en-AU', 'ko-KR']), 'en')
  assert.equal(detectLanguage([], 'ko-KR'), 'ko')
  assert.equal(detectLanguage(undefined, 'es-MX'), 'es')
  assert.equal(detectLanguage([null, 'esoteric', 'fr-FR'], 'fr'), 'en')
  assert.equal(detectLanguage(), 'en')
})

test('the native menu, static labels and all six message sets agree', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  const menu = html.match(/<select id="lang".*?<\/select>/s)[0]
  const options = [...menu.matchAll(/option value="(.*?)"/g)].map((match) => match[1])
  assert.deepEqual(options, ['auto', 'en', 'zh-Hans', 'zh-Hant', 'ja', 'ko', 'es'])
  assert.deepEqual(Object.keys(messages), options.slice(1))
  const keys = Object.keys(messages.en).sort()
  for (const match of html.matchAll(/data-i18n="(.*?)"/g))
    assert.ok(keys.includes(match[1]), match[1])
  for (const [lang, t] of Object.entries(messages)) {
    assert.deepEqual(Object.keys(t).sort(), keys, lang)
    assert.match(t.count, /\{n\}/)
    assert.equal(t.lights.length, 3)
    assert.equal(new Set(t.lights).size, 3)
    for (const text of Object.values(t).flat()) assert.ok(text.trim(), lang)
  }
})
