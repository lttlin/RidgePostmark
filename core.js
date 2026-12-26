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

// Keep the original sequence of random draws, independent of the light.
function compose(seed, ridges) {
  const rand = rng(seed)
  const sun = [480 + rand() * 880, 265 + rand() * 210]
  const stars = Array.from({ length: 120 }, () => {
    const r = rand() * 4
    return [rand() * 1800, rand() * 360, r, r]
  })
  const layers = Array.from({ length: ridges }, (_, i) => {
    const points = []
    function peak(a, b, x, y, depth) {
      if (!depth) {
        points.push([x, y])
        return
      }
      const m = (a + x) / 2
      const h = (b + y) / 2 + (rand() - 0.5) * (x - a) * 0.56
      peak(a, b, m, h, depth - 1)
      peak(m, h, x, y, depth - 1)
    }
    const level = 460 + (i / (ridges - 1)) * 445
    let prev = level
    for (let j = 0; j < 6; j++) {
      const next = level + (rand() - 0.54) * 247 + Math.sin(j * 1.8 + i) * 74
      peak(j * 300, prev, (j + 1) * 300, next, 7)
      prev = next
    }
    return points
  })
  return { sun, stars, layers }
}

function makeView(title, light, ridges, previous) {
  const caption = title.trim() || '…'
  const seed = seedOf(caption)
  const scene = previous?.seed === seed && previous.ridges === ridges
    ? previous.scene
    : compose(seed, ridges)
  return Object.freeze({ title, caption, seed, light, ridges, scene })
}

function sameView(a, b) {
  return a.title === b.title && a.light === b.light && a.ridges === b.ridges
}

// The full caption seeds the view even when only part fits beside the postmark.
function titleLayout(caption, measure) {
  const width = 1250
  if (caption.length <= 200) {
    const size = Math.min(90, Math.floor(90 * width / measure(caption, 90)))
    if (size >= 52) return { size, lines: [caption] }
  }

  const segments = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(caption)
    : caption
  const chars = []
  for (const part of segments) {
    chars.push(part.segment ?? part)
    if (chars.length >= 200) break
  }
  const size = 52
  function fit(from, suffix) {
    let lo = from, hi = chars.length
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2)
      if (measure(chars.slice(from, mid).join('') + suffix, size) <= width)
        lo = mid
      else hi = mid - 1
    }
    return lo
  }
  const cut = fit(0, '')
  let start = cut
  // Keep words intact unless that would push a fitting title off the card.
  for (let i = cut; i > cut * 0.65; i--) {
    if (/\s/.test(chars[i])) {
      if (fit(cut, '') < chars.length || fit(i + 1, '') === chars.length)
        start = i + 1
      break
    }
  }
  const end = fit(start, '')
  const more = end < chars.length || chars.join('').length < caption.length
  const last = more ? fit(start, '…') : end
  return {
    size,
    lines: [
      chars.slice(0, start).join('').trimEnd(),
      chars.slice(start, last).join('').trim() + (more ? '…' : ''),
    ].filter(Boolean),
  }
}

function detectLanguage(languages, fallback) {
  for (const tag of [...(languages || []), fallback]) {
    if (typeof tag !== 'string') continue
    const [base, ...parts] = tag.toLowerCase().split(/[-_]/)
    if (['en', 'ja', 'ko', 'es'].includes(base)) return base
    if (base !== 'zh') continue
    if (parts[0] === 'hans') return 'zh-Hans'
    if (parts[0] === 'hant') return 'zh-Hant'
    return ['tw', 'hk', 'mo'].includes(parts[0]) ? 'zh-Hant' : 'zh-Hans'
  }
  return 'en'
}

const projectByteLimit = 64 * 1024
class ProjectError extends Error {}

function validCard(card) {
  return card !== null && typeof card === 'object' && !Array.isArray(card) &&
    Object.keys(card).length === 3 &&
    typeof card.title === 'string' && !/[\r\n]/.test(card.title) &&
    Number.isInteger(card.light) && card.light >= 0 && card.light <= 2 &&
    Number.isInteger(card.ridges) && card.ridges >= 3 && card.ridges <= 10
}

// Keep the raw input, including surrounding spaces. Geometry, thumbnails and
// localized labels are derived from these fields and never enter the file.
function encodeProject(current, reference = null) {
  function parameters({ title, light, ridges }) {
    const card = { title, light, ridges }
    if (!validCard(card)) throw new ProjectError('projectInvalid')
    return card
  }
  const project = {
    format: 'RidgePostmark',
    version: 1,
    current: parameters(current),
    reference: reference === null ? null : parameters(reference),
  }
  const json = JSON.stringify(project)
  if (new TextEncoder().encode(json).length > projectByteLimit)
    throw new ProjectError('projectLarge')
  return json
}

async function readProject(file) {
  if (file.size > projectByteLimit) throw new ProjectError('projectLarge')
  const bytes = await file.arrayBuffer()
  if (bytes.byteLength > projectByteLimit) throw new ProjectError('projectLarge')
  let project
  try {
    project = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch {
    throw new ProjectError('projectInvalid')
  }
  if (project?.format !== 'RidgePostmark' || !Number.isInteger(project.version))
    throw new ProjectError('projectInvalid')
  if (project.version !== 1) throw new ProjectError('projectVersion')
  const { current, reference = null } = project
  const fields = ['format', 'version', 'current', 'reference']
  if (Object.keys(project).some((field) => !fields.includes(field)) ||
      !validCard(current) || (reference !== null && !validCard(reference)))
    throw new ProjectError('projectInvalid')

  // Only allocate a scene once both cards have passed validation.
  const view = makeView(current.title, current.light, current.ridges)
  return {
    current: view,
    reference: reference && makeView(reference.title, reference.light, reference.ridges, view),
  }
}

if (typeof module !== 'undefined')
  module.exports = {
    seedOf, rng, makeView, sameView, titleLayout, detectLanguage,
    encodeProject, readProject, projectByteLimit, ProjectError,
  }
