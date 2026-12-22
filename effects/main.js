import { styles, preview } from './motion.js'
import { listPreview } from './lists.js'
import { messagePreview } from './messages.js'
import { tabPreview } from './tabs.js'

const $ = selector => document.querySelector(selector)
const number = id => String(id).padStart(2, '0')
const params = new URLSearchParams(location.search)
const readStyle = key => styles.findIndex((_, i) => number(i + 1) === params.get(key)) + 1
const featured = 21
let current = readStyle('fx') || featured
let reference = readStyle('ref') || 1
const groups = [...document.querySelectorAll('#groups button')]
const groupOf = id => id === featured ? 0 : groups.filter(button => id >= Number(button.dataset.start)).length - 1
const views = { buttons: $('#samples'), compare: $('#pairs'), ab: $('#duel') }
const initialView = params.get('view')
let view = Object.hasOwn(views, initialView) ? initialView : (params.has('fx') ? 'buttons' : 'ab')
$('#archive').open = current !== featured && view !== 'ab'
$('#featured').onclick = () => {
  $('#archive').open = false
  select(featured)
}
const [styleA, styleB] = document.querySelectorAll('#duel select')
let slow = params.get('speed') === 'half'
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let still = reduced.matches
const chart = $('#chart-study iframe')
const labs = {
  chart: ['#chart-lab', '#chart-study', 'Chart motion', 'Switch between a smooth line and candles in the live BTC/USDT preview.'],
  buttons: ['#button-lab', '.layout', 'Button effects', 'Tap near the center, then try a corner.'],
  lists: ['#list-lab', '#list-study', 'List effects', 'Pick a style. Tap the center or edge of a row.'],
  messages: ['#message-lab', '#message-study', 'Message styles', 'Choose a style and message, then tap Test live.'],
  tabs: ['#tab-lab', '#tab-study', 'Tab effects', 'Pick a style. Tap a tab or swipe across the card.'],
}
let lab = Object.hasOwn(labs, initialView) ? initialView : 'buttons'
let tabStyle = initialView === 'tabs' ? ['01','02','03'].indexOf(params.get('style')) : 0
if (tabStyle < 0) tabStyle = 0
const tabDemo = tabPreview()
const sizeButtons = [...document.querySelectorAll('#tab-size button')]
// Old shared tab presets did not enlarge the selected label.
const sizeParam = initialView === 'tabs' ? params.get('size') : null
let tabSize = sizeButtons.find(button => button.dataset.size === sizeParam)?.dataset.size
  ?? (initialView === 'tabs' && params.has('style') ? '0' : '8')
sizeButtons.forEach(button => {
  button.onclick = () => {
    tabSize = button.dataset.size
    render()
  }
})

const messageDemo = messagePreview(params, render)
const listDemo = listPreview(params, render)
for (const [name, [button]] of Object.entries(labs)) {
  $(button).onclick = () => { lab = name; render() }
}
$('#tab-presets').querySelectorAll('button').forEach((button, i) => {
  button.onclick = () => {
    tabStyle = i
    render()
    tabDemo.replay()
  }
})
$('#tab-replay').onclick = () => tabDemo.replay()

const directions = ['up', 'down'].map((side, i) =>
  '<button class="' + side + '" data-demo aria-pressed="' + !i + '">' +
  '<b><svg viewBox="0 0 24 24"><path d="M4 20 20 4H7m13 0v13"/></svg>' +
  (i ? 'Down' : 'Up') + '</b><small>' + (i ? 'Below' : 'Above') + ' opening price</small></button>'
).join('')
$('#directions').className = 'directions'
$('#directions').innerHTML = directions

$('#duel').querySelectorAll('.directions').forEach(pair => { pair.innerHTML = directions })
groups.forEach(button => { button.onclick = () => select(Number(button.dataset.start)) })
styleA.onchange = () => {
  const next = Number(styleA.value)
  if (next === current) current = reference
  reference = next
  render()
  replay()
}
styleB.onchange = () => select(Number(styleB.value))

styles.forEach((name, i) => {
  const id = i + 1
  for (const select of [styleA, styleB]) select.add(new Option(number(id) + '  ' + name, id))
  const label = '<span class="num">' + number(id) + '</span>' + name
  const option = document.createElement('button')
  option.innerHTML = '<i aria-hidden="true" class="icon fx' + id + '"></i><span>' + label + '</span>'
  option.onclick = () => select(id)
  if (id !== featured) $('#picker').append(option)

  const row = document.createElement('section')
  row.dataset.style = id
  row.innerHTML = '<button class="pick">' + label + '</button><div class="directions">' + directions + '</div>'
  row.querySelector('.pick').onclick = () => select(id)
  if (id === featured) $('#pairs').prepend(row)
  else $('#pairs').append(row)
})

