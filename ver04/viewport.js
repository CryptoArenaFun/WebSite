// Device geometry is independent of the browser's keyboard-resized viewport.
// A narrow desktop window, tablet in split view or iPad in desktop mode is not a phone.
export function phoneDisplay(ua, width, height, touch) {
  return touch && Math.min(width, height) < 600 &&
    (/iPhone|iPod/i.test(ua) || (/Android/i.test(ua) && /Mobile/i.test(ua)))
}

function orientationHint() {
  const hint = document.createElement('dialog')
  hint.id = 'portrait-hint'
  hint.setAttribute('aria-labelledby', 'portrait-title')
  hint.innerHTML = `
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8"
      stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="12" y="3" width="15" height="26" rx="3"/><path d="M18 25h3M3 19V9m0 0 4 4M3 9l-2 4M3 19q0 5 5 5"/>
    </svg>
    <h2 id="portrait-title">Rotate your phone</h2>
    <p>Hold your phone upright for the best view of the chart and controls.</p>
    <form method="dialog"><button>Continue in landscape</button></form>`
  document.body.append(hint)
  return hint
}

export function installViewport(root) {
  const html = document.documentElement
  const viewport = window.visualViewport
  const host = root.host
  const touch = navigator.maxTouchPoints > 0 || matchMedia('(any-pointer:coarse)').matches
  const isPhone = () => phoneDisplay(navigator.userAgent, screen.width, screen.height, touch)
  const isSideways = () => screen.width > screen.height ||
    screen.orientation?.type?.startsWith('landscape') || Math.abs(window.orientation) === 90
  let portraitScroll = scrollY
  let hint, landscape = false, saved, frame = 0, settle = 0
  let previousWidth = innerWidth, firstView = true
  const input = () => {
    const field = root.activeElement || document.activeElement
    return field?.matches('input:not([type]),input[type=text],input[type=search],input[type=number],textarea') ? field : null
  }

  function orient() {
    const sideways = isPhone() && isSideways() && innerWidth > innerHeight
    if (sideways === landscape) return
    landscape = sideways
    if (sideways) {
      // Respect focus in a keyboard or an existing approval/confirmation sheet.
      if (input() || root.querySelector('dialog[open]') ||
          document.querySelector('dialog[open],[role=dialog]')) return
      hint ??= orientationHint()
      hint.showModal()
    } else if (hint?.open) hint.close()
  }

  function fit() {
    frame = 0
    const field = input()
    const account = field?.getRootNode() === root
    const wallet = !!field?.closest('.wa')
    const height = viewport?.height ?? innerHeight
    const top = viewport?.offsetTop ?? 0
    // Amount already has its own picker, viewport tracking and scroll restoration.
    host.toggleAttribute('data-editing', account && touch)
    html.toggleAttribute('data-wallet-input', wallet && touch)
    if (!touch || (!account && !wallet)) {
      html.style.removeProperty('--view-height')
      html.style.removeProperty('--view-top')
      html.style.removeProperty('--view-bottom')
      return
    }
    html.style.setProperty('--view-height', Math.max(0, height - 12) + 'px')
    html.style.setProperty('--view-top', top + 'px')
    html.style.setProperty('--view-bottom', Math.max(0, innerHeight - top - height) + 'px')
    const bounds = field.getBoundingClientRect()
    const area = field.closest('.sheet-content,.wa-body,.pager>div,.detail-view>div')
    const clip = area?.getBoundingClientRect()
    const low = Math.max(top,clip?.top ?? top) + 10
    const high = Math.min(top + height,clip?.bottom ?? (top + height)) - 10
    // Keep room for at least one search result and the sheet's Close control.
    const extra = wallet ? 64 : 0
    const delta = wallet && clip && height < 365
      ? bounds.top - clip.top - 62
      : bounds.top < low ? bounds.top - low : Math.max(0,bounds.bottom + extra - high)
    if (Math.abs(delta) > .5) {
      if (area && area.scrollHeight > area.clientHeight && getComputedStyle(area).overflowY === 'auto')
        area.scrollTop += delta
      else window.scrollBy(0,delta)
    }
  }

  function scheduleFit() {
    if (!frame) frame = requestAnimationFrame(fit)
    clearTimeout(settle)
    settle = setTimeout(fit,320)
  }

  function resize() {
    const width = innerWidth
    const widthChanged = width !== previousWidth
    if (widthChanged) {
      // Remember the reader's place across a phone rotation, not across navigation.
      if (!landscape && width > previousWidth && isSideways() && isPhone() && !input()) {
        saved = {y:portraitScroll,width:previousWidth,page:document.title}
      }
      if (saved && width === saved.width && width < innerHeight) {
        const origin = saved
        saved = null
        requestAnimationFrame(() => {
          if (innerWidth === width && document.title === origin.page && !input()) window.scrollTo(0,origin.y)
        })
      }
      previousWidth = width
    }
    // Address bars and the keyboard can invert the viewport aspect ratio.
    if (firstView || widthChanged || landscape) orient()
    firstView = false
    scheduleFit()
  }
  window.addEventListener('scroll',()=>{
    if (innerWidth === previousWidth && !landscape && innerWidth < innerHeight) portraitScroll = scrollY
  },{passive:true})
  window.addEventListener('resize',resize)
  screen.orientation?.addEventListener?.('change',()=>requestAnimationFrame(resize))
  viewport?.addEventListener('resize',scheduleFit)
  viewport?.addEventListener('scroll',()=>{
    if (input()?.closest('.wa,dialog')) scheduleFit()
  })
  document.addEventListener('focusin',scheduleFit,true)
  document.addEventListener('focusout',scheduleFit,true)
  window.addEventListener('popstate',()=>{saved = null})
  window.addEventListener('pageshow',resize)
  resize()
}
