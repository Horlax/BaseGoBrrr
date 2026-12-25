import assert from 'node:assert/strict'
import {swapAbi,routers,verifyRoute,amounts} from './src/trade-checks.js'
import {encodeFunctionData,zeroAddress,zeroHash} from 'viem'
import {inspectSol} from './src/sol-trade.js'
import {PublicKey,TransactionMessage,VersionedTransaction,TransactionInstruction,SystemProgram} from '@solana/web3.js'
const owner='0x1111111111111111111111111111111111111111',token='0x2222222222222222222222222222222222222222'
const id=8453,router=routers[id],amount=1000n
for(const buy of [true,false]){
 const input=buy?zeroAddress:token,output=buy?token:zeroAddress
 const params={owner,id,input,output,amount,bps:100}
 const data=(recipient=owner,min=990n)=>encodeFunctionData({abi:swapAbi,functionName:'swapTokensSingleV3'+(buy?'NativeToERC20':'ERC20ToNative'),args:[zeroHash,'','',recipient,min,{callTo:router,approveTo:router,sendingAssetId:input,receivingAssetId:output,fromAmount:amount,callData:'0x',requiresDeposit:true}]})
 const action={fromAddress:owner,toAddress:owner,fromAmount:String(amount),fromChainId:id,toChainId:id,fromToken:{address:input},toToken:{address:output}}
 const transactionRequest={to:router,from:owner,chainId:id,value:buy?amount:0n,data:data()}
 const estimate={toAmount:'1000',toAmountMin:'990',approvalAddress:router}
 const test=(tx={},a={},e={})=>verifyRoute({transactionRequest:{...transactionRequest,...tx},action:{...action,...a},estimate:{...estimate,...e}},params)
 assert.equal(test().min,990n)
 for(const tx of [{to:owner},{from:router},{chainId:56},{value:1n},{data:data(token)},{data:data(owner,1n)},{data:'0xdeadbeef'}])assert.throws(()=>test(tx))
 for(const a of [{fromAmount:1},{fromChainId:1},{toAddress:token},{toToken:{address:input}}])assert.throws(()=>test({},a))
 if(!buy)assert.throws(()=>test({},{},{approvalAddress:owner}))
}
assert.throws(()=>amounts(1000,989,100))
assert.throws(()=>amounts(1,0,100))
const payerKey=PublicKey.default,jup=new PublicKey('JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4')
const ix=new TransactionInstruction({programId:jup,keys:[],data:Buffer.alloc(0)})
const message=instructions=>new VersionedTransaction(new TransactionMessage({payerKey,recentBlockhash:payerKey.toBase58(),instructions}).compileToV0Message())
assert.throws(()=>inspectSol(message([ix]),jup.toBase58(),true,1n))
assert.throws(()=>inspectSol(message([ix,ix]),payerKey.toBase58(),true,1n))
assert.throws(()=>inspectSol(message([ix,SystemProgram.transfer({fromPubkey:payerKey,toPubkey:jup,lamports:1})]),payerKey.toBase58(),true,1n))
console.log('PASS: swap directions, amounts, slippage floors, wrong wallet, network, spender, unexpected calls and transfers')
import {fromTrades} from './src/pools.js'
const trade=(price,time)=>({attributes:{from_token_address:token,price_from_in_usd:price,volume_in_usd:2,block_timestamp:new Date(time*1000).toISOString()}})
assert.deepEqual(fromTrades([trade(3,90),trade(7,40),trade(5,33),trade(10,27),trade(9,18)],'1m',token,false),[[0,9,10,5,7,8],[60,3,3,3,3,2]])
console.log('PASS: chronological OHLC and volume from recent trades')
