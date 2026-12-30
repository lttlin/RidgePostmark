'use strict'

const $ = (id) => document.getElementById(id)
const art = $('art')
const context = art.getContext('2d')
const palettes = [
  ['#533b75', '#ff9963', '#ffe58d', '#c75f4c', '#142c40'],
  ['#3b6495', '#ffc2bf', '#fff2cf', '#7687bd', '#112750'],
  ['#102450', '#52c4ad', '#daffee', '#317582', '#071730'],
]

function draw(ctx, view) {
  const [sky, haze, sun, stone, ink] = palettes[view.light]
  const { scene, caption, seed } = view
  const grad = ctx.createLinearGradient(0, 0, 0, 770)
  grad.addColorStop(0, sky)
  grad.addColorStop(0.9, haze)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, art.width, art.height)
  ctx.fillStyle = sun
  ctx.beginPath()
  ctx.arc(...scene.sun, 144, 0, Math.PI * 2)
  ctx.fill()
  for (const star of scene.stars) ctx.fillRect(...star)
  scene.layers.forEach((points, i) => {
    ctx.fillStyle = stone
    ctx.beginPath()
    ctx.moveTo(0, 1130)
    for (const point of points) ctx.lineTo(...point)
    ctx.lineTo(1800, 1130)
    ctx.closePath()
    ctx.fill()
    ctx.save()
    ctx.globalAlpha = i / (view.ridges - 1)
    ctx.fillStyle = ink
    ctx.fill()
    ctx.restore()
  })

  ctx.fillStyle = '#fff7df'
  const font = (size) => 'italic ' + size + 'px Georgia,serif'
  const { size, lines } = titleLayout(caption, (text, size) => {
    ctx.font = font(size)
    return ctx.measureText(text).width
  })
  ctx.font = font(size)
  lines.forEach((line, i) =>
    ctx.fillText(line, 82, 1043 - (lines.length - 1 - i) * 65, 1250),
  )
  ctx.font = '30px monospace'
  ctx.textAlign = 'right'
  ctx.fillText('N° ' + seed.toString(16).toUpperCase(), 1716, 1030)
  ctx.textAlign = 'left'
}

function surface(width, height) {
  const canvas = document.createElement('canvas')
  canvas.lang = art.lang
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  return ctx
}

function makeStrip(views) {
  const strip = surface(art.width * views.length, art.height)
  const panel = surface(art.width, art.height)
  // Some browsers rasterize type differently on detached canvases. Give
  // each full-size panel the preview's font environment without showing it.
  panel.canvas.hidden = true
  document.body.append(panel.canvas)
  try {
    views.forEach((view, i) => {
      if (view !== current) draw(panel, view)
      strip.drawImage(view === current ? art : panel.canvas, i * art.width, 0)
    })
    return strip.canvas
  } finally {
    panel.canvas.remove()
  }
}

const languageKey = 'ridgepostmark.language.v1'
function preferredLanguage() {
  try {
    const saved = localStorage.getItem(languageKey)
    if (Object.hasOwn(messages, saved)) return saved
  } catch {
    // Some browsers disallow storage for local files.
  }
  return 'auto'
}

let preference = preferredLanguage()
let t
let current = readView()
let reference = null
let hint = ''
let exportStatus = ''
let projectStatus = 'projectHelp'
let pendingProject = null
let previousProject = null
let projectRequest = 0

function readView(previous) {
  return makeView(
    $('name').value,
    Number($('sky').value),
    Number($('fog').value),
    previous,
  )
}

function count(view) {
  return t.count.replace('{n}', view.ridges)
}

function description(view) {
  return t.lights[view.light] + ' · ' + count(view)
}

function displayName(view) {
  return view.title.trim() || t.untitled
}

function updateLanguage() {
  const lang = preference === 'auto'
    ? detectLanguage(navigator.languages, navigator.language)
    : preference
  t = messages[lang]
  document.documentElement.lang = lang
  document.title = 'RidgePostmark · ' + t.press
  document.querySelector('meta[name="description"]').content = t.intro
  $('lang').value = preference
  $('lang').setAttribute('aria-label', t.language)
  for (const el of document.querySelectorAll('[data-i18n]'))
    el.textContent = t[el.dataset.i18n]
  t.lights.forEach((light, i) => { $('sky').options[i].textContent = light })
  $('name').placeholder = t.untitled
  $('singleSize').textContent = art.width + ' × ' + art.height + ' ' + t.pixels
  $('pairSize').textContent = art.width * 2 + ' × ' + art.height + ' ' + t.pixels
  $('triptychSize').textContent =
    art.width * palettes.length + ' × ' + art.height + ' ' + t.pixels
  updateLabels()
  showExportStatus(exportStatus)
  $('projectFile').setAttribute('aria-label', t.openProject)
  showProjectStatus(projectStatus)
  if (pendingProject) describeProject()
}

