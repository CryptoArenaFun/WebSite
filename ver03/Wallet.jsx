import React, {useLayoutEffect, useRef} from 'react'
import {WalletButton as SiteWallet} from '../test/WalletButton'
import {formatUnits} from '../test/balance'
import {shouldDismiss} from '../src/fast/geometry'
import {pairingIssue} from '../ver01/pairing.js'
import {overlayHistory} from '../src/fast/overlayHistory'
import {practice} from '../src/fast/practice'
import {afterTap} from '../src/fast/feedback'
import {feedback} from '../ver02/feedback.js'
import {mount} from './account.js'
import {liveStart} from './arena/live-chart'
import {installViewport} from '../ver02/viewport.js'
import css from '../ver01/panel.css?inline'
import mobileCss from '../ver02/mobile.css?inline'
import desktopCss from '../ver02/desktop.css?inline'
import '../ver01/arena.css'
import '../ver02/list-feedback.css'
import listCss from '../ver02/list-feedback.css?inline'

import workspace from './workspace.css?inline'
import {network} from './catalog.ts'

// Never send another chain's configuration to the BSC-only wallet adapter.
if(network.wallet!=='bsc'||network.chainId!==56)throw Error('Unsupported wallet adapter')
feedback(document)
// These local controls can unmount or move on the very next render.
// Leave wallet activation, clipboard, and pending cancellations synchronous.
document.addEventListener('click',event=>{
  if(!event.isTrusted||event.defaultPrevented)return
  const button=event.target.closest?.('.wa-close,.wa-more,.wa-alert button,.rr>small button,.rr-list button:not(:has([data-tone]))')
  if(!button?.hasAttribute('data-pressed'))return
  const picker=button.closest('.wa-body')?.querySelector('.wa-tabs')
  if(button.matches('.wa-close')&&!picker)return
  event.stopPropagation()
  afterTap(button,()=>{if(!picker||picker.isConnected)button.click()})
},true)
const panel = mount({
  liveStart,
  css: css + mobileCss + desktopCss + listCss + workspace, shouldDismiss, afterTap, logo: __INLINE_ICONS__.CryptoArenaLogo,
  openWallet: () => document.querySelector('#root .header .connect').click(),
  qr: async link => (await import('qrcode')).default.toDataURL(link,{width:420,margin:3})
})

installViewport(panel.root)
overlayHistory.current=panel.routes
practice.current=panel.book
practice.onClockError=panel.onClockError

export function WalletButton(props) {
  const {account,funds} = props
  const session = useRef(null)
  useLayoutEffect(() => {
    // The shared React picker lives outside the account shadow root.
    const picker=document.querySelector('#root dialog.wa')
    if(!picker)return
    const dismiss=()=>{
      if(picker.open)picker.dispatchEvent(new Event('cancel',{cancelable:true}))
    }
    const sync=()=>{
      if(picker.open)panel.routes.overlay('wallet',()=>panel.routes.close('wallet'),dismiss)
      else panel.routes.close('wallet')
    }
    const observer=new MutationObserver(sync)
    observer.observe(picker,{attributes:true,attributeFilter:['open']})
    sync()
    return ()=>observer.disconnect()
  },[])
  useLayoutEffect(() => {
    panel.update(account?.address, funds === 'error' ? 'error' : funds && {
      bnb:formatUnits(funds.bnb,8), usdt:formatUnits(funds.usdt,6)
    }, props.refresh, session.current)
  }, [account, funds, props.refresh])
  return <SiteWallet {...props} sessionRef={session} pairingIssue={pairingIssue}/>
}
