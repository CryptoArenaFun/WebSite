import { rippleBox } from '../src/theme/gestures.ts'

export const styles = [
  'Current', 'Soft bloom', 'Oval wave', 'Halo',
  'Center out', 'Light sweep', 'Twin pulse', 'Even glow',
]

const presses = new WeakMap()
const ease = 'cubic-bezier(.2,0,0,1)'
const soften = 'cubic-bezier(.19,.62,.27,1)'

export function preview(button, id, durationScale, still, event) {
  const prior = presses.get(button)
  if (prior) {
    clearTimeout(prior.release)
    prior.layer?.remove()
  }
  const state = {}
  presses.set(button, state)
  button.style.setProperty('--time', durationScale)
  button.setAttribute('data-pressed', '')
  state.release = setTimeout(() => button.removeAttribute('data-pressed'), 140 * durationScale)
  if (still) return

  const rect = button.getBoundingClientRect()
  const w = button.clientWidth, h = button.clientHeight
  const touch = event && event.detail > 0
  const box = rippleBox(
    touch ? event.clientX : rect.left + rect.width / 2,
    touch ? event.clientY : rect.top + rect.height / 2,
    rect, button.offsetWidth, button.offsetHeight, button.clientLeft, button.clientTop,
  )
  const diameter = parseFloat(box.width)
  const x = parseFloat(box.left) + diameter / 2
  const y = parseFloat(box.top) + diameter / 2
  const dx = Math.max(x, w - x), dy = Math.max(y, h - y)
  const radius = Math.hypot(dx, dy)
  const layer = document.createElement('span')
  layer.className = 'light'
  layer.ariaHidden = 'true'
  button.append(layer)
  state.layer = layer
  const strength = button.matches('.pool') ? .06 : .28
  const time = ms => ms * durationScale
  let end = 0

  function wave(cx, cy, width, height, expand, fadeAt, fade, options = {}) {
    const { delay = 0, shape = '', start = .05, power = 1, easing = soften } = options
    const ink = document.createElement('span')
    ink.className = shape
    Object.assign(ink.style, {
      left: cx - width / 2 + 'px', top: cy - height / 2 + 'px',
      width: width + 'px', height: height + 'px',
    })
    layer.append(ink)
    const sweep = shape === 'sweep'
    ink.animate([
      { transform: sweep ? 'translateX(0) skewX(-18deg)' : 'scale(' + start + ')' },
      { transform: sweep ? 'translateX(200%) skewX(-18deg)' : 'scale(1)' },
    ], { duration: time(expand), delay: time(delay), easing, fill: 'both' })
    const opacity = strength * power
    if (shape === 'account-ink') {
      ink.animate([{ opacity: .44 }, { opacity: .26, offset: .34 }, { opacity: 0 }],
        { duration: time(380), easing: 'ease-out', fill: 'both' })
      end = 380
      return
    }
    ink.animate([
      { opacity: start === 0 || sweep ? opacity : 0 },
      { opacity, offset: Math.min(42, fadeAt) / (fadeAt + fade) },
      { opacity, offset: fadeAt / (fadeAt + fade), easing: 'ease-out' },
      { opacity: 0 },
    ], { duration: time(fadeAt + fade), delay: time(delay), fill: 'both' })
    end = Math.max(end, delay + Math.max(expand, fadeAt + fade))
  }

  switch (id) {
    case 1:
      if (button.closest('.panel') || button.matches('.chip')) {
        wave(x, y, radius * 2.2, radius * 2.2, 300, 0, 380, { shape: 'account-ink', start: .06, easing: ease })
      } else {
        wave(x, y, diameter, diameter, 280, 320, 200, { start: 0, easing: ease })
      }
      break
    case 2:
      wave(x, y, radius * 2.5, radius * 2.5, 550, 108, 465, { shape: 'bloom', power: 1.22 })
      break
    case 3:
      // Follow the control's proportions, even for an off-centre tap.
      wave(x, y, dx * 2.8, dy * 2.8, 460, 210, 330, { shape: 'oval' })
      break
    case 4:
      wave(x, y, radius * 2.7, radius * 2.7, 620, 160, 440, { shape: 'ring', easing: 'ease-out' })
      break
    case 5:
      wave(w / 2, h / 2, w * 1.55, h * 2, 490, 170, 390, { shape: 'center', easing: 'ease-out' })
      break
    case 6:
      wave(-w / 2, h / 2, w, h, 565, 355, 210, { shape: 'sweep', easing: 'ease-in-out' })
      break
    case 7:
      for (const delay of [0, 170]) {
        wave(x, y, radius * 2.6, radius * 2.6, 480, 120, 350, { shape: 'ring', delay, power: .86 })
      }
      break
    case 8:
      wave(w / 2, h / 2, w, h, 1, 86, 290, { shape: 'even', start: 1, power: .68 })
  }
  setTimeout(() => layer.remove(), time(end) + 32)
}
