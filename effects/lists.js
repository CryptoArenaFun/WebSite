import './lists.css'

const presets = [
  ['Soft finish', 135, 'The soft, feathered highlight from the original motion preview.'],
  ['Bloom', 310, 'Light spreads from your tap to both ends of the row.'],
  ['Wash', 260, 'The entire row lights up at once and fades evenly.'],
  ['Wave', 340, 'Two soft bands travel out from your tap.'],
  ['Silk', 350, 'A ribbon of light sweeps across the row from the nearer side.'],
  ['Focus', 290, 'A wide highlight settles around your finger over a full row tint.'],
  ['Echo', 390, 'A second, lighter bloom follows the first.'],
  ['Ripple', 330, 'A soft oval ring expands past the corners.'],
  ['Merge', 320, 'Light flows inward from both ends and meets at your tap.'],
  ['Press', 135, 'The original press briefly shrinks the row as the light expands.'],
  ['Wash+', 260, 'The ver02 wash reaches across both dividers and fades at the sides.'],
  ['Outline', 280, 'A fine border brightens around the row without moving its content.'],
]
const number = n => String(n).padStart(2, '0')
const title = id => number(id) + '  ' + presets[id - 1][0]
const read = value => presets.findIndex((_, i) => number(i + 1) === value) + 1
const arrow = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>'
const rounds = [
  ['#128456','12:00–12:15','Up','25.00','+22.50','Won · Claimable','gain'],
  ['#128455','11:45–12:00','Down','10.00','-10.00','Lost','loss'],
  ['#128454','11:30–11:45','Up','10.00','0.00','Tied · Claimable',''],
  ['#128453','11:15–11:30','Down','3.00','+2.55','Won · Claimable','gain'],
]
const samples = {
  history: rounds.map(([id,time,side,amount,result,status,tone]) =>
    '<span><b>' + id + '</b><small>' + time + '</small></span><span>' + side +
    '<small>' + amount + ' USDT</small></span><span><b class="' + tone + '">' + result +
    ' USDT</b><small>' + status + '</small></span>' + arrow),
  recent: rounds.map(([,time], i) => '<small>Dec 16, 2026 ' + time + '</small>' +
    ['<b class="gain">↗ Up</b>', '<b class="loss">↘ Down</b>', '<b>— Tied</b>', '<b class="gain">↗ Up</b>'][i]),
  wallet: ['MetaMask','Trust Wallet','WalletConnect','More wallets'].map(name =>
    '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20 6V3H5a2 2 0 0 0 0 4h16v13H5a2 2 0 0 1-2-2V5m18 6h-5v5h5"/></svg>' +
    '<span>' + name + '</span>' + arrow),
}

