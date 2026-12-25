import assert from 'node:assert/strict'
import {createWalletClient,custom} from 'viem'
import {base} from 'viem/chains'
import {requireAtomic,walletOptions} from './src/wallet-check.js'
const owner='0x0000000000000000000000000000000000000001'
const yes={atomic:{status:'supported'}},no={atomic:{status:'unsupported'}}
const okx={request(){}},generic={request(){}}
const choices=walletOptions(new Map([[generic,'Other'],[okx,'Announced OKX']]),{okxwallet:okx,ethereum:generic})
assert.deepEqual(choices,[[okx,'OKX Wallet'],[generic,'Other']])
assert.deepEqual(walletOptions(new Map(),{ethereum:generic}),[[generic,'Browser wallet']])
assert.deepEqual(walletOptions(new Map(),{ethereum:generic,okxwallet:okx}),[[okx,'OKX Wallet']])
async function check(answers,expected){
 const calls=[]
 const w=createWalletClient({account:owner,chain:base,transport:custom({request:async req=>{
  const answer=answers[calls.push(req)-1]
  if(typeof answer==='number')throw Object.assign(Error('private detail'),{code:answer})
  return answer
 }},{retryCount:0})})
 if(['supported','ready'].includes(expected))assert.equal(await requireAtomic(w,owner,8453),expected)
 else await assert.rejects(requireAtomic(w,owner,8453),e=>e.codeLabel===expected&&!e.message.includes('private detail'))
 assert.equal(calls.length,answers.length)
 calls.forEach(({method,params},i)=>{
  assert.equal(method,'wallet_getCapabilities')
  assert.deepEqual(params,i?[owner]:[owner,['0x2105']])
 })
}
await check([{'0x2105':yes}],'supported')
await check([{'0x0':yes}],'supported')
await check([{'0x0':yes,'0x2105':no}],'UNSUPPORTED')
await check([{'0x2105':{atomic:{status:'ready'}}}],'ready')
await check([{}, {'0x2105':yes}],'supported')
await check([-32602,{'0x2105':yes}],'supported')
await check([{'0x1':yes},{'0x1':yes}],'CHAIN')
await check([{'0x2105':{}},{'0x2105':{}}],'INCOMPLETE')
await check([{'0x2105':{atomic:true}}],'INCOMPLETE')
await check([4001],'ACCESS')
await check([-32601],'METHOD')
await check([4901],'DISCONNECTED')
console.log('PASS: wallet selection and 12 read-only capability scenarios')