function render() {
  $('#choice').textContent = number(current) + '  ' + styles[current - 1]
  $('#speed').textContent = slow ? '0.5×' : '1×'
  $('#speed').setAttribute('aria-pressed', slow)
  $('#speed').disabled = still
  $('#motion').hidden = !still
  document.body.classList.toggle('still', still)
  $('#featured').setAttribute('aria-pressed', current === featured)
  const group = groupOf(current)
  groups.forEach((button, i) => button.setAttribute('aria-pressed', i === group))
  for (const [mode, element] of Object.entries(views)) {
    element.hidden = view !== mode
    $('#' + mode).setAttribute('aria-pressed', mode === view)
  }
  styleA.value = reference
  styleB.value = current
  styleA.closest('section').dataset.style = reference
  styleB.closest('section').dataset.style = current
  document.querySelectorAll('#picker button').forEach((el, i) => {
    el.hidden = groupOf(i + 1) !== group
    el.setAttribute('aria-pressed', current === i + 1)
  })
  document.querySelectorAll('#pairs section').forEach(row => {
    const id = Number(row.dataset.style)
    row.hidden = id !== featured && groupOf(id) !== group
    row.querySelector('.pick').setAttribute('aria-pressed', id === current)
  })
  $('#manual').hidden = true
  for (const [name, [button, panel]] of Object.entries(labs)) {
    $(panel).hidden = name !== lab
    $(button).setAttribute('aria-pressed', name === lab)
  }
  $('h1').textContent = labs[lab][2]
  document.title = $('h1').textContent + ' · CryptoArena'
  $('#intro').textContent = labs[lab][3]
  const url = new URL('/effects/', location.origin)
  messageDemo.clear()
  // Start the market feed only while the chart itself is visible.
  if (lab !== 'chart' && chart.hasAttribute('src')) chart.removeAttribute('src')
  if (lab === 'chart') {
    if (!chart.hasAttribute('src')) chart.src = '/motion-preview/'
    url.searchParams.set('view', 'chart')
  } else if (lab === 'messages') {
    messageDemo.update(url.searchParams, slow, still)
  } else if (lab === 'lists') {
    listDemo.update(url.searchParams, slow, still)
  } else if (lab === 'tabs') {
    sizeButtons.forEach(button => button.setAttribute('aria-pressed', button.dataset.size === tabSize))
    tabDemo.update(tabStyle, slow, still, Number(tabSize))
    url.searchParams.set('view', 'tabs')
    url.searchParams.set('style', number(tabStyle + 1))
  } else {
    url.searchParams.set('fx', number(current))
    if (slow) url.searchParams.set('speed', 'half')
    if (view !== 'buttons') url.searchParams.set('view', view)
    if (view === 'ab' || reference !== 1) url.searchParams.set('ref', number(reference))
  }
  if (lab !== 'buttons' && lab !== 'chart' && slow) url.searchParams.set('speed', 'half')
  if (lab === 'tabs' && tabSize !== '0') url.searchParams.set('size', tabSize)
  history.replaceState(null, '', url)
  $('#copy span').textContent = 'Copy link'
}

function play(button, event) {
  const id = Number(button.closest('[data-style]')?.dataset.style) || current
  preview(button, id, slow ? 2 : 1, still, event)
}

function replay() {
  if (lab === 'chart') return
  if (lab === 'messages') return messageDemo.replay()
  if (lab === 'tabs') return tabDemo.replay()
  if (lab === 'lists') return listDemo.replay()
  views[view].querySelectorAll('[data-demo]').forEach(button => {
    if (!button.closest('[hidden]')) play(button)
  })
}

function select(id) {
  if (view === 'ab' && id === reference) reference = current
  current = id
  render()
  if (view !== 'compare') return replay()
  const row = $('#pairs').querySelector('[data-style="' + current + '"]')
  if (row.getBoundingClientRect().top < $('#tools').getBoundingClientRect().bottom ||
      row.getBoundingClientRect().bottom > window.innerHeight) {
    row.scrollIntoView({ block: 'center', behavior: 'instant' })
  }
  row.querySelectorAll('[data-demo]').forEach(button => play(button))
}

function choose(button) {
  for (const sibling of button.parentElement.children) {
    sibling.setAttribute('aria-pressed', sibling === button)
  }
}

// Map a single tap into both buttons, including during an unfinished press.
function compareTap(button, event) {
  const box = button.getBoundingClientRect()
  const u = event.detail ? (event.clientX - box.left) / box.width : .5
  const v = event.detail ? (event.clientY - box.top) / box.height : .5
  const side = button.matches('.up') ? '.up' : '.down'
  $('#duel').querySelectorAll(side).forEach(target => {
    const rect = target.getBoundingClientRect()
    choose(target)
    play(target, { detail: 1, clientX: rect.left + rect.width * u, clientY: rect.top + rect.height * v })
  })
}

$('#preview').addEventListener('click', event => {
  const button = event.target.closest('[data-demo]')
  if (!button) return
  if (view === 'ab') return compareTap(button, event)
  const row = button.closest('[data-style]')
  if (row) {
    current = Number(row.dataset.style)
    render()
  }
  if (button.closest('.directions, .account, .presets')) {
    choose(button)
  }
  if (button.closest('#directions')) {
    const up = button.classList.contains('up')
    const predict = $('.predict')
    predict.className = 'predict ' + (up ? 'up' : 'down')
    predict.textContent = 'Predict ' + (up ? 'UP' : 'DOWN') + ' · 25 USDT'
  }
  play(button, event)
})

$('#prev').onclick = () => select(current === 1 ? styles.length : current - 1)
$('#next').onclick = () => select(current % styles.length + 1)
$('#play').onclick = replay
$('#message-speed').onclick = $('#speed').onclick = $('#list-speed').onclick = $('#tab-speed').onclick = () => { slow = !slow; render(); replay() }
for (const mode of Object.keys(views)) {
  $('#' + mode).onclick = () => {
    view = mode
    if (mode === 'ab' && reference === current) reference = current === 1 ? featured : 1
    render()
    replay()
  }
}
$('#motion button').onclick = () => { still = false; render(); replay() }
reduced.addEventListener('change', () => { still = reduced.matches; render() })

let copied
$('#copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href)
    $('#copy span').textContent = 'Copied!'
    clearTimeout(copied)
    copied = setTimeout(() => { $('#copy span').textContent = 'Copy link' }, 1800)
  } catch {
    const input = $('#manual input')
    input.value = location.href
    $('#manual').hidden = false
    input.focus()
    input.select()
  }
}
render()
