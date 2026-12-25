import {formatUnits} from 'viem'
import {assetLogo,stockLogo} from './asset-ui.js'
import {chainLabel} from './chain-ui.js'
import {net} from './networks.js'
import {icon} from './icons.js'

const el=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text)n.textContent=text;return n}
function action(label,fn){
 const button=el('button','rewardAction',label)
 button.type='button';button.onclick=fn
 return button
}
export function rewardState(value,precision){
 if(typeof value!=='bigint'||value<0n)throw Error('Balance unavailable')
 return {amount:formatUnits(value,precision),ready:value>0n}
}
export function rewardPanel(host,{owner,connect,note,load,claim,precision,stock=()=>null}){
 const head=el('div','rewardHead'),summary=el('div','rewardSummary'),list=el('div','rewardList')
 const entries=new Map()
 head.append(el('h2','','Creator rewards'))
 const refresh=action('Refresh',()=>{for(const entry of entries.values())entry.check()})
 refresh.prepend(icon('refresh-cw'))
 if(owner)head.append(refresh)
 const status=el('span','rewardTotal')
 status.setAttribute('role','status')
 summary.append(chainLabel(net.name,'span'),status)
 host.replaceChildren(head,summary,el('p','rewardNote',owner?note:'Connect your wallet to check the available balance for each asset.'))
 if(!owner)host.append(action('Connect wallet',connect))
 host.append(list)
 function count(){
  const states=Array.from(entries.values(),e=>e.state)
  const busy=states.includes('loading'),unknown=states.filter(s=>s==='error').length,available=states.filter(s=>s==='ready').length
  refresh.disabled=busy
  status.textContent=!owner?'Wallet disconnected':busy?'Checking…':available+' claimable'+(unknown?' · '+unknown+' unchecked':'')
 }
 function add(symbol){
  const found=entries.get(symbol)
  if(found){found.check();found.row.scrollIntoView({block:'nearest'});return}
  const row=el('div','rewardItem'),text=el('div','rewardBalance'),value=el('span','rewardAmount'),right=el('div','rewardRight')
  const token=stock(symbol)
  text.append(el('b','',symbol+(token?' token':'')),value)
  row.append(token?stockLogo(symbol,token):assetLogo(symbol),text,right)
  list.append(row)
  const entry={row,state:'',check}
  entries.set(symbol,entry)
  function paint(state,label,amount='—',button=null){
   entry.state=row.dataset.state=state
   value.textContent=amount
   right.replaceChildren(el('span','rewardState',label))
   if(button){button.setAttribute('aria-label',button.textContent+' '+symbol);right.append(button)}
   count()
  }
  async function check(){
   if(!owner)return paint('locked','Connect to check')
   if(entry.state==='loading')return
   paint('loading','Checking…')
   try{
    const result=rewardState(await load(symbol),precision(symbol))
    if(!row.isConnected)return
    if(!result.ready)return paint('empty','Nothing to claim',result.amount)
    if(!claim){
     const link=el('a','rewardAction','Claim on Pump.fun ↗')
     link.target='_blank';link.rel='noopener noreferrer';link.href='https://pump.fun/'
     return paint('ready','Claimable',result.amount,link)
    }
    const btn=action('Claim',async()=>{
     btn.disabled=true
     try{await claim(symbol,check)}finally{btn.disabled=false}
    })
    paint('ready','Claimable',result.amount,btn)
   }catch{if(row.isConnected)paint('error','Check failed','—',action('Retry',check))}
  }
  check()
 }
 return add
}
