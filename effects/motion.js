import { rippleBox } from '../src/theme/gestures.ts'

export const styles = [
  'Current', 'Soft bloom', 'Oval wave', 'Halo',
  'Center out', 'Light sweep', 'Twin pulse', 'Even glow',
  'Silk flow', 'Split wave', 'Edge light', 'Focus', 'Tide', 'Water drop',
  'Orbit', 'Shimmer', 'Arrow flow', 'Aurora', 'Corners', 'Velvet',
  'Contour',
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
  button.toggleAttribute('data-contour', id === 21 && !still)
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
  if (id === 21) {
    contour(layer, w, h, x, y, durationScale)
    return
  }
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
    ink.animate(options.frames || [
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

  // The new styles use button-sized layers. Each transform is relative to
  // the button centre, so a press in a corner can reach the opposite edge.
  const cx = w / 2, cy = h / 2
  const side = button.matches('.down') ? -1 : 1
  const frame = (tx, ty, sx = 1, sy = sx) => ({
    transform: 'translate(' + tx + 'px,' + ty + 'px) scale(' + sx + ',' + sy + ')',
  })
  const atTap = (sx, sy = sx) => frame(x - cx, y - cy, sx, sy)
  const flow = (shape, frames, expand, fadeAt, fade, power = 1, delay = 0, easing = soften) =>
    wave(cx, cy, w, h, expand, fadeAt, fade, { shape, frames, power, delay, easing })

  switch (id) {
    case 1:
      if (button.closest('.panel') || button.matches('.chip')) {
        wave(x, y, radius * 2.2, radius * 2.2, 300, 0, 380, { shape: 'account-ink', start: .06, easing: ease })
      } else {
        const reach = Math.max(diameter, radius * 2.2)
        wave(x, y, reach, reach, 280, 320, 200, { start: 0, easing: ease })
      }
      break
    case 2:
      wave(x, y, radius * 2.5, radius * 2.5, 550, 108, 465, { shape: 'bloom', power: 1.22 })
      break
    case 3:
      // Follow the control's proportions, even for an off-centre tap.
      wave(x, y, dx * 3.1, dy * 3.1, 460, 210, 330, { shape: 'oval' })
      break
    case 4:
      wave(x, y, radius * 2.7, radius * 2.7, 620, 160, 440, { shape: 'ring', easing: 'ease-out' })
      break
    case 5:
      flow('center', [frame(0, 0, .08, 1), frame(0, 0, 1.55, 1)], 490, 170, 390, 1, 0, 'ease-out')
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
      break
    case 9:
      // Start round under the fingertip, then broaden into a soft rectangle.
      flow('silk', [
        atTap(.24 * h / w, .24),
        { ...frame((x - cx) * .5, (y - cy) * .5, .82, 1.24), offset: .48 },
        frame(0, 0, 1.72, 1.66),
      ], 560, 140, 450, .97)
      break
    case 10:
      for (const sign of [-1, 1]) {
        flow('split', [atTap(.28, 1.55), frame(sign * w * .68, 0, .74, 2.4)],
          540, 130, 410, .76, 0, 'cubic-bezier(.27,.44,.29,1)')
      }
      break
    case 11:
      // Light the actual edges without drawing an inner outline.
      wave(x, y, h * 2, h * 2, 360, 48, 295, { shape: 'bloom', power: .7 })
      flow('edge', [frame(0, 0, 1.15, 1.35), frame(0, 0)], 345, 214, 365, 1.16, 65)
      break
    case 12:
      flow('focus', [frame(0, 0, 1.82), atTap(.18 * h / w, .18)],
        435, 215, 260, 1.05, 0, 'ease-in-out')
      wave(x, y, h * 1.55, h * 1.55, 305, 24, 265, { shape: 'bloom', delay: 298, power: .86 })
      break
    case 13:
      flow('tide', [frame(0, side * h, 1, side), frame(0, -side * h * .64, 1, side)],
        570, 245, 355, .98, 0, 'cubic-bezier(.32,.23,.25,1)')
      break
    case 14:
      wave(x, y, dx * 3.65, dy * 3.65, 690, 188, 490,
        { shape: 'drop', easing: 'cubic-bezier(.25,.36,.25,1)', power: 1.12 })
      break
    case 15: {
      // Traverse each edge in proportion to its length.
      const ax = cx, ay = cy
      const perimeter = 4 * (ax + ay) || 1
      const stops = [[0, -ay], [ax, -ay], [ax, ay], [-ax, ay], [-ax, -ay], [0, -ay]]
      let distance = 0
      const frames = stops.map(([px, py], i) => {
        if (i) distance += Math.hypot(px - stops[i - 1][0], py - stops[i - 1][1])
        return { ...frame(px, py), offset: Math.min(1, distance / perimeter) }
      })
      const size = Math.min(104, h * 1.5)
      wave(cx, cy, size, size, 800, 655, 146, { frames, shape: 'bloom', power: 1.55, easing: 'linear' })
      break
    }
    case 16:
      flow('shimmer', [frame(-w, 0), frame(w, 0)], 625, 425, 205, 1.16, 0, 'ease-in-out')
      break
    case 17:
      // Overscan so the moving gradient never exposes the edge of its own box.
      flow('arrow', [frame(-w * .72, side * h * .74, 2.55, side * 2.55),
        frame(w * .68, -side * h * .72, 2.55, side * 2.55)], 565, 225, 355, 1.23, 0, 'ease-out')
      break
    case 18:
      flow('aqua', [atTap(.25), frame(-w * .38, -h * .19, 1.63, 2.12)],
        715, 210, 510, 1.4)
      flow('lilac', [atTap(.2), frame(w * .38, h * .22, 1.55, 1.94)],
        630, 195, 440, 1.52, 74)
      break
    case 19:
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        flow('bloom', [frame(cx * sx, cy * sy, .23), frame(cx * sx * .44, cy * sy * .44, 1.14)],
          555, 165, 415, .85, sx * sy < 0 ? 0 : 85)
      }
      break
    case 20:
      flow('velvet', [atTap(.35, .58), frame(0, 0, 1.44, 1.66)], 340, 90, 275, 1.16)
      flow('satin', [frame(0, h * .28), frame(0, -h * .25, 1.44, 1.65)],
        490, 85, 405, .8, 92)
      break
  }
  setTimeout(() => layer.remove(), time(end) + 32)
}

// A small contact spot gives way to a broader, button-shaped wash.
// Interpolate its bounds from the tap to all four edges simultaneously.
// The start stays round even on the widest buttons.
function contour(layer, w, h, x, y, speed) {
  layer.classList.add('contour')
  const size = Math.min(24, Math.min(w, h) * .46)
  const duration = Math.min(510, 355 + w * .42) * speed
  const dx = x - w / 2, dy = y - h / 2
  const contact = document.createElement('span')
  const wash = document.createElement('span')
  layer.append(wash, contact)

  function bounds(progress, spread, opacity, offset) {
    const tx = dx * (1 - progress), ty = dy * (1 - progress)
    const sx = size / w * (1 - progress) + spread
    const sy = size / h * (1 - progress) + spread
    return {
      transform: 'translate(' + tx + 'px,' + ty + 'px) scale(' + sx + ',' + sy + ')',
      opacity, offset,
    }
  }

  // The wash slows as it passes the edge. Fade in place, without a return wave.
  wash.animate([
    bounds(0, 0, 0, 0),
    bounds(.21, .29, .16, .08),
    bounds(.56, .73, .22, .21),
    bounds(.83, 1.34, .17, .36),
    bounds(1, 1.96, .105, .56),
    bounds(1, 1.96, .035, .79),
    bounds(1, 1.96, 0, 1),
  ], { duration, fill: 'both' })

  const diameter = Math.min(130, Math.max(50, h * 1.5))
  const spot = (scale, opacity, offset) => ({
    transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + diameter * scale / w + ',' + diameter * scale / h + ')',
    opacity, offset,
  })
  contact.animate([
    spot(.17, .12, 0), spot(.49, .28, .17), spot(.78, .12, .45), spot(1, 0, 1),
  ], { duration: duration * .5, fill: 'both' })
  setTimeout(() => layer.remove(), duration + 32)
}
