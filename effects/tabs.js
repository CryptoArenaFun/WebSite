// Isolated preview. No account data, navigation or gestures from the live site.
const styles = [
  ['Glide', 'The line follows the page as the label colors blend.'],
  ['Stretch', 'The leading edge moves first. The trailing edge catches up.'],
  ['Fade', 'The old line fades as the new one appears in place.'],
]
const metrics = [
  [['Balance', '125 USDT'], ['Net P/L', '+18.40', 'positive'], ['Level', '12']],
  [['Played', '86'], ['Won', '51', 'positive'], ['Win rate', '59.3%']],
  [['Invited', '24'], ['Active', '18'], ['Earned', '8.40 USDT', 'positive']],
  [['Total XP', '12,450'], ['Next level', '13,000'], ['Remaining', '550']],
]
const mix = (a, b, t) => a + (b - a) * t
const clamp = t => Math.max(0, Math.min(1, t))

export function tabPreview() {
  const card = document.querySelector('#account-demo')
  const track = card.querySelector('#tab-pages')
  const tabs = [...card.querySelectorAll('[role=tab]')]
  const labels = tabs.map(tab => tab.querySelector('span'))
  const choices = [...document.querySelectorAll('#tab-presets button')]
  const speed = document.querySelector('#tab-speed')
  let active = 0, style = 0, growth = 0, slow = false, still = false
  let frame, drag, suppressClick = false, sizes
  const lines = tabs.map((tab, i) => {
    const line = document.createElement('i')
    line.ariaHidden = 'true'
    tab.parentElement.append(line)
    tab.id = 'sample-tab-' + i
    const panel = document.createElement('div')
    panel.setAttribute('role', 'tabpanel')
    panel.id = 'sample-page-' + i
    panel.setAttribute('aria-labelledby', tab.id)
    tab.setAttribute('aria-controls', panel.id)
    panel.innerHTML = metrics[i].map(([label, value, tone]) =>
      '<div><small>' + label + '</small><b class="' + (tone || '') + '">' + value + '</b></div>'
    ).join('')
    track.append(panel)
    return line
  })

  function select(index) {
    active = index
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', active === i)
      tab.tabIndex = active === i ? 0 : -1
      track.children[i].setAttribute('aria-hidden', active !== i)
    })
  }

  function draw(from, to, t) {
    const [x, w] = sizes[from], [y, v] = sizes[to]
    const elastic = style === 1 ? .13 * Math.sin(Math.PI * t) * Math.sign(to - from) : 0
    const left = mix(x, y, t - elastic), right = mix(x + w, y + v, t + elastic)
    lines.forEach((line, i) => {
      const amount = (i === from ? 1 - t : 0) + (i === to ? t : 0)
      const rgb = [175,190,207].map((c, k) => Math.round(mix(c, [119,183,255][k], amount)))
      tabs[i].style.color = 'rgb(' + rgb.join(',') + ')'
      // Follow the same progress as the color, including canceled swipes.
      // Only scale the text so the tab hit areas and underline remain fixed.
      labels[i].style.transform = growth && amount ? 'scale(' + (1 + growth * amount) + ')' : 'none'
      line.style.opacity = style === 2 ? amount : Number(i === 0)
      line.style.width = (style === 2 ? sizes[i][1] : right - left) + 'px'
      line.style.transform = 'translateX(' + (style === 2 ? sizes[i][0] : left) + 'px)'
    })
    track.style.transform = 'translateX(' + (-100 * mix(from, to, t)) + '%)'
  }

  function measure() {
    if (!card.offsetWidth) return
    cancelAnimationFrame(frame)
    sizes = tabs.map(tab => [tab.offsetLeft, tab.offsetWidth])
    draw(active, active, 1)
  }

  function go(next, start = 0, cancel = false) {
    cancelAnimationFrame(frame)
    const from = active, end = cancel ? 0 : 1
    select(cancel ? from : next)
    if (still || from === next || start === end) return draw(from, next, end)
    const duration = Math.max(95, 255 * Math.abs(end - start)) * (slow ? 2 : 1)
    const time = performance.now()
    function tick(now) {
      const u = clamp((now - time) / duration)
      draw(from, next, mix(start, end, 1 - (1 - u) ** 3))
      if (u < 1) frame = requestAnimationFrame(tick)
    }
    tick(time)
  }

  tabs.forEach((tab, i) => {
    tab.onclick = event => {
      if (!suppressClick || !event.detail) go(i)
    }
    tab.onkeydown = event => {
      const n = tabs.length
      const targets = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }
      if (!Object.hasOwn(targets, event.key)) return
      event.preventDefault()
      const next = targets[event.key]
      go(next)
      tabs[next].focus()
    }
  })
  card.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return
    suppressClick = false
    drag = { x: event.clientX, y: event.clientY, id: event.pointerId, to: active, t: 0, width: track.clientWidth }
  }
  card.onpointermove = event => {
    if (drag?.id !== event.pointerId) return
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y
    if (!suppressClick) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return
      if (Math.abs(dy) > Math.abs(dx)) { drag = null; return }
      suppressClick = true
      cancelAnimationFrame(frame)
      card.setPointerCapture(event.pointerId)
    }
    drag.to = Math.min(tabs.length - 1, Math.max(0, active - Math.sign(dx)))
    drag.t = clamp(Math.abs(dx) / drag.width)
    if (!still) draw(active, drag.to, drag.t)
  }
  function release(event) {
    if (drag?.id !== event.pointerId) return
    const d = drag
    drag = null
    if (suppressClick) go(d.to, d.t, event.type !== 'pointerup' || d.t < .24)
  }
  window.addEventListener('pointerup', release)
  window.addEventListener('pointercancel', release)
  card.addEventListener('lostpointercapture', event => { if (event.target === card) release(event) })
  new ResizeObserver(measure).observe(card)
  document.fonts.ready.then(measure)
  select(0)

  return {
    update(index, halfSpeed, reduced, percent) {
      growth = percent / 100
      style = index
      slow = halfSpeed
      still = reduced
      choices.forEach((button, i) => button.setAttribute('aria-pressed', i === style))
      document.querySelector('#tab-name').textContent = '0' + (style + 1) + '  ' + styles[style][0]
      document.querySelector('#tab-description').textContent = styles[style][1]
      speed.textContent = slow ? '0.5×' : '1×'
      speed.setAttribute('aria-pressed', slow)
      speed.disabled = still
      measure()
    },
    replay() { go(active === tabs.length - 1 ? active - 1 : active + 1) },
  }
}
