import React, {useLayoutEffect, useRef} from 'react'
import {WalletButton as SiteWallet} from '../test/WalletButton'
import {formatUnits} from '../test/balance'
import {shouldDismiss} from '../src/fast/geometry'
import {pairingIssue} from '../ver01/pairing.js'
import {overlayHistory} from '../src/fast/overlayHistory'
import {practice} from '../src/fast/practice'
import {afterTap} from '../src/fast/feedback'
import {feedback} from './feedback.js'
import {mount} from './account.js'
import css from '../ver01/panel.css?inline'
import mobileCss from './mobile.css?inline'
import desktopCss from './desktop.css?inline'
import '../ver01/arena.css'
import './list-feedback.css'
import listCss from './list-feedback.css?inline'

feedback(document)
// The shared picker unmounts immediately. Hold only its ordinary Close
// while the picker is idle. Never defer cancellation of a pending request.
document.addEventListener('click',event=>{
  const button=event.target.closest?.('.wa-close')
  const picker=button?.parentElement?.querySelector('.wa-tabs')
  if(!picker||!event.isTrusted||event.defaultPrevented||!button.hasAttribute('data-pressed'))return
  event.stopPropagation()
  afterTap(button,()=>{if(picker.isConnected)button.click()})
},true)
const panel = mount({
  css: css + mobileCss + desktopCss + listCss, shouldDismiss, afterTap, logo: __INLINE_ICONS__.CryptoArenaLogo,
  openWallet: () => document.querySelector('#root .header .connect').click(),
  qr: async link => (await import('qrcode')).default.toDataURL(link,{width:420,margin:3})
})

overlayHistory.current=panel.routes
practice.current=panel.book
practice.onClockError=panel.onClockError

export function WalletButton(props) {
  const {account,funds} = props
  const session = useRef(null)
  useLayoutEffect(() => {
    panel.update(account?.address, funds === 'error' ? 'error' : funds && {
      bnb:formatUnits(funds.bnb,8), usdt:formatUnits(funds.usdt,6)
    }, props.refresh, session.current)
  }, [account, funds, props.refresh])
  return <SiteWallet {...props} sessionRef={session} pairingIssue={pairingIssue}/>
}
