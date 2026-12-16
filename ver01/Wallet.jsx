import React, {useLayoutEffect} from 'react'
import {WalletButton as SiteWallet} from '../test/WalletButton'
import {formatUnits} from '../test/balance'
import {mount} from './account.js'
import css from './panel.css?inline'
import './arena.css'

const panel = mount({
  css, logo: __INLINE_ICONS__.CryptoArenaLogo,
  openWallet: () => document.querySelector('#root .header .connect').click(),
  qr: async link => (await import('qrcode')).default.toDataURL(link,{width:420,margin:3})
})

export function WalletButton(props) {
  const {account,funds} = props
  useLayoutEffect(() => {
    panel.update(account?.address, funds === 'error' ? 'error' : funds && {
      bnb:formatUnits(funds.bnb,8), usdt:formatUnits(funds.usdt,6)
    }, props.refresh)
  }, [account, funds, props.refresh])
  // The shared toolbar delegates connection and session management to this dialog.
  return <SiteWallet {...props}/>
}
