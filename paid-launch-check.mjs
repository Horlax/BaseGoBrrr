import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {createWalletClient,custom,decodeFunctionData,isAddressEqual} from 'viem'
import {paidRequest,simulatePaid,router,checkRouter} from './src/paid-launch.js'
import {checkLaunchWallet} from './src/evm-fees.js'
import {quoteFee,EVM_TREASURY} from './src/fees.js'
const owner='0x1111111111111111111111111111111111111111'
const chains=['bnb','monad','robinhood','xlayer','arc','elysium']
if(!process.argv[2]){
 const results=await Promise.allSettled(chains.map(async key=>{
  try{const r=await promisify(execFile)(process.execPath,['paid-launch-check.mjs',key],{timeout:160000});console.log(r.stdout.trim())}
  catch(e){console.error(key,e.stderr?.slice(-490)||e.message.slice(0,130));throw e}
 }))
 if(results.some(x=>x.status==='rejected'))process.exitCode=1
}else{
 const key=process.argv[2]
 globalThis.location={search:'?chain='+key}
 const {rpc,prepare,quotes,factory}=await import('./src/protocol.js')
 const chain=rpc.chain,methods=[]
 let send
 const wallet=createWalletClient({account:owner,chain,transport:custom({request:async({method,params})=>{
  methods.push(method)
  if(method==='eth_chainId')return '0x'+chain.id.toString(16)
  if(method==='eth_sendTransaction'){send=params[0];return '0x'+'1'.repeat(64)}
  throw Object.assign(Error('RPC -1'),{code:-1})
 }},{retryCount:0})})
 assert.equal(await checkLaunchWallet(wallet,owner,chain.id),'routed')
 assert.deepEqual(methods,[])
 await assert.rejects(checkLaunchWallet(wallet,owner,chain.id,true),e=>e.codeLabel==='RPC -1')
 assert.deepEqual(methods.splice(0),['wallet_getCapabilities'])
 await assert.rejects(checkRouter({chain,getChainId:async()=>chain.id,getCode:async()=>'0x00'}),/verify/)
 const tx=await prepare({name:'Read only check',symbol:'CHECK',pair:Object.keys(quotes)[0],tax:1,protection:'on'},owner,undefined,true)
 const quote=await quoteFee(key,chain.nativeCurrency.decimals)
 const req=paidRequest(tx,owner,chain,quote)
 assert.throws(()=>paidRequest({...tx,request:{...tx.request,functionName:'createLaunchAndBuy'}},owner,chain,quote))
 assert.throws(()=>paidRequest(tx,router,chain,quote))
 assert.throws(()=>paidRequest(tx,owner,chain,{...quote,expires:0}))
 const {transaction,fee}=await simulatePaid(rpc,tx,owner,quote,true)
 assert(fee>0n)
 // Only the in-memory mock sees this request. All remote calls are reads.
 await wallet.sendTransaction(transaction)
 assert.deepEqual(methods,['eth_chainId','eth_sendTransaction'])
 assert(isAddressEqual(send.to,router))
 assert.equal(BigInt(send.value),quote.amount+tx.p.fee)
 const {args:[calls]}=decodeFunctionData({abi:req.abi,data:send.data})
 assert.equal(calls.length,3)
 assert(calls.every(c=>!c.allowFailure))
 assert(isAddressEqual(calls[0].target,factory))
 assert(isAddressEqual(calls[2].target,EVM_TREASURY))
 assert.equal(calls[2].value,quote.amount)
 assert.equal(calls[2].callData,'0x')
 console.log('PASS',key,'verified code, simulation, rights, quote, gas and mock single send')
}