$('lang').addEventListener('change', () => {
  preference = $('lang').value
  try {
    if (preference === 'auto') localStorage.removeItem(languageKey)
    else localStorage.setItem(languageKey, preference)
  } catch {
    // Keep the choice in memory for this session.
  }
  updateLanguage()
})
window.addEventListener('languagechange', () => {
  if (preference === 'auto') updateLanguage()
})

function matchesReference() {
  return reference !== null && sameView(current, reference.view)
}

function updateLabels() {
  $('fogValue').value = current.ridges
  $('fog').setAttribute('aria-valuetext', count(current))
  $('status').textContent = $('singleSize').textContent + '  /  ' + count(current)
  $('postcard').setAttribute('aria-label', context
    ? [t.preview, displayName(current), description(current)].join(' · ')
    : t.unavailable)

  const same = matchesReference()
  $('reference').classList.toggle('pinned', !!reference)
  $('refTitle').hidden = $('clear').hidden = $('compare').hidden = !reference
  $('pinText').textContent = reference ? t.replace : t.pin
  for (const id of ['pin', 'restore', 'swap']) {
    $(id).disabled = !context || (!reference && id !== 'pin')
    $(id).setAttribute('aria-disabled', String($(id).disabled || same))
  }
  if (reference) {
    const view = reference.view
    $('label').textContent = displayName(view)
    $('label').title = displayName(view)
    $('details').textContent = description(view)
    $('memory').alt = [t.reference, displayName(view), description(view)].join(' · ')
  }
  const info = hint ? t[hint] : ''
  if ($('hint').textContent !== info) $('hint').textContent = info
}

function showCurrent() {
  draw(context, current)
  updateLabels()
  if (exportStatus !== 'preparing') showExportStatus('')
}

function edit() {
  if (!context) return
  const next = readView(current)
  if (sameView(current, next)) return
  forgetPreviousProject()
  current = next
  hint = comparisonHint()
  showCurrent()
}

for (const id of ['name', 'sky', 'fog']) {
  $(id).addEventListener('input', edit)
  $(id).addEventListener('change', edit)
}

// Finish the thumbnail before replacing the existing reference. A failed
// snapshot must leave both versions intact, especially during a swap.
function snapshot(view, canvas) {
  const thumb = surface(320, 200)
  thumb.drawImage(canvas, 0, 0, thumb.canvas.width, thumb.canvas.height)
  const image = thumb.canvas.toDataURL('image/png')
  if (image === 'data:,') throw new Error('Thumbnail unavailable')
  return { view, image }
}

function setReference(next) {
  reference = next
  $('pair').hidden = $('pair').disabled = !reference
  if (exportStatus === 'pairReady') showExportStatus('')
  if (reference) {
    $('memory').src = reference.image
  } else {
    $('memory').removeAttribute('src')
    $('memory').alt = ''
    $('label').title = $('label').textContent = ''
    $('details').textContent = ''
  }
}

function pinCurrent() {
  try {
    setReference(snapshot(current, art))
    return true
  } catch {
    hint = 'pinFailed'
    updateLabels()
    return false
  }
}

$('pin').onclick = () => {
  if (matchesReference() || !pinCurrent()) return
  forgetPreviousProject()
  hint = 'pinned'
  updateLabels()
}

function selectView(view) {
  current = view
  $('name').value = current.title
  $('sky').value = current.light
  $('fog').value = current.ridges
}

function comparisonHint() {
  return reference ? (matchesReference() ? 'pinned' : 'compare') : ''
}

function recall(swap) {
  if (!reference || matchesReference()) return
  const recalled = reference.view
  if (swap && !pinCurrent()) return
  forgetPreviousProject()
  selectView(recalled)
  hint = swap ? 'swapped' : 'restored'
  showCurrent()
}
$('restore').onclick = () => recall(false)
$('swap').onclick = () => recall(true)
$('clear').onclick = () => {
  forgetPreviousProject()
  setReference(null)
  hint = 'cleared'
  updateLabels()
  $('pin').focus()
}

function showExportStatus(key) {
  exportStatus = key
  $('exportStatus').textContent = key ? t[key] : ''
  for (const id of ['save', 'pair', 'triptych']) {
    if ($(id).disabled && key !== 'preparing') $(id).removeAttribute('aria-disabled')
    else $(id).setAttribute('aria-disabled', String(key === 'preparing'))
  }
}

function download(blob, name) {
  const link = document.createElement('a')
  link.download = name
  link.href = URL.createObjectURL(blob)
  try {
    link.click()
  } finally {
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }
}

