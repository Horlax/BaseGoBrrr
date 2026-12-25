import {verifiedSolana,rpcRead} from './sol-rpc.js'
export {endpoints} from './sol-rpc.js'
import {quoteFee,SOL_TREASURY} from './fees.js'
import {PublicKey,Keypair,TransactionMessage,VersionedTransaction,ComputeBudgetProgram,SystemProgram} from '@solana/web3.js'
import {PUMP_SDK,PUMP_PROGRAM_ID,GLOBAL_PDA,bondingCurvePda,pumpIdl} from '@pump-fun/pump-sdk'
import bs58 from 'bs58'
import {Buffer} from 'buffer'
import {TOKEN_2022_PROGRAM_ID,unpackMint,getExtensionData,ExtensionType} from '@solana/spl-token'
export const program=PUMP_PROGRAM_ID.toBase58()
if(program!=='6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P')throw Error('Unexpected Pump program')
const mintAuthority=PublicKey.findProgramAddressSync([Buffer.from('mint-authority')],PUMP_PROGRAM_ID)[0]
const discriminator=pumpIdl.instructions.find(i=>i.name==='create_v2').discriminator
export async function verifyPump(rpc){
 const info=await rpc.getAccountInfo(GLOBAL_PDA)
 if(!info?.owner.equals(PUMP_PROGRAM_ID))throw Error('Invalid Pump.fun account owner.')
 const state=PUMP_SDK.decodeGlobal(info)
 if(!state.createV2Enabled)throw Object.assign(Error('Pump.fun creation is currently disabled. No transaction was requested.'),{code:'PUMP_PAUSED'})
 return state
}
export const connectRPC=()=>verifiedSolana(verifyPump)
export async function getLaunch(rpc,signature){
 if(!/^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(signature)||bs58.decode(signature).length!==64)throw Error('Invalid transaction signature.')
 const res=await rpcRead(rpc,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:1,jsonrpc:'2.0',method:'getTransaction',params:[signature,{commitment:'confirmed',encoding:'json',maxSupportedTransactionVersion:1}]}),signal:AbortSignal.timeout(14000)})
 const {result}=await res.json()
 if(!result?.meta||result.meta.err||result.transaction.signatures[0]!==signature)throw Error('Solana transaction unavailable or failed.')
 const {accountKeys,instructions}=result.transaction.message,loaded=result.meta.loadedAddresses
 const keys=[...accountKeys,...loaded?.writable||[],...loaded?.readonly||[]]
 const ix=instructions.find(i=>keys[i.programIdIndex]===program&&bs58.decode(i.data).slice(0,8).join()===discriminator.join())
 if(!ix)throw Error('No Pump.fun Create V2 instruction in this transaction.')
 return new PublicKey(keys[ix.accounts[0]])
}
export async function infoFor(rpc,mint){
 const [curve,mintInfo]=await rpc.getMultipleAccountsInfo([bondingCurvePda(mint),mint])
 if(!curve?.owner.equals(PUMP_PROGRAM_ID)||!mintInfo?.owner.equals(TOKEN_2022_PROGRAM_ID))throw Error('No Pump.fun Token-2022 launch found for this mint.')
 const data=PUMP_SDK.decodeBondingCurve(curve)
 const coin=unpackMint(mint,mintInfo,TOKEN_2022_PROGRAM_ID)
 const meta=getExtensionData(ExtensionType.TokenMetadata,coin.tlvData)
 let offset=64
 const read=()=>{const len=meta.readUInt32LE(offset);offset+=4;const v=meta.subarray(offset,offset+len).toString();offset+=len;return v}
 return {mint:mint.toBase58(),name:read(),symbol:read(),uri:read(),creator:data.creator.toBase58(),complete:data.complete,supply:Number(coin.supply)/10**coin.decimals}
}
export async function feed(rpc,before){
 const txs=await rpc.getSignaturesForAddress(mintAuthority,{limit:8,before})
 return txs.filter(t=>!t.err)
}
export async function build(d,owner,blockhash,feeAmount){
 if(!d.name.trim()||Buffer.byteLength(d.name.trim())>32||!/^[A-Z0-9]{1,10}$/.test(d.symbol))throw Error('Use a name of up to 32 bytes and a ticker of 1–10 letters or digits.')
 if(!/^(https|ipfs):\/\//.test(d.uri)||Buffer.byteLength(d.uri)>200)throw Error('Use a public metadata URI up to 200 bytes.')
 const user=new PublicKey(owner),mint=Keypair.generate()
 const ix=await PUMP_SDK.createV2Instruction({name:d.name.trim(),symbol:d.symbol,uri:d.uri,mint:mint.publicKey,user,creator:user,mayhemMode:false,cashback:false})
 if(!ix.programId.equals(PUMP_PROGRAM_ID)||!ix.keys[0].pubkey.equals(mint.publicKey)||!ix.keys[5].pubkey.equals(user))throw Error('Pump accounts changed.')
 if(typeof feeAmount!=='bigint'||feeAmount<=0n||feeAmount>50000000n)throw Error('Invalid Solana launch fee quote.')
 const feeIx=SystemProgram.transfer({fromPubkey:user,toPubkey:new PublicKey(SOL_TREASURY),lamports:feeAmount})
 const message=new TransactionMessage({payerKey:user,recentBlockhash:blockhash,instructions:[ComputeBudgetProgram.setComputeUnitLimit({units:400000}),ix,feeIx]}).compileToV0Message()
 const tx=new VersionedTransaction(message)
 tx.sign([mint])
 if(tx.serialize().length>1232)throw Error('Shorten the token name or metadata URI.')
 return {tx,mint:mint.publicKey.toBase58(),message:Buffer.from(message.serialize())}
}
export async function simulate(rpc,tx,owner){
 const r=await rpc.simulateTransaction(tx,{sigVerify:false,commitment:'confirmed',accounts:{encoding:'base64',addresses:[owner]}})
 if(r.value.err)throw Error('Solana simulation failed. Check the SOL balance and metadata. '+JSON.stringify(r.value.err))
 const post=r.value.accounts?.[0]?.lamports
 if(!Number.isSafeInteger(post))throw Error('Unable to estimate the SOL balance change.')
 return post
}
export async function prepareSol(d,owner,rpc,signal){
 const quote=await quoteFee('solana',9,signal)
 const {blockhash,lastValidBlockHeight}=await rpc.getLatestBlockhash()
 const built=await build(d,owner,blockhash,quote.amount)
 const before=await rpc.getBalance(new PublicKey(owner))
 if(before<=Number(quote.amount))throw Error('This wallet has '+before/1e9+' SOL on Solana. The platform fee alone is about '+Number(quote.amount)/1e9+' SOL. Network fees and account rent also require SOL. Nothing was sent.')
 const [post,fee]=await Promise.all([simulate(rpc,built.tx,owner),rpc.getFeeForMessage(built.tx.message)])
 const cost=before-post
 if(fee.value==null||cost<fee.value+Number(quote.amount)||cost>50000000+Number(quote.amount))throw Error('Unexpected cost or balance change. Review again.')
 return {...built,cost,fee:fee.value,quote,lastValidBlockHeight}
}
export function checkSigned(signed,built){
 if(!built.message.equals(Buffer.from(signed.message.serialize()))||!signed.signatures[0].some(Boolean)||!signed.signatures[1]?.some(Boolean))throw Error('The wallet changed the transaction or a signature is missing.')
 return bs58.encode(signed.signatures[0])
}
