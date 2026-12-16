// Do not echo provider exceptions, pairing URIs or session identifiers into the UI.
export function pairingIssue(error,prepared,online=globalThis.navigator?.onLine!==false){
  const code=Number(error?.code)
  const detail=String(error?.message??error??'')
  const issue=(message,retry=false)=>({message,retry})
  if(/unsupported account|session cancelled or unsupported|unsupported chains?/i.test(detail)||code===5100)
    return issue('BNB Smart Chain was not approved. Enable it in your wallet and try again.')
  if(code===4001||code===5000||/user (rejected|declined|denied)/i.test(detail))
    return issue('The wallet declined this request.')
  if(/expired|proposal expiry/i.test(detail))
    return issue('The connection request expired. Start a new one.')
  if(!online)return issue('You’re offline. Reconnect before trying again.')
  if(/401|403|unauthorized|forbidden|invalid project/i.test(detail))
    return issue('WalletConnect could not authorize this site. Try a direct connection.')
  if(prepared)return issue('WalletConnect could not finish pairing. Start a new request or try a direct connection.')
  const temporary=/network|socket|fetch|timed? ?out|transport|relay (?:is )?(?:disconnected|unavailable)|connection (?:closed|lost)/i.test(detail)
  return issue('WalletConnect could not prepare a connection link. Check your connection or use a direct wallet.',temporary)
}
