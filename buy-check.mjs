import {prepare,rpc,sdk,quotes} from './src/protocol.js'
import {encodeFunctionData,decodeFunctionData,parseEther} from 'viem'
import assert from 'node:assert/strict'
const owner='0x1111111111111111111111111111111111111111'
const simulate=rpc.simulateContract
rpc.simulateContract=opts=>simulate({...opts,stateOverride:[{address:owner,balance:parseEther('1')}]})
try{
const tx=await prepare({name:'Read only',symbol:'CHECK',tax:1,pair:'ETH',buy:'0.0001'},owner)
console.log('Buy minimum',tx.minimum,'output',tx.output)
assert(tx.minimum>0n && tx.output>=tx.minimum)
const request=tx.request
console.log('Encoded function',decodeFunctionData({abi:request.abi,data:encodeFunctionData(request)}).functionName)
for(const token of Object.values(quotes)){
const claim=await sdk.getClaimRewardsTransaction({token,rewardRecipient:owner})
console.log('Claim transaction',claim.functionName,claim.address,claim.args)
}
}catch(e){console.log(e.shortMessage,e.details,e.message.slice(-500));process.exitCode=1}