async function save(kind) {
  const pinned = reference
  if (!context || exportStatus === 'preparing' || (kind === 'pair' && !pinned)) return
  showExportStatus('preparing')
  try {
    let canvas = art
    if (kind === 'pair') canvas = makeStrip([pinned.view, current])
    if (kind === 'triptych') {
      const views = palettes.map((_, light) =>
        light === current.light ? current : { ...current, light })
      canvas = makeStrip(views)
    }
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
    // The user can clear, swap or replace the pin while the PNG is encoding.
    if (kind === 'pair' && pinned !== reference) return showExportStatus('')
    if (!blob) throw new Error('PNG unavailable')
    download(blob, kind === 'single' ? 'ridge-postmark.png' : 'ridge-postmark-' + kind + '.png')
    showExportStatus(kind + 'Ready')
  } catch {
    showExportStatus('failed')
  }
}

$('save').onclick = () => save('single')
$('pair').onclick = () => save('pair')
$('triptych').onclick = () => save('triptych')

function showProjectStatus(key) {
  projectStatus = key
  if ($('projectStatus').textContent !== t[key]) $('projectStatus').textContent = t[key]
  $('projectStatus').classList.toggle('error', [
    'projectInvalid', 'projectLarge', 'projectVersion', 'projectReadFailed', 'projectSaveFailed',
  ].includes(key))
  $('undoProject').hidden = !previousProject
}

function forgetPreviousProject() {
  if (!previousProject && projectStatus === 'projectHelp') return
  previousProject = null
  showProjectStatus(projectStatus === 'projectReading' ? projectStatus : 'projectHelp')
}

$('saveProject').onclick = () => {
  try {
    const json = encodeProject(current, reference?.view)
    download(new Blob([json], { type: 'application/json' }), 'ridge-postmark.json')
    showProjectStatus('projectSaved')
  } catch (error) {
    showProjectStatus(error instanceof ProjectError ? error.message : 'projectSaveFailed')
  }
}

function describeProject() {
  const { current, reference } = pendingProject
  function describe(id, view) {
    $(id + 'Title').textContent = displayName(view)
    $(id + 'Title').title = displayName(view)
    $(id + 'Details').textContent = description(view)
  }
  describe('previewCurrent', current)
  if (reference) describe('previewReference', reference.view)
  $('previewReferenceCard').hidden = !reference
  document.querySelector('.project-cards').classList.toggle('single', !reference)
  $('projectWarning').textContent = reference ? t.projectReplace : t.projectNoReference
}

function discardPreview() {
  pendingProject = null
  for (const id of ['previewCurrent', 'previewReference']) {
    $(id).width = 0
    $(id + 'Title').title = $(id + 'Title').textContent = ''
    $(id + 'Details').textContent = ''
  }
}

$('openProject').onclick = () => {
  // A second file selection supersedes a slow first read, even if cancelled.
  projectRequest++
  if (projectStatus === 'projectReading') showProjectStatus('projectHelp')
  $('projectFile').click()
}

$('projectFile').onchange = async () => {
  const file = $('projectFile').files[0]
  $('projectFile').value = ''
  if (!file || pendingProject) return
  const request = ++projectRequest
  showProjectStatus('projectReading')
  try {
    const project = await readProject(file)
    if (request !== projectRequest) return

    // Render into separate canvases. Neither the editor nor the pin is touched
    // until both previews and the new reference thumbnail are ready.
    const preview = (id, view) => {
      const canvas = $(id)
      canvas.width = art.width
      draw(canvas.getContext('2d'), view)
      return canvas
    }
    preview('previewCurrent', project.current)
    const pinned = project.reference
    pendingProject = {
      current: project.current,
      reference: pinned && snapshot(pinned, preview('previewReference', pinned)),
    }
    describeProject()
    $('projectPreview').showModal()
    $('cancelProject').focus()
    showProjectStatus('projectHelp')
  } catch (error) {
    if (request !== projectRequest) return
    discardPreview()
    showProjectStatus(error instanceof ProjectError ? error.message : 'projectReadFailed')
    $('openProject').focus()
  }
}

function applyProject(project) {
  selectView(project.current)
  setReference(project.reference)
  hint = comparisonHint()
  showCurrent()
}

function closePreview(confirm) {
  if (!pendingProject) return
  if (confirm) {
    previousProject = { current, reference }
    applyProject(pendingProject)
  }
  discardPreview()
  $('projectPreview').close()
  showProjectStatus(confirm ? 'projectOpened' : 'projectCanceled')
  $('openProject').focus()
}

$('confirmProject').onclick = () => closePreview(true)
$('cancelProject').onclick = () => closePreview(false)
$('projectPreview').oncancel = (event) => {
  event.preventDefault()
  closePreview(false)
}
$('undoProject').onclick = () => {
  if (!previousProject) return
  applyProject(previousProject)
  previousProject = null
  showProjectStatus('projectUndone')
  $('openProject').focus()
}

if (context) draw(context, current)
else {
  $('openProject').disabled = $('saveProject').disabled = true
  art.hidden = true
  $('unavailable').hidden = false
  for (const el of document.querySelectorAll('.tools input, .tools select, .tools button'))
    el.disabled = true
}
updateLanguage()
