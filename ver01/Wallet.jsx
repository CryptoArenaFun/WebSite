import React, {useLayoutEffect, useRef} from 'react'
import {WalletButton as SiteWallet} from '../test/WalletButton'
import {formatUnits} from '../test/balance'
import {shouldDismiss} from '../src/fast/geometry'
import {pairingIssue} from './pairing.js'
import {overlayHistory} from '../src/fast/overlayHistory'
import {practice} from '../src/fast/practice'
import {mount} from './account.js'
import css from './panel.css?inline'
import statusCss from './rounds.css?inline'
import './rounds.css'
import './arena.css'

const panel = mount({
  css:css+statusCss, shouldDismiss, logo: __INLINE_ICONS__.CryptoArenaLogo,
  openWallet: () => document.querySelector('#root .header .connect').click(),
  qr: async link => (await import('qrcode')).default.toDataURL(link,{width:420,margin:3})
})

overlayHistory.current=panel.routes
practice.current=Object.assign(panel.book,{roundPair:panel.roundPair,viewRound:panel.viewRound})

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
