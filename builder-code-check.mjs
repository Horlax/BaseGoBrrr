import assert from 'node:assert/strict'
import {Attribution} from 'ox/erc8021'
import {createWalletClient,custom,encodeFunctionData,parseAbi} from 'viem'
import {base,bsc} from 'viem/chains'
import {BUILDER_CODE,DATA_SUFFIX,withBaseAttribution} from './src/builder-code.js'
const owner='0x0000000000000000000000000000000000000001', to='0x0000000000000000000000000000000000000002'
assert.equal(DATA_SUFFIX,Attribution.toDataSuffix({codes:[BUILDER_CODE]}))
const data=encodeFunctionData({abi:parseAbi(['function test(uint256)']),functionName:'test',args:[1n]})
const request={account:owner,chain:base,to,value:0n,data}
const attributed=withBaseAttribution(request,8453)
assert.deepEqual(Attribution.fromData(attributed.data).codes,[BUILDER_CODE])
assert.equal(attributed.data.slice(0,data.length),data)
assert.equal(attributed.to,to)
assert.equal(attributed.value,0n)
assert.equal(request.data,data)
for(const id of [56,143,4663,196,5042,99901,84532]) assert.equal(withBaseAttribution(request,id),request)
assert.throws(()=>withBaseAttribution({...request,data:'0x1'},8453))
let sent=0
const mock=createWalletClient({account:owner,chain:base,transport:custom({request:async({method,params})=>{
 if(method==='eth_chainId')return '0x2105'
 if(method==='eth_sendTransaction'){
  assert.equal(params[0].data,attributed.data)
  assert.equal(params[0].to.toLowerCase(),to)
  assert.equal(BigInt(params[0].value),0n)
  sent++
  return '0x'+'1'.repeat(64)
 }
 throw Error('Unexpected request: '+method)
}},{retryCount:0})})
await mock.sendTransaction(attributed)
assert.equal(sent,1)
console.log('PASS · official ERC-8021 encoding, Base-only attribution, exact calldata at mocked wallet, unchanged recipient/value; no transaction broadcast')
