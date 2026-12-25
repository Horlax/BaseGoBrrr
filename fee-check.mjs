import assert from 'node:assert/strict'
import {getAddress,parseAbi,decodeFunctionData,createWalletClient,custom} from 'viem'
import {base} from 'viem/chains'
import {Keypair,PublicKey,TransactionMessage,SystemInstruction,SystemProgram} from '@solana/web3.js'
import {feeFromPrice,quoteFee,EVM_TREASURY,SOL_TREASURY} from './src/fees.js'
import {requireAtomic,launchCalls,batchResult} from './src/evm-fees.js'
import {build} from './src/sol-protocol.js'
const now=Date.now(),updated=Math.floor(now/1000)
assert.equal(getAddress(EVM_TREASURY).toLowerCase(),EVM_TREASURY.toLowerCase())
assert.equal(new PublicKey(SOL_TREASURY).toBase58(),SOL_TREASURY)
assert.equal(feeFromPrice(2000,18,updated,now).amount,100000000000000n)
assert.equal(feeFromPrice(100,9,updated,now).amount,2000000n)
assert.equal((await quoteFee('arc',18)).amount,200000000000000000n)
assert.throws(()=>feeFromPrice(100,9,updated-301,now))
const owner=EVM_TREASURY,factory='0x572e88D3cD7f23E4241EB6ceDD96667271bF09A0'
const abi=parseAbi(['function launch(uint256)'])
const req={address:factory,abi,functionName:'launch',args:[4n],value:99n}
const quote=feeFromPrice(2000,18,updated,now)
const calls=launchCalls(req,quote,factory)
assert.equal(calls[0].value,99n)
assert.equal(decodeFunctionData({abi,data:calls[0].data}).args[0],4n)
assert.deepEqual(calls[1],{to:EVM_TREASURY,value:quote.amount})
assert.throws(()=>launchCalls(req,{...quote,expires:now-1},factory))
let batch
const wallet=createWalletClient({account:owner,chain:base,transport:custom({request:async({method,params})=>{
 if(method==='wallet_getCapabilities')return {'0x2105':{atomic:{status:'ready'}}}
 if(method==='wallet_sendCalls'){batch=params[0];return {id:'test-batch'}}
 throw Error(method)
}})})
await requireAtomic(wallet,owner,8453)
await assert.rejects(requireAtomic({request:async()=>({'0x2105':{atomic:{status:'unsupported'}}})},owner,8453))
await wallet.sendCalls({account:owner,chain:base,forceAtomic:true,calls})
assert.equal(batch.atomicRequired,true)
assert.equal(batch.calls.length,2)
assert.equal(batch.calls[1].to,EVM_TREASURY)
assert.throws(()=>batchResult({atomic:false,chainId:8453,status:'success'},8453))
assert.deepEqual(batchResult({atomic:true,chainId:8453,status:'failure',statusCode:500},8453),{failed:true})
assert.throws(()=>batchResult({atomic:true,chainId:8453,status:'failure',statusCode:600},8453))
const hash='0x'+'a'.repeat(64)
assert.deepEqual(batchResult({atomic:true,chainId:8453,status:'success',receipts:[{status:'success',transactionHash:hash}]},8453),{hash})
const payer=Keypair.generate().publicKey
const built=await build({name:'Fee test',symbol:'TEST',uri:'https://example.org/meta.json'},payer.toBase58(),payer.toBase58(),2000000n)
const decoded=TransactionMessage.decompile(built.tx.message)
const transfer=decoded.instructions.at(-1)
assert(transfer.programId.equals(SystemProgram.programId))
const fee=SystemInstruction.decodeTransfer(transfer)
assert(fee.fromPubkey.equals(payer));assert.equal(fee.toPubkey.toBase58(),SOL_TREASURY);assert.equal(fee.lamports,2000000n)
assert(!built.tx.signatures[0].some(Boolean));assert(built.tx.signatures[1].some(Boolean))
console.log('PASS: fee math, stale quote guard, treasury addresses, atomic EVM batch + fail-closed capability, unsigned Solana transaction with exact platform transfer')