// Only the archived Press sample moves the row itself.
function illuminate(row, id, { u, v, slow, still, width, height, gutter, bottom, wallet, divider }) {
  // Extend behind both separators. Their opaque strokes cover the center,
  // leaving the light visible only at the two ends. Keep 01 as the reference.
  const inset = id === 1 ? gutter - (wallet ? 0 : 6) : 0
  const top = id === 1 ? divider : 0
  const bottomInset = id === 1 ? bottom : (row.nextElementSibling ? -divider : 0)
  row.querySelector('.row-light')?.remove()
  row.getAnimations().find(animation => animation.id === 'archive-press')?.cancel()
  const light = document.createElement('i')
  light.className = 'row-light'
  light.style.inset = top + 'px ' + inset + 'px ' + bottomInset + 'px'
  light.setAttribute('aria-hidden', 'true')
  row.append(light)
  const duration = presets[id - 1][1] * (slow ? 2 : 1)
  if (still || !light.animate) {
    light.style.background = '#b7d9ff30'
    setTimeout(() => light.remove(), 140)
    return
  }
  const w = width - 2 * inset, h = height - top - bottomInset
  const x = u * width - inset, y = v * (height - top)
  const reach = Math.max(x, w - x)
  const ink = '#85beff'
  const glow = 'radial-gradient(ellipse closest-side,#aedaff,#81bfffac 55%,transparent)'
  function layer(background, width, height, cx, cy, frames) {
    const node = document.createElement('i')
    Object.assign(node.style, {
      background, width: width + 'px', height: height + 'px',
      left: (cx - width / 2) + 'px', top: (cy - height / 2) + 'px',
    })
    light.append(node)
    return node.animate(frames.map(([offset,opacity,scale = 1,dx = 0]) =>
      ({ offset, opacity, transform: 'translateX(' + dx + 'px) scaleX(' + scale + ')' })
    ), { duration, fill: 'both' })
  }
  let base
  if (id === 10) {
    const d = 2.2 * Math.hypot(reach, Math.max(y, h-y))
    const spot = document.createElement('i')
    Object.assign(spot.style, { width:d+'px', height:d+'px', top:y-d/2+'px', left:x-d/2+'px',
      background:'radial-gradient(closest-side,#cbe4ff,transparent)' })
    light.append(spot)
    spot.animate({ transform:['scale(.06)','scale(1)'] }, { duration:300*(slow ? 2 : 1), easing:'cubic-bezier(.2,0,0,1)' })
    light.animate([{opacity:.44},{opacity:.26,offset:.34},{opacity:0}], { duration:380*(slow ? 2 : 1), easing:'ease-out' })
    base = row.animate([{ transform:'scale(1)', filter:'brightness(1)' },
      { transform:'scale(.966)', filter:'brightness(1.23)', offset:.4 },
      { transform:'scale(.966)', filter:'brightness(1.23)' }], { duration, id:'archive-press' })
  } else if (id === 12) {
    light.classList.add('outline')
    base = light.animate([{opacity:0}, {opacity:.9,offset:.22}, {opacity:0}],{duration})
  } else if (id === 1) {
    light.classList.add('original')
    base = layer('radial-gradient(ellipse closest-side,#cbe4ff,#8dc6ff80 48%,transparent)',
      Math.max(.6 * (width - 2 * gutter),155) * 2, h * 2.2, x, y,
      [[0,.06,.4],[.27,.19,.82],[.64,.08],[1,0,1.15]])
  } else {
    // All new styles have a full-width base so an edge tap still lights the far side.
    if (id === 11) light.classList.add('over-dividers')
    const peak = id === 3 || id === 11 ? .28 : id === 2 ? .16 : .135
    base = layer(ink, w, h, w/2, h/2, [[0,.05],[.16,peak],[.4,peak*.88],[.76,peak*.3],[1,0]])
    const bloom = [[0,.27,.12],[.2,.33,.52],[.5,.21,1],[.8,.075,1.15],[1,0,1.22]]
    const band = 'linear-gradient(90deg,transparent,#a6d9ff90 30%,#e0f5ff 50%,#a6d9ff90 70%,transparent)'
    if (id === 2 || id === 7) {
      layer(glow, 2.7 * reach, 3.4 * h, x, y, bloom)
      if (id === 7) layer(glow, 2.5 * reach, 3 * h, x, y,
        [[0,0,.1],[.32,0,.15],[.55,.29,.45],[.8,.15,.94],[1,0,1.22]])
    } else if (id === 4 || id === 9) {
      for (const end of [-x, w - x]) {
        const outward = [[0,.16,.55],[.23,.29,.85,end*.35],[.6,.19,1,end*.9],[1,0,1.4,end*1.14]]
        const inward = [[0,.1,1,end],[.25,.25,1,end*.65],[.6,.16,.68,end*.08],[1,0,1.3]]
        layer(band, w*.51, h, x, h/2, id === 4 ? outward : inward)
      }
    } else if (id === 5) {
      const d = u < .5 ? w : -w
      layer('linear-gradient(110deg,transparent 10%,#addcff80 36%,white 52%,transparent 90%)',
        w*.78, h, w/2, h/2, [[0,0,1,-.82*d],[.22,.31,1,-.38*d],[.62,.24,1,.29*d],[1,0,1,.85*d]])
    } else if (id === 6) {
      layer(glow, w*1.42, h*2.7, x, y, [[0,.18,1.25],[.24,.38,1],[.65,.18,.78],[1,0,.7]])
    } else if (id === 8) {
      layer('radial-gradient(ellipse closest-side,#badaff33 26%,#abd5ff 58%,transparent 85%)',
        reach*3.6, h*4.4, x, y, [[0,.14,.08],[.25,.33,.32],[.55,.24,.68],[1,0,1.25]])
    }
  }
  base.onfinish = () => light.remove()
}

