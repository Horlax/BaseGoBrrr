import assert from 'node:assert/strict'
import {createWalletClient,custom,encodeFunctionData,zeroAddress} from 'viem'
import {base,bsc} from 'viem/chains'
import {config,prepare,factory,policy} from './src/protocol.js'
import {checkLaunchWallet,directRequest,directLaunch} from './src/evm-fees.js'
import {basePercent,platformShare,tradeSplit,validateAllocation} from './src/revenue.js'
import {quoteFee,EVM_TREASURY} from './src/fees.js'
const owner='0x0000000000000000000000000000000000000001'
const draft={name:'Simulation only',symbol:'CHECK',pair:'ETH',tax:1,protection:'on'}
const cfg=config(draft,owner)
assert.equal(basePercent,10)
assert.equal(cfg.integrator.share,basePercent)
assert.equal(config({...draft,support:'no'},owner).integrator.share,10)
assert.equal(cfg.integrator.address,EVM_TREASURY)
for(const id of [56,143,4663,196,5042,99901]){
 assert.equal(platformShare(id),0)
 assert.equal(directLaunch(id),false)
}
const zero=await quoteFee('base',18)
assert.equal(zero.amount,0n)
const requests=[]
const mock=createWalletClient({account:owner,chain:base,transport:custom({request:async({method,params})=>{
 requests.push(method)
 if(method==='eth_chainId')return '0x2105'
 if(method==='eth_sendTransaction'){
  assert.equal(params[0].to.toLowerCase(),factory.toLowerCase())
  assert.equal(BigInt(params[0].value||'0x0'),0n)
  return '0x'+'1'.repeat(64)
 }
 throw Error('Unexpected wallet method '+method)
}},{retryCount:0})})
assert.equal(await checkLaunchWallet(mock,owner,8453),'direct')
assert.equal(requests.length,0)
const taxConfiguration={buyTaxRate:1e6,sellTaxRate:1e6,creatorAllocationShare:(100-basePercent)*1e6,integratorAllocationShare:basePercent*1e6,dividendAllocationShare:0,burnAllocationShare:0}
const l={taxConfiguration,integratorFeeRecipient:EVM_TREASURY}
validateAllocation(l,8453,draft)
assert.throws(()=>validateAllocation({...l,integratorFeeRecipient:zeroAddress},8453,draft))
assert.throws(()=>validateAllocation(l,56,draft))
for(const field of Object.keys(taxConfiguration))assert.throws(()=>validateAllocation({...l,taxConfiguration:{...taxConfiguration,[field]:1}},8453,draft))
const rules={protocolFeeConfiguration:{protocolTaxShare:1e7,minimumProtocolFeeRate:5e5,maximumProtocolFeeRate:1e6}}
assert.deepEqual(tradeSplit(1,rules,10),{protocol:0.5,creator:0.45,platform:0.05})
for(const tax of [1,2,3,4,5]){
 const r=tradeSplit(tax,rules,basePercent)
 assert.equal(r.protocol,.5)
 assert.equal(r.platform,(tax-.5)*basePercent/100)
 assert(Math.abs(r.protocol+r.platform+r.creator-tax)<1e-10)
 assert.equal(tradeSplit(tax,rules,0).creator,tax-.5)
}
console.log('PASS · treasury, Base zero fee, wallet dispatch, non-Base pricing isolation and tax splits')
if(process.argv.includes('--simulate')){
 const p=await policy()
 console.log('Base factory fee',p.fee,'Current 1% distribution',tradeSplit(1,p.rules,basePercent))
 for(const d of [draft,{...draft,pair:'USDC',tax:3,partner:'0x0000000000000000000000000000000000000002',share:25},{...draft,tax:5,protection:'off'}]){
  const tx=await prepare(d,owner)
  const request=directRequest(tx.request,owner,base,factory,zero)
  assert.equal(request.value,p.fee)
  assert.equal(request.data,encodeFunctionData(tx.request))
  assert.throws(()=>directRequest(tx.request,owner,bsc,factory,zero))
  assert.throws(()=>directRequest(tx.request,owner,base,factory,{amount:1n}))
  if(request.value===0n)await mock.sendTransaction(request)
  console.log('Mainnet simulation only',d.pair,tx.request.functionName,tx.request.args[0].taxConfiguration.integratorAllocationShare,tx.request.args[0].integratorFeeRecipient)
 }
 assert(!requests.includes('wallet_getCapabilities')&&!requests.includes('wallet_sendCalls'))
 if(p.fee===0n)assert.equal(requests.filter(m=>m==='eth_sendTransaction').length,3)
 console.log('Mock wallet methods',requests)
}
