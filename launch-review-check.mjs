import assert from 'node:assert/strict'
import {reviewActions,displayAmount} from './src/review-actions.js'
import {networks} from './src/networks.js'
import {solanaWallets,connectSolana} from './src/sol-wallet.js'
import {verifiedSolana,genesis,SolanaUnavailable,rpcRead} from './src/sol-rpc.js'
import {verifyPump} from './src/sol-protocol.js'
import {PublicKey} from '@solana/web3.js'

const okx={publicKey:{toBase58:()=>'owner'},connect:async()=>{},signTransaction:async()=>{}}
assert.deepEqual(solanaWallets({okxwallet:{solana:okx},solana:okx}),[[okx,'OKX Wallet']])
assert.equal(await connectSolana(okx),'owner')
await assert.rejects(connectSolana({...okx,connect:async()=>({publicKey:{toBase58:()=>'another'}})}),/reconnect/)
await assert.rejects(verifyPump({getAccountInfo:async()=>({owner:PublicKey.default})}),/owner/)

const urls=['https://one.invalid','https://two.invalid']
const hits=[]
const original=globalThis.fetch
let mode='switch'
try{
 globalThis.fetch=async (url,options)=>{
  const {method,id}=JSON.parse(options.body)
  hits.push([url,method])
  const first=url===urls[0]
  if(method==='getGenesisHash'){
   if(first&&mode==='403')return new Response('',{status:403})
   return Response.json({id,jsonrpc:'2.0',result:mode==='wrong'?'other':genesis})
  }
  if(method==='sendTransaction')throw Error('Submission interrupted')
  if(first&&mode==='switch')return Response.json({id,jsonrpc:'2.0',error:{code:-1,message:'Read unavailable'}})
  return Response.json({id,jsonrpc:'2.0',result:123})
 }
 const verify=async rpc=>rpc.rpcEndpoint
 const {rpc,state}=await verifiedSolana(verify,urls,5)
 assert.equal(state,urls[0])
 assert.equal(await rpc.getBlockHeight(),123)
 assert.deepEqual(hits.filter(([,m])=>m==='getBlockHeight').map(([url])=>url),urls)
 await assert.rejects(rpcRead(rpc,{body:JSON.stringify({method:'sendTransaction'})}),/interrupted/)
 assert.deepEqual(hits.filter(([,m])=>m==='sendTransaction'),[[urls[1],'sendTransaction']])
 mode='403'
 assert.equal((await verifiedSolana(verify,urls,0)).state,urls[1])
 mode='wrong'
 await assert.rejects(verifiedSolana(verify,urls,0),SolanaUnavailable)
 mode='ok'
 await assert.rejects(verifiedSolana(async()=>{throw Error('Bad account')},urls,0),SolanaUnavailable)
 await assert.rejects(verifiedSolana(async()=>{throw Object.assign(Error('paused'),{code:'PUMP_PAUSED'})},urls,0),/paused/)
}finally{globalThis.fetch=original}
console.log('PASS Solana wallet, program ownership, mainnet checks, read failover and single submission')

const required=547691496580580n
assert.equal(displayAmount(required,18,'BNB'),'0.0005477 BNB')
assert.equal(displayAmount(required-1n,18,'BNB',false),'0.00054769 BNB')
assert.equal(displayAmount(1n,18,'BNB'), '0.00000001 BNB')
const doc=globalThis.document=new EventTarget()
doc.createElement=()=>({children:[],append(child){this.children.push(child)},setAttribute(){}})
const tick=()=>new Promise(r=>setImmediate(r))
for(const {chain,unit,name} of networks.filter(n=>n.chain)){
 let balance=0n,confirms=0,reads=0,refreshes=0
 const controller=new AbortController()
 const params={network:name,unit,decimals:chain.nativeCurrency.decimals,signal:controller.signal,
  current:()=>true,readBalance:async()=>{reads++;return balance},
  onConfirm:()=>confirms++,refresh:auto=>{assert(auto);refreshes++},back:()=>{}}
 const [status,button]=reviewActions({...params,balance,required}).children
 assert.equal(button.textContent,'Confirm in wallet')
 assert.equal(button.disabled,true)
 assert(status.textContent.includes(name)&&status.textContent.includes(unit))
 button.onclick()
 assert.equal(confirms,0)
 doc.hidden=true
 doc.dispatchEvent(new Event('visibilitychange'));await tick()
 assert.equal(reads,0)
 doc.hidden=false;balance=required
 doc.dispatchEvent(new Event('visibilitychange'));await tick()
 assert.equal(refreshes,1)
 assert.equal(confirms,0)
 controller.abort()
 doc.dispatchEvent(new Event('visibilitychange'));await tick()
 assert.equal(reads,1)
 const next=new AbortController()
 const ready=reviewActions({...params,balance,required,signal:next.signal}).children[1]
 assert.equal(ready.disabled,false)
 ready.onclick()
 assert.equal(confirms,1)
 next.abort()
 ready.onclick()
 assert.equal(confirms,1)
 console.log('PASS',name,'low funds, balance refresh, explicit confirmation and cancellation')
}
