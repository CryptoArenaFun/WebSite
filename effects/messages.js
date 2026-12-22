import './messages.css'

const designs = [
  ['Arena', 'A centered popup like the Arena help panel. Tap Close or the backdrop to dismiss.'],
  ['Focus', 'A brief, centered message. Tap or scroll to keep going.'],
  ['Glass', 'A compact, translucent card in the center. The page stays interactive.'],
  ['Banner', 'A notification at the top with a countdown line.'],
  ['Capsule', 'A small confirmation above the bottom navigation.'],
  ['Bubble', 'A short message beside the button that triggered it.']
]
const messages = {
  copy: ['Link copied', 'Your invitation link is ready to share.', 'M5 12.5 9.5 17 19 7'],
  update: ['Balance updated', 'Your latest practice balance is now visible.', 'M4 10a8 8 0 1 1 1 7M4 4v6h6'],
  error: ['Couldn’t copy link', 'Try again or select the link to copy it manually.', 'M12 5v9m0 4v1'],
  info: ['Practice mode', 'Your entries use a simulated balance.', 'M12 11v7m0-12v.5']
}
const focusDuration = { copy: 1200, update: 1500, info: 1600, error: 2400 }
const number = i => String(i + 1).padStart(2, '0')
const byId = id => document.getElementById('message-' + id)

export function messagePreview(params, render) {
  const panel = byId('study'), presets = byId('presets'), preview = byId('preview')
  const live = byId('live'), modal = byId('modal'), play = byId('play')
  const open = params.get('view') === 'messages'
  let choice = open ? Math.max(0, designs.findIndex((_, i) => number(i) === params.get('style'))) : 0
  let kind = open && Object.hasOwn(messages, params.get('kind')) ? params.get('kind') : 'copy'
  let still, slow, timer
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
    preview.hidden = false
    live.replaceChildren()
    live.removeAttribute('data-style')
  }
  function draw(target) {
    const [title, detail, path] = messages[kind]
    target.dataset.style = number(choice)
    target.dataset.kind = kind
    const duration = (slow ? 2 : 1) * (choice === 1 ? focusDuration[kind] : 2400)
    target.style.setProperty('--time', duration + 'ms')
    const icon = '<i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="' + path + '"/></svg></i>'
    const close = target === modal ? '<button autofocus>Close</button>' : '<span>Close</span>'
    target.innerHTML = '<div class="message-card">' + (choice ? icon : '') +
      '<div><b' + (target === modal ? ' id="message-title"' : '') + '>' + title + '</b>' +
      '<p' + (target === modal ? ' id="message-detail"' : '') + '>' + detail + '</p></div>' +
      (choice ? '' : close) + '</div>'
    if (target === modal) target.querySelector('button').onclick = () => modal.close()
    if (!still && target.firstChild.animate) {
      const start = ['scale(.96)', 'none', 'translateY(8px)', 'translateY(-22px)', 'translateY(16px)', 'translateY(6px)'][choice]
      target.firstChild.animate([{ opacity: 0, transform: start }, { opacity: 1, transform: 'none' }],
        { duration: (choice === 1 ? 110 : 195) * (slow ? 2 : 1), easing: 'cubic-bezier(.16,1,.3,1)' })
    }
    return duration
  }
  function positionBubble() {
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
    if (!choice) {
      draw(modal)
      modal.showModal()
      modal.querySelector('button').focus({ preventScroll: true })
      return
    }
    const duration = draw(live)
    positionBubble()
    const card = live.firstChild
    timer = setTimeout(() => {
      if (still || !card.animate) return clear()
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
  const scene = byId('scene')
  scene.onclick = event => {
    if (event.target.closest('.message-card > span')) preview.hidden = true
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
  window.addEventListener('resize', positionBubble)
  window.addEventListener('scroll', positionBubble, { passive: true })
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
    draw(preview)
    query.set('view', 'messages')
    query.set('style', number(choice))
    if (kind !== 'copy') query.set('kind', kind)
  } }
}
