import {formatUnits} from 'viem'

// Only shorten the display. All affordability checks use the original integers.
export function displayAmount(value,decimals,unit,roundUp=true){
 const digits=Math.min(decimals,8)
 const step=10n**BigInt(decimals-digits)
 const rounded=(value+(roundUp?step-1n:0n))/step
 if(value>0n&&!rounded)return '<'+formatUnits(1n,digits)+' '+unit
 return formatUnits(rounded,digits)+' '+unit
}

export function reviewActions({balance,required,network,unit,decimals,signal,current,readBalance,onConfirm,refresh,back}){
 const actions=document.createElement('div')
 actions.className='launchActions'
 const button=(text,handler,cls='')=>{
  const b=document.createElement('button')
  b.type='button';b.className=cls;b.textContent=text
  b.onclick=()=>{if(current()&&!signal.aborted&&!b.disabled)handler()}
  actions.append(b)
  return b
 }
 const short=required-balance
 const status=document.createElement('p')
 status.id='launchBalanceStatus'
 status.setAttribute('role','status')
 actions.append(status)
 const confirm=button('Confirm in wallet',onConfirm,'primary')
 confirm.disabled=short>0n
 confirm.setAttribute('aria-describedby',status.id)
 button('Refresh estimate',()=>refresh(false))
 button('Back to draft',back,'plain')
 if(short<=0n){
  status.textContent=network+' · Estimated total '+displayAmount(required,decimals,unit)
  return actions
 }
 const hint='Add about '+displayAmount(short,decimals,unit)+' on '+network+' to enable confirmation.'
 status.textContent=hint+' Checking balance automatically.'
 let checking=false
 const check=async()=>{
  if(checking||document.hidden||signal.aborted||!current())return
  checking=true
  try{
   const latest=await readBalance()
   if(document.hidden||signal.aborted||!current())return
   // Rebuild the entire unsigned review, including gas, price and address.
   // Only a new confirmation click can request a signature.
   if(latest!==balance)return refresh(true)
   status.textContent=hint+' Checking balance automatically.'
  }catch{
   if(!signal.aborted&&current())status.textContent=hint+' Balance check failed. Tap Refresh estimate.'
  }finally{checking=false}
 }
 const timer=setInterval(check,15000)
 document.addEventListener('visibilitychange',check)
 signal.addEventListener('abort',()=>{
  clearInterval(timer)
  document.removeEventListener('visibilitychange',check)
 },{once:true})
 return actions
}
