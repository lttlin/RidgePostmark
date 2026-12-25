'use strict'

// Keep the external CSS inactive through first paint, even on engines that
// normally wait for stylesheets before running deferred scripts.
async function checkLateStyles(check) {
  const page = document.documentElement.cloneNode(true)
  page.querySelector('link[rel="stylesheet"]').media = 'not all'
  const frame = document.createElement('iframe')
  const loaded = new Promise((resolve) => { frame.onload = resolve })
  frame.srcdoc = '<!doctype html>' + page.outerHTML
  document.body.append(frame)
  try {
    await loaded
    const doc = frame.contentDocument
    const el = (id) => doc.getElementById(id)
    const style = () => frame.contentWindow.getComputedStyle(el('art'))
    const preview = () => el('art').toDataURL()
    const firstStyle = style().webkitFontSmoothing
    const initial = preview()
    el('pin').click()
    const thumbnail = el('memory').src
    const edit = (id, value) => {
      el(id).value = value
      el(id).dispatchEvent(new Event('input'))
    }
    edit('sky', '1')
    edit('name', 'Early edit')
    const edited = preview()

    doc.querySelector('link[rel="stylesheet"]').media = 'all'
    await doc.fonts.ready
    check(style().webkitFontSmoothing === firstStyle, 'canvas font smoothing changed after CSS loaded')
    check(edited !== initial && preview() === edited, 'late CSS preserved the edited artwork')
    check(el('name').value === 'Early edit' && el('sky').value === '1', 'late CSS preserved inputs')
    check(thumbnail && el('memory').src === thumbnail, 'late CSS preserved reference')
    el('restore').click()
    check(initial === preview(), 'reference pinned before CSS did not restore exactly')
    edit('sky', '1')
    edit('sky', '0')
    check(initial === preview(), 'first PNG differs after changing the light back')
    check(initial === document.getElementById('art').toDataURL(), 'late and immediate CSS differ')
  } finally {
    frame.remove()
  }
}

// Runs after the real application scripts in an isolated local copy of the page.
async function checkEditor() {
  const el = (id) => document.getElementById(id)
  const click = (id) => el(id).click()
  const set = (id, value) => {
    el(id).value = value
    el(id).dispatchEvent(new Event(id === 'lang' ? 'change' : 'input'))
  }
  function check(ok, message) {
    if (!ok) throw new Error(message)
  }
  const preview = () => el('art').toDataURL()
  const fields = () => ['name', 'sky', 'fog'].map((id) => el(id).value).join('|')

  await checkLateStyles(check)
  check(el('compare').hidden && el('restore').disabled, 'empty reference')
  function browserLanguage(locale) {
    Object.defineProperty(navigator, 'languages', { value: [locale], configurable: true })
    window.dispatchEvent(new Event('languagechange'))
  }
  const langKey = 'ridgepostmark.language.v1'
  browserLanguage('zh-MO')
  check(el('lang').value === 'auto' && document.documentElement.lang === 'zh-Hant', 'auto')
  set('lang', 'ko')
  browserLanguage('es-MX')
  check(document.documentElement.lang === 'ko', 'manual override')
  check(localStorage.getItem(langKey) === 'ko', 'saved language')
  set('lang', 'auto')
  check(!localStorage.getItem(langKey) && document.documentElement.lang === 'es', 'reset')
  Object.defineProperty(window, 'localStorage', {
    get() { throw new Error('Storage blocked') },
  })
  set('lang', 'en')
  check(document.documentElement.lang === 'en', 'in-memory language')

  const original = preview()
  click('pin')
  const first = el('memory').src
  check(first.startsWith('data:image/png') && !el('compare').hidden, 'thumbnail')
  check(el('swap').getAttribute('aria-disabled') === 'true', 'identical views')

  const name = '  Mountain pass 山路 '.repeat(8)
  set('name', name)
  set('sky', '1')
  set('fog', '10')
  const changed = preview()
  set('lang', 'zh-Hant')
  check(document.documentElement.lang === 'zh-Hant', 'manual language')
  check(el('details').textContent.includes('暮色'), 'localized reference')
  check(preview() === changed && el('memory').src === first, 'language preserves images')
  const encoder = HTMLCanvasElement.prototype.toDataURL
  HTMLCanvasElement.prototype.toDataURL = () => 'data:,'
  click('swap')
  HTMLCanvasElement.prototype.toDataURL = encoder
  check(preview() === changed && el('memory').src === first, 'failed swap is atomic')
  click('swap')
  check(preview() === original && fields() === 'North Cascades|0|6', 'swap to original')
  check(el('memory').src !== first && el('label').textContent === name.trim(), 'swap thumbnail')
  click('swap')
  check(preview() === changed && fields() === name + '|1|10', 'swap back')
  click('restore')
  check(preview() === original && el('memory').src === first, 'restore keeps reference')
  set('name', '   ')
  click('pin')
  check(el('label').textContent === '未命名', 'replace with blank title')
  set('name', name)
  click('restore')
  check(el('name').value === '   ', 'restore exact whitespace')
  set('name', name)
  set('sky', '1')
  set('fog', '10')
  const pinned = el('memory').src

  // Read the encoded PNGs locally without triggering system downloads.
  const originalEncoder = HTMLCanvasElement.prototype.toBlob
  HTMLCanvasElement.prototype.toBlob = (done) => done(null)
  await el('save').onclick()
  check(el('exportStatus').textContent.includes('無法'), 'encoding failure')
  HTMLCanvasElement.prototype.toBlob = originalEncoder

  let blob, filename
  const makeURL = URL.createObjectURL
  URL.createObjectURL = (file) => {
    blob = file
    return makeURL(file)
  }
  HTMLAnchorElement.prototype.click = function () {
    filename = this.download
  }

  const panel = document.createElement('canvas')
  panel.width = 1800
  panel.height = 1125
  await el('save').onclick()
  check(filename === 'ridge-postmark.png' && blob.type === 'image/png', 'single PNG')
  const single = await createImageBitmap(blob)
  check(single.width === 1800 && single.height === 1125, 'single size')
  panel.getContext('2d').drawImage(single, 0, 0)
  check(panel.toDataURL() === changed, 'single PNG pixels')

  await el('triptych').onclick()
  check(filename === 'ridge-postmark-triptych.png', 'triptych filename')
  const strip = await createImageBitmap(blob)
  check(strip.width === 5400 && strip.height === 1125, 'triptych size')
  check(preview() === changed && fields() === name + '|1|10', 'export preserves editor')
  check(el('memory').src === pinned, 'export preserves thumbnail')

  for (let i = 0; i < 3; i++) {
    set('sky', String(i))
    panel.getContext('2d').drawImage(strip, -1800 * i, 0)
    check(panel.toDataURL() === preview(), 'panel does not match light ' + i)
  }
  click('clear')
  check(!el('memory').hasAttribute('src') && el('compare').hidden, 'clear thumbnail')
  check(document.activeElement === el('pin'), 'focus after clear')
}
