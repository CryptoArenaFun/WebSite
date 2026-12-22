import './messages.css'

const designs = [
  ['Arena', 'A centered popup like the Arena help panel. Tap Close or the backdrop to dismiss.'],
  ['Focus', 'A brief, centered message. Tap or scroll to keep going.'],
  ['Glass', 'A compact, translucent card in the center. The page stays interactive.'],
  ['Banner', 'A notification at the top with a countdown line.'],
  ['Capsule', 'A small confirmation above the bottom navigation.'],
  ['Bubble', 'A short message beside the button that triggered it.'],
  ['Island', 'A small pill at the top. The ring shows how long it will stay.'],
  ['Edge', 'A side notification with a colored edge and a short explanation.'],
  ['Inline', 'The message replaces the link inside the sample card for a moment.'],
  ['Action', 'The message stays until dismissed. Select Error to test the Retry button.'],
  ['Classic', 'The blue notification from the earlier ver02 design.'],
  ['Halo', 'The original Focus style with a larger icon and a dimmed background.'],
  ['Arena Classic', 'An Arena popup with just the short Classic message. Tap Close or the backdrop to dismiss.']
]
const messages = {
  copy: ['Link copied', 'Your invitation link is ready to share.', 'M5 12.5 9.5 17 19 7'],
  update: ['Balance updated', 'Your latest practice balance is now visible.', 'M4 10a8 8 0 1 1 1 7M4 4v6h6'],
  error: ['Couldn’t copy link', 'Try again or select the link to copy it manually.', 'M12 5v9m0 4v1'],
  info: ['Practice mode', 'Your entries use a simulated balance.', 'M12 11v7m0-12v.5'],
  pending: ['Entry pending', 'Waiting for the next round to start.', 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2'],
  warning: ['Low BNB balance', 'Check your balance before entering a round.', 'M12 3 2 20h20L12 3Zm0 6v5m0 3v.1']
}
const focusDuration = { copy: 1200, update: 1500, info: 1600, error: 2400, pending: 1800, warning: 2400 }
const number = i => String(i + 1).padStart(2, '0')
const byId = id => document.getElementById('message-' + id)

export function messagePreview(params, render) {
  const panel = byId('study'), presets = byId('presets'), preview = byId('preview')
  const live = byId('live'), modal = byId('modal'), play = byId('play')
  const open = params.get('view') === 'messages'
  let choice = open ? Math.max(0, designs.findIndex((_, i) => number(i) === params.get('style'))) : 0
  let kind = open && Object.hasOwn(messages, params.get('kind')) ? params.get('kind') : 'copy'
  let still, slow, timer
  const isArena = () => ['01', '13'].includes(number(choice))
  const scene = byId('scene')
  const field = scene.querySelector('.sample-link')
  const liveHome = live.parentElement
  const starts = ['scale(.96)', 'none', 'translateY(8px)', 'translateY(-22px)', 'translateY(16px)', 'translateY(6px)',
    'translateY(-8px) scale(.94)', 'translateX(26px)', 'translateY(4px)', 'translateY(12px)', 'none', 'scale(.9)', 'scale(.96)']
  designs.forEach(([name], i) => {
    const button = document.createElement('button')
    button.innerHTML = '<i aria-hidden="true"><em></em></i><span><small>' + number(i) + '</small>' + name + '</span>'
    button.onclick = () => { choice = i; render() }
    presets.append(button)
  })
  for (const button of byId('kind').children) {
    button.onclick = () => { kind = button.dataset.kind; render() }
  }
  function clear() {
    clearTimeout(timer)
    if (modal.open) modal.close()
    preview.hidden = live.dataset.style === '09'
    live.replaceChildren()
    if (live.parentElement === field) liveHome.append(live)
    live.removeAttribute('data-style')
    live.removeAttribute('data-kind')
  }
  function draw(target, sample = kind) {
    const [title, detail, path] = messages[sample]
    target.dataset.style = number(choice)
    target.dataset.kind = sample
    const style = target.dataset.style
    const times = { '02': focusDuration[sample], '07': 2200, '08': 3200, '09': 2000, '11': 2500, '12': 2000 }
    const duration = (slow ? 2 : 1) * (times[style] || 2400)
    target.style.setProperty('--time', duration + 'ms')
    const icon = '<i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="' + path + '"/></svg></i>'
    const close = target === modal ? '<button autofocus>Close</button>' : '<span>Close</span>'
    const action = sample === 'error' ? 'Retry' : 'Dismiss'
    const control = target === live ? '<button>' + action + '</button>' : '<span>' + action + '</span>'
    const ring = style === '07' ? '<svg class="timer-ring" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" pathLength="100"/></svg>' : ''
    target.innerHTML = '<div class="message-card">' + (!isArena() && style !== '11' ? icon : '') +
      '<div><b' + (target === modal ? ' id="message-title"' : '') + '>' + title + '</b>' +
      '<p' + (target === modal ? ' id="message-detail"' : '') + '>' + detail + '</p></div>' +
      (style === '10' ? control : isArena() ? close : ring) + '</div>'
    if (target === modal) target.querySelector('button').onclick = () => modal.close()
    if (style === '10' && target === live) {
      const button = target.querySelector('button')
      button.onclick = () => {
        const keyboard = button.matches(':focus-visible')
        if (sample === 'error') {
          draw(live, 'copy')
          if (keyboard) live.querySelector('button').focus({ preventScroll: true })
        } else {
          clear()
          if (keyboard) play.focus({ preventScroll: true })
        }
      }
    }
    if (!still && target.firstChild.animate && style !== '11') {
      const start = starts[choice]
      target.firstChild.animate([{ opacity: 0, transform: start }, { opacity: 1, transform: 'none' }],
        { duration: (choice === 1 ? 110 : 195) * (slow ? 2 : 1), easing: 'cubic-bezier(.16,1,.3,1)' })
    }
    return duration
  }
  function positionNotice() {
    if (live.dataset.style !== '06') return
    const box = play.getBoundingClientRect()
    const above = box.top > 76
    live.dataset.side = above ? 'above' : 'below'
    live.style.setProperty('--anchor-y', (above ? box.top - 12 : box.bottom + 12) + 'px')
    live.style.setProperty('--anchor-x', (box.left + box.width / 2) + 'px')
    live.style.setProperty('--edge', Math.max(12, innerWidth - box.right) + 'px')
  }
  function replay() {
    clear()
    preview.hidden = true
    if (isArena()) {
      if (number(choice) === '13') modal.removeAttribute('aria-describedby')
      else modal.setAttribute('aria-describedby', 'message-detail')
      draw(modal)
      modal.showModal()
      modal.querySelector('button').focus({ preventScroll: true })
      return
    }
    if (number(choice) === '09') field.append(live)
    const duration = draw(live)
    if (live.dataset.style === '09') {
      const rect = field.getBoundingClientRect()
      if (rect.top < 0 || rect.bottom > innerHeight) field.scrollIntoView({ block: 'center', behavior: 'instant' })
    }
    positionNotice()
    if (live.dataset.style === '10') return
    const card = live.firstChild
    timer = setTimeout(() => {
      if (live.dataset.style === '11' || still || !card.animate) return clear()
      const fade = card.animate({ opacity: [1, 0] }, { duration: slow ? 290 : 145, fill: 'both' })
      fade.onfinish = () => { if (card.isConnected) clear() }
    }, duration)
  }
  function dismissFocus() {
    if (live.dataset.style === '02') clear()
  }
  // Keep the first interaction available to the control beneath the message.
  document.addEventListener('pointerdown', dismissFocus, { capture: true, passive: true })
  document.addEventListener('keydown', dismissFocus, true)
  window.addEventListener('scroll', dismissFocus, { passive: true })
  play.onclick = replay
  scene.onclick = event => {
    if (isArena() && event.target.closest('.message-card > span')) preview.hidden = true
    else replay()
  }
  scene.onkeydown = event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      replay()
    }
  }
  modal.onclose = () => { preview.hidden = false }
  modal.onclick = event => { if (event.target === modal) modal.close() }
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && live.firstChild) clear() })
  window.addEventListener('resize', positionNotice)
  window.addEventListener('scroll', positionNotice, { passive: true })
  return { clear, replay, update(query, halfSpeed, quiet) {
    still = quiet
    slow = halfSpeed
    Array.from(presets.children).forEach((el, i) => el.setAttribute('aria-pressed', i === choice))
    for (const el of byId('kind').children) el.setAttribute('aria-pressed', el.dataset.kind === kind)
    byId('speed').disabled = still
    byId('speed').textContent = slow ? '0.5×' : '1×'
    byId('speed').setAttribute('aria-pressed', slow)
    byId('name').textContent = number(choice) + '  ' + designs[choice][0]
    byId('description').textContent = designs[choice][1]
    panel.dataset.kind = kind
    const parent = number(choice) === '09' ? field : scene
    if (preview.parentElement !== parent) parent.append(preview)
    preview.hidden = false
    draw(preview)
    query.set('view', 'messages')
    query.set('style', number(choice))
    if (kind !== 'copy') query.set('kind', kind)
  } }
}
