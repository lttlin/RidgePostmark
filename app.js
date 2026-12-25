'use strict'
const $ = (id) => document.getElementById(id)
const val = (id) => Number($(id).value)
let cn = navigator.language.toLowerCase().startsWith('zh')
const tr = (en, zh) => (cn ? zh : en)
function update() {
  document.documentElement.lang = tr('en', 'zh')
  $('lang').textContent = tr('中文', 'EN')
  document
    .querySelectorAll('input[type=range]')
    .forEach((el) => ($(el.id + 'Value').textContent = el.value))
  render()
}
function init() {
  $('lang').onclick = () => {
    cn = !cn
    update()
  }
  document.querySelector('main').addEventListener('input', (event) => {
    if (event.target.type !== 'file') update()
  })
  update()
}
function download(name, data, type) {
  const url = URL.createObjectURL(
    data instanceof Blob ? data : new Blob([data], { type }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

function png(canvas, name) {
  canvas.toBlob((blob) => {
    if (blob) download(name + '.png', blob)
    else $('status').textContent = tr('PNG export failed', 'PNG 导出失败')
  })
}

const art = $('art'),
  ctx = art.getContext('2d')
function render() {
  const name = $('name').value.trim() || '…',
    rand = rng(seedOf(name)),
    n = val('fog')
  const [sky, haze, sun, stone, ink] = [
    ['#533b75', '#ff9963', '#ffe58d', '#c75f4c', '#142c40'],
    ['#3b6495', '#ffc2bf', '#fff2cf', '#7687bd', '#112750'],
    ['#102450', '#52c4ad', '#daffee', '#317582', '#071730'],
  ][val('sky')]
  const grad = ctx.createLinearGradient(0, 0, 0, 770)
  grad.addColorStop(0, sky)
  grad.addColorStop(0.9, haze)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 1800, 1125)
  const sx = 480 + rand() * 880,
    sy = 265 + rand() * 210
  ctx.fillStyle = sun
  ctx.beginPath()
  ctx.arc(sx, sy, 144, 0, Math.PI * 2)
  ctx.fill()
  for (let i = 0; i < 120; i++) {
    const r = rand() * 4
    ctx.fillRect(rand() * 1800, rand() * 360, r, r)
  }
  function peak(a, b, x, y, depth) {
    if (!depth) {
      ctx.lineTo(x, y)
      return
    }
    let m = (a + x) / 2,
      h = (b + y) / 2 + (rand() - 0.5) * (x - a) * 0.56
    peak(a, b, m, h, depth - 1)
    peak(m, h, x, y, depth - 1)
  }
  for (let i = 0; i < n; i++) {
    const p = i / (n - 1),
      level = 460 + p * 445
    ctx.fillStyle = stone
    ctx.beginPath()
    ctx.moveTo(0, 1130)
    let prev = level
    for (let j = 0; j < 6; j++) {
      const next = level + (rand() - 0.54) * 247 + Math.sin(j * 1.8 + i) * 74
      peak(j * 300, prev, (j + 1) * 300, next, 7)
      prev = next
    }
    ctx.lineTo(1800, 1130)
    ctx.closePath()
    ctx.fill()
    ctx.save()
    ctx.globalAlpha = p
    ctx.fillStyle = ink
    ctx.fill()
    ctx.restore()
  }
  ctx.fillStyle = '#fff7df'
  ctx.font = 'italic 90px Georgia,serif'
  ctx.fillText(name, 82, 1043, 1250)
  ctx.font = '30px monospace'
  ctx.textAlign = 'right'
  ctx.fillText('N° ' + seedOf(name).toString(16).toUpperCase(), 1716, 1030)
  ctx.textAlign = 'left'
  $('status').textContent = '1800 × 1125   /   ' + n + tr(' ridges', ' 层山峦')
}
$('pin').onclick = () => {
  $('memory').src = art.toDataURL()
  $('label').textContent = $('name').value
  $('memory').parentElement.hidden = false
}
$('save').onclick = () => png(art, 'ridge-postmark')

init()
