// One intent per sheet. Only a new Arena tap can select a different round.
// All wallet outcomes here operate on the browser practice book.
import {roundId,pool} from './market.js'
import {time} from '../ver01/sample.js'

export function entryFlow({book,live=()=>true,sheet,close,toast,retryTime,account,ui}){
  const {row,inside,primary,btn,act,usd,date,period,pickSide}=ui
  let intent,timer,phase
  function reset(){
    clearTimeout(timer)
    intent=undefined
    phase=undefined
  }
  function show(state,title,content){
    clearTimeout(timer)
    phase=state
    const pick=intent
    const reversible=['intro','review','wallet','examples'].includes(state)
    sheet(title,content,false,{
      stage:'entry-'+state,replace:state==='loading'||state==='pending',
      terminal:!reversible&&state!=='loading',
      resume(){
        if(!reversible||intent!==pick)return false
        clearTimeout(timer)
        phase=state
        return true
      }
    })
  }
  const message=text=>'<p role="status">'+text+'</p>'
  const offline=()=>globalThis.navigator?.onLine===false
  function unavailable(){
    show('retry',offline()?'Connection lost':'Market data unavailable',
      message((offline()?'Reconnect to continue.':'Check Binance time and prices again.')+
        ' Nothing was submitted. Your selection is saved for this round.')+
      primary('practiceRetry','Retry')+btn('close','Cancel'))
  }
  function expired(){
    show('expired','Entry closed',message('Round #'+intent.id+' has started. No practice funds were reserved.')+
      primary('close','Review next round'))
  }
  function guard(){
    if(!intent)return false
    if(Number.isFinite(intent.id)&&book.now()>=time(intent.id)){expired();return false}
    if(offline()||!book.ready||book.error||!book.fresh()||!live(intent.id)){unavailable();return false}
    const reason=book.issue(intent)
    if(reason){
      show('blocked','Entry unavailable',message(reason)+btn('close','Back to Arena'))
      return false
    }
    return true
  }
  function start(value,side,round){
    reset()
    const cents=Number(value)*100
    intent={id:round,side,entry:Math.abs(cents-Math.round(cents))<1e-8?Math.round(cents):NaN}
    if(new URLSearchParams(location.search).get('pool')==='awaiting'){
      show('blocked','Pool imbalance',message('Both sides need funds. No entry, debit or network fee.')+btn('close','Done'))
    }else if(book.enabled)return prepare()
    else show('intro','Practice prediction',message('Try the next BTC/USDT round with practice funds. No wallet, signature or transfer required.')+
      primary('practiceStart','Use practice USDT')+btn('close','Cancel'))
  }
  async function prepare(){
    const pick=intent
    if(!pick)return
    if(offline())return unavailable()
    show('loading','Practice prediction',message('Checking Binance time and prices…'))
    if(!Number.isFinite(book.now())||!book.fresh())await retryTime()
    if(intent!==pick||phase!=='loading')return
    if(!Number.isFinite(book.now()))return unavailable()
    if(!Number.isFinite(pick.id))pick.id=roundId(book.now())+1
    if(!book.enabled)await book.activate()
    else if(!book.ready||book.error)await book.refresh()
    if(intent===pick&&phase==='loading')review()
  }
  function review(){
    if(!guard())return
    // enter() notifies the sheet synchronously after reset clears the intent.
    // Keep this review bound to the pick it displayed, including on zone changes.
    const pick=intent
    const t=time(pick.id)
    show('review','Practice prediction',()=>
      row('BTC/USDT','#'+pick.id)+row(date(t),period(t)+' Local')+
      row('Your pick',pickSide(pick))+row('Entry',usd(pick.entry))+
      row('Payout if you win',usd(pool(pick.side,pick.entry).payout))+
      inside('Practice USDT only. No wallet or transfer required. Your prediction stays in this tab.')+
      primary('practiceConfirm','Confirm practice entry')+btn('practiceWallet','Preview wallet approval')+btn('close','Cancel'))
  }
  function wallet(){
    if(!guard())return
    intent.account=account()
    show('wallet','Wallet approval · Practice',row('Network','BNB Smart Chain')+
      row('Round','#'+intent.id)+row('Your pick',pickSide(intent))+row('Entry',usd(intent.entry))+
      inside('Simulation only. Your wallet will not open. No signature, transfer or network fee.')+
      primary('practiceSubmit','Approve sample')+btn('practiceReject','Reject')+
      act('practiceExamples','Try other outcomes'))
  }
  function fail(title,detail){
    show('failed',title,message(detail+' Your practice balance is unchanged.')+
      primary('practiceReview','Review entry')+btn('close','Back to Arena'))
  }
  function commit(canceled=false){
    if(!guard())return
    const pick=intent
    reset()
    const reason=book.enter(pick,canceled)
    if(reason)return sheet('Entry unavailable',message(reason)+btn('close','Done'))
    if(canceled)return sheet('Round canceled',row('Round','#'+pick.id)+row('Entry returned',usd(pick.entry))+
      row('Game fee',usd(0))+inside('The practice pool became one-sided. Your full entry was returned automatically. No claim is needed.')+
      primary('round:'+pick.id,'View refund')+btn('close','Back to Arena'))
    close()
    toast('Practice entry confirmed · #'+pick.id)
    return true
  }
  function submit(outcome){
    if(!guard())return
    show('pending','Confirmation pending',message('Simulating confirmation for round #'+intent.id+'. Closing this window cancels the sample request.')+
      row('Entry',usd(intent.entry))+btn('close','Cancel request'))
    timer=setTimeout(()=>{
      if(phase!=='pending'||!guard())return
      if(outcome==='fail')return fail('Transaction failed','The simulated transaction failed.')
      commit(outcome==='cancel')
    },1600)
  }
  function update(){
    if(!intent||!['loading','review','wallet','examples','pending','retry','failed'].includes(phase))return
    if(Number.isFinite(intent.id)&&book.now()>=time(intent.id))return expired()
    if(['retry','failed'].includes(phase))return
    if(offline())return unavailable()
    if(['wallet','examples','pending'].includes(phase)&&intent.account!==account())
      return fail('Wallet changed','Review the entry again before approving.')
    if(phase!=='loading'&&(!book.fresh()||book.error||!live(intent.id)))unavailable()
  }
  function handle(key){
    if(!intent)return
    switch(key){
      case 'practiceStart':if(phase==='intro')return prepare();break
      case 'practiceRetry':if(phase==='retry')return prepare();break
      case 'practiceReview':if(phase==='failed')return review();break
      case 'practiceConfirm':if(phase==='review')return commit();break
      case 'practiceWallet':if(['review','examples'].includes(phase))return wallet();break
      case 'practiceReject':if(phase==='wallet')return fail('Request declined','No entry was submitted.');break
      case 'practiceSubmit':if(phase==='wallet')return submit('ok');break
      case 'practiceFailure':if(phase==='examples')return submit('fail');break
      case 'practiceCancel':if(phase==='examples')return submit('cancel');break
      case 'practiceExamples':
        if(phase==='wallet')return show('examples','Practice scenarios',
          message('A failed request leaves your balance unchanged. Canceling a round after entry returns the full amount.')+
          btn('practiceFailure','Simulate failed transaction')+btn('practiceCancel','Simulate canceled round')+
          act('practiceWallet','Back to approval'))
    }
  }
  return {start,handle,update,reset,get active(){return !!intent}}
}
