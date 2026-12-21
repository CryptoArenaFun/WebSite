import { styles, preview } from './motion.js'

const $ = selector => document.querySelector(selector)
const number = id => String(id).padStart(2, '0')
const params = new URLSearchParams(location.search)
let current = styles.findIndex((_, i) => number(i + 1) === params.get('fx')) + 1 || 2
let slow = params.get('speed') === 'half'
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let still = reduced.matches

const directions = ['up', 'down'].map((side, i) =>
  '<button class="' + side + '" data-demo aria-pressed="' + !i + '">' +
  '<b><svg viewBox="0 0 24 24"><path d="M4 20 20 4H7m13 0v13"/></svg>' +
  (i ? 'Down' : 'Up') + '</b><small>' + (i ? 'Below' : 'Above') + ' opening price</small></button>'
).join('')
$('#directions').className = 'directions'
$('#directions').innerHTML = directions

styles.forEach((name, i) => {
  const id = i + 1
  const label = '<span class="num">' + number(id) + '</span>' + name
  const option = document.createElement('button')
  option.innerHTML = '<i aria-hidden="true" class="icon fx' + id + '"></i><span>' + label + '</span>'
  option.onclick = () => select(id)
  $('#picker').append(option)

  const row = document.createElement('section')
  row.dataset.style = id
  row.innerHTML = '<button class="pick">' + label + '</button><div class="directions">' + directions + '</div>'
  row.querySelector('.pick').onclick = () => select(id)
  $('#pairs').append(row)
})

function render() {
  $('#choice').textContent = number(current) + '  ' + styles[current - 1]
  $('#speed').textContent = slow ? '0.5×' : '1×'
  $('#speed').setAttribute('aria-pressed', slow)
  $('#speed').disabled = still
  $('#motion').hidden = !still
  document.body.classList.toggle('still', still)
  for (const selector of ['#picker button', '.pick']) {
    document.querySelectorAll(selector).forEach((el, i) => el.setAttribute('aria-pressed', current === i + 1))
  }
  $('#manual').hidden = true
  const url = new URL('/effects/', location.origin)
  url.searchParams.set('fx', number(current))
  if (slow) url.searchParams.set('speed', 'half')
  if (!$('#pairs').hidden) url.searchParams.set('view', 'compare')
  history.replaceState(null, '', url)
  $('#copy span').textContent = 'Copy link'
}

function play(button, event) {
  const id = Number(button.closest('[data-style]')?.dataset.style) || current
  preview(button, id, slow ? 2 : 1, still, event)
}

function replay() {
  const container = $('#pairs').hidden ? $('#samples') : $('#pairs')
  container.querySelectorAll('[data-demo]').forEach(button => play(button))
}

function select(id) {
  current = id
  render()
  if ($('#pairs').hidden) return replay()
  const row = $('#pairs').children[current - 1]
  row.querySelectorAll('[data-demo]').forEach(button => play(button))
  if (row.getBoundingClientRect().top < $('#tools').getBoundingClientRect().bottom ||
      row.getBoundingClientRect().bottom > window.innerHeight) {
    row.scrollIntoView({ block: 'center', behavior: still ? 'instant' : 'smooth' })
  }
}

function showPairs(compare) {
  $('#pairs').hidden = !compare
  $('#samples').hidden = compare
  $('#buttons').setAttribute('aria-pressed', !compare)
  $('#compare').setAttribute('aria-pressed', compare)
  render()
}

$('#preview').addEventListener('click', event => {
  const button = event.target.closest('[data-demo]')
  if (!button) return
  const row = button.closest('[data-style]')
  if (row) {
    current = Number(row.dataset.style)
    render()
  }
  if (button.closest('.directions, .account, .presets')) {
    for (const sibling of button.parentElement.children) {
      sibling.setAttribute('aria-pressed', sibling === button)
    }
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
$('#speed').onclick = () => { slow = !slow; render(); replay() }
$('#compare').onclick = () => showPairs(true)
$('#buttons').onclick = () => showPairs(false)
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
showPairs(params.get('view') === 'compare')