export function listPreview(params, render) {
  const root = document.querySelector('#list-study')
  const [a,b] = root.querySelectorAll('section')
  const reference = a.querySelector('select')
  const compare = root.querySelector('#list-compare')
  const speed = root.querySelector('#list-speed')
  const kinds = [...root.querySelectorAll('[data-kind]')]
  const deepLink = params.get('view') === 'lists'
  let selected = (deepLink && read(params.get('style'))) || 2
  const against = deepLink && read(params.get('against'))
  let other = against || 1
  let paired = !!against
  let kind = deepLink && Object.hasOwn(samples, params.get('kind')) ? params.get('kind') : 'history'
  let half, reduced, last = [0,.5,.5]

  const picks = presets.map(([name],i) => {
    const id = i + 1
    const pick = document.createElement('button')
    pick.innerHTML = '<i aria-hidden="true"></i><span><small>' + number(id) + '</small>' + name + '</span>'
    pick.onclick = () => {
      if (paired && id === other) other = selected
      selected = id
      render()
      replay()
    }
    reference.add(new Option(title(id),id))
    root.querySelector('#list-presets').append(pick)
    return pick
  })

  function play(index, x, y) {
    last = [index,x,y]
    // Both samples have the same geometry. Read it once before inserting
    // either light, so A/B playback never forces a second layout.
    const row = b.querySelectorAll('button')[index]
    const css = getComputedStyle(row)
    const tap = {
      u: x, v: y, slow: half, still: reduced,
      width: row.clientWidth, height: row.clientHeight, wallet: kind === 'wallet',
      gutter: parseFloat(css.getPropertyValue('--gutter')), bottom: parseFloat(css.paddingBottom),
      divider: parseFloat(css.getPropertyValue('--divider-height')),
    }
    if (paired) illuminate(a.querySelectorAll('button')[index], other, tap)
    illuminate(row, selected, tap)
  }
  function replay() { play(...last) }
  for (const card of [a,b]) {
    card.onclick = event => {
      const row = event.target.closest('button')
      if (!row) return
      const rect = row.getBoundingClientRect()
      const x = event.detail ? (event.clientX - rect.left) / rect.width : .5
      const y = event.detail ? (event.clientY - rect.top) / rect.height : .5
      play(Number(row.dataset.index), x, y)
    }
  }
  function fill() {
    last = [0,.5,.5]
    for (const card of [a,b]) {
      card.querySelectorAll('button').forEach(row => row.remove())
      samples[kind].slice(0, paired ? 2 : 4).forEach((html,i) => {
        const row = document.createElement('button')
        row.className = 'sample-' + kind
        row.dataset.index = i
        row.innerHTML = html
        card.append(row)
      })
    }
  }
  fill()
  compare.onclick = () => { paired = !paired; fill(); render(); replay() }
  reference.onchange = () => {
    other = Number(reference.value)
    render()
    replay()
  }
  kinds.forEach(button => {
    button.onclick = () => { kind = button.dataset.kind; fill(); render(); replay() }
  })
  return {
    replay,
    update(query, slow, still) {
      half = slow
      reduced = still
      if (!paired || other === selected) other = selected === 1 ? 2 : 1
      a.hidden = !paired
      reference.value = other
      for (const option of reference.options) option.disabled = Number(option.value) === selected
      compare.setAttribute('aria-pressed', paired)
      speed.textContent = slow ? '0.5×' : '1×'
      speed.setAttribute('aria-pressed', slow)
      speed.disabled = still
      kinds.forEach(button => button.setAttribute('aria-pressed', kind === button.dataset.kind))
      picks.forEach((button,i) => button.setAttribute('aria-pressed', i + 1 === selected))
      root.querySelector('#list-choice').textContent = (paired ? 'B   ' : '') + title(selected)
      root.querySelector('#list-description').textContent = presets[selected - 1][2]
      if (paired) document.querySelector('#intro').textContent = 'Tap either list to play both styles from the same spot.'
      query.set('view','lists')
      query.set('style',number(selected))
      if (paired) query.set('against',number(other))
      if (kind !== 'history') query.set('kind',kind)
    },
  }
}
