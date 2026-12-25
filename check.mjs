import {policy,prepare,recent,identity,sdk,rpc,quotes,launchLog,config,split} from './src/protocol.js'
import assert from 'node:assert/strict'
import {zeroAddress} from 'viem'
const account='0x0000000000000000000000000000000000000001'
const d={name:'Read only check',symbol:'CHECK',pair:'ETH',tax:1,image:'https://example.org/icon.png',description:'Verification only',website:'https://example.org'}
assert.throws(()=>config({...d,partner:zeroAddress,share:10},account))
assert.throws(()=>config({...d,partner:account,share:10},account))
assert.throws(()=>config({...d,tax:11},account))
assert.throws(()=>launchLog({status:'success',logs:[]}))
assert.throws(()=>launchLog({status:'reverted',logs:[]}))
assert.throws(()=>config({...d,pair:'USDC',buy:'0.01'},account))
const p=await policy()
console.log('Factory',p.supply,p.fee,p.version,split(1,p.rules))
for(const details of [d,{...d,pair:'USDC',tax:3,partner:'0x0000000000000000000000000000000000000002',share:25}]){
 const t=await prepare(details,account)
 console.log(details.pair,t.expectedAddress,t.request.args[0].feeSlots,t.request.args[0].creatorFeeRecipient)
}
const {logs}=await recent()
console.log('Factory logs',logs.length)
if(logs.length){
 const {transactionHash,args:{token}}=logs[0]
 const verified=launchLog(await rpc.getTransactionReceipt({hash:transactionHash}),token)
 console.log(verified,await identity(token),await sdk.getPoolConfig({token}))
}
console.log('Reward balance',await sdk.availableRewards({token:quotes.ETH,rewardRecipient:account}))
