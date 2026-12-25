import {PublicKey,VersionedTransaction,ComputeBudgetProgram,SystemProgram,Connection} from '@solana/web3.js'
import {NATIVE_MINT,TOKEN_PROGRAM_ID,TOKEN_2022_PROGRAM_ID,ASSOCIATED_TOKEN_PROGRAM_ID,getAssociatedTokenAddressSync,unpackMint,unpackAccount} from '@solana/spl-token'
import {Buffer} from 'buffer'
import bs58 from 'bs58'
import {amounts,getJSON,check} from './trade-checks.js'
const sol=NATIVE_MINT.toBase58(),base='https://api.jup.ag/swap/v2/'
const jupiter='JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4'
export function inspectSol(tx,owner,buy,amount){
 const m=tx.message
 check(m.header.numRequiredSignatures===1&&m.staticAccountKeys[0].toBase58()===owner,'Unsupported signer configuration.')
 const wsol=getAssociatedTokenAddressSync(NATIVE_MINT,m.staticAccountKeys[0])
 let swaps=0,transfers=0
 for(const i of m.compiledInstructions){
 const program=m.staticAccountKeys[i.programIdIndex],keys=i.accountKeyIndexes.map(k=>m.staticAccountKeys[k])
 if(program.toBase58()===jupiter){swaps++;continue}
 if(program.equals(ComputeBudgetProgram.programId)){check([2,3].includes(i.data[0]));continue}
 if(program.equals(ASSOCIATED_TOKEN_PROGRAM_ID)){check(keys[2]?.toBase58()===owner&&(!i.data.length||i.data[0]===1));continue}
 if(program.equals(SystemProgram.programId)){
 const bytes=Buffer.from(i.data)
 check(buy&&++transfers===1&&bytes.readUInt32LE()===2&&bytes.readBigUInt64LE(4)===amount&&keys[1]?.equals(wsol))
 continue
 }
 if(program.equals(TOKEN_PROGRAM_ID)&&keys[0]?.equals(wsol)){
 check(i.data[0]===17||(i.data[0]===9&&keys[1]?.toBase58()===owner))
 continue
 }
 throw Error('This Solana route uses an unsupported instruction. Try another quote.')
 }
 check(swaps===1)
}
async function mainnet(){
 for(const url of ['https://solana-rpc.publicnode.com','https://api.mainnet-beta.solana.com']){
 const rpc=new Connection(url,{commitment:'confirmed',disableRetryOnRateLimit:true,fetch:(url,opts)=>fetch(url,{...opts,signal:AbortSignal.timeout(9500)})})
 try{if(await rpc.getGenesisHash()==='5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d')return rpc}catch{}
 }
 throw Error('Could not verify Solana mainnet. Try again shortly.')
}
export function adapter(n,c){
 const token=new PublicKey(c.addr)
 check(!token.equals(NATIVE_MINT),'Select a different token to trade with SOL.')
 let conn,program
 async function precision(){
 conn=await mainnet()
 const info=await conn.getAccountInfo(token)
 check(info&&(info.owner.equals(TOKEN_PROGRAM_ID)||info.owner.equals(TOKEN_2022_PROGRAM_ID)),'Could not verify token mint.')
 program=info.owner
 return unpackMint(token,info,program).decimals
 }
 const ata=owner=>getAssociatedTokenAddressSync(token,new PublicKey(owner),false,program)
 async function balance(owner,buy){
 if(!conn||!program)await precision()
 if(buy)return BigInt(await conn.getBalance(new PublicKey(owner)))
 const addr=ata(owner),info=await conn.getAccountInfo(addr)
 return info?unpackAccount(addr,info,program).amount:0n
 }
 async function quote({owner,buy,amount,bps}){
 const inputMint=buy?sol:c.addr,outputMint=buy?c.addr:sol
 const params=new URLSearchParams({inputMint,outputMint,amount,excludeRouters:'jupiterz,dflow,okx',slippageBps:bps,...(owner?{taker:owner}:{})})
 const q=await getJSON(base+'order?'+params)
 check(!q.error&&!q.errorCode&&!q.errorMessage,q.errorMessage||'No route for this amount.')
 check(q.inputMint===inputMint&&q.outputMint===outputMint&&q.swapMode==='ExactIn'&&BigInt(q.inAmount)===amount&&q.slippageBps<=bps)
 const result=amounts(q.outAmount,q.otherAmountThreshold,bps)
 let tx
 if(owner){
 check(q.taker===owner&&q.transaction&&q.requestId,'No transaction for this amount. Check your balance.')
 tx=VersionedTransaction.deserialize(Buffer.from(q.transaction,'base64'))
 inspectSol(tx,owner,buy,amount)
 }
 const fees=BigInt(q.signatureFeeLamports||0)+BigInt(q.prioritizationFeeLamports||0)+BigInt(q.rentFeeLamports||0)
 return {...result,difference:q.inUsdValue>0&&q.outUsdValue!=null?100*(q.outUsdValue/q.inUsdValue-1):null,owner,buy,amount,tx,fees,requestId:q.requestId,route:'Jupiter · '+q.router,gas:fees?Number(fees)/1e9+' SOL':null,fee:q.feeBps?q.feeBps/100+'% Jupiter fee':''}
 }
 async function execute(q,provider,guard,submitted){
 const {owner,tx,amount,buy,min,fees,requestId}=q
 const user=new PublicKey(owner),addr=ata(owner)
 const [before,sim]=await Promise.all([conn.getMultipleAccountsInfo([user,addr]),conn.simulateTransaction(tx,{sigVerify:false,commitment:'confirmed',accounts:{encoding:'base64',addresses:[owner,addr.toBase58()]}})])
 check(!sim.value.err&&sim.value.accounts?.[0]&&before[0],'Simulation failed. Check balance, route and slippage.')
 const [wallet,post]=sim.value.accounts
 check(wallet.owner===SystemProgram.programId.toBase58()&&!wallet.data[0])
 const prev=before[1]?unpackAccount(addr,before[1],program):null
 const after=post?unpackAccount(addr,{...post,owner:new PublicKey(post.owner),data:Buffer.from(post.data[0],'base64')},program):null
 check(after?.owner.equals(user)&&!after.delegate&&!after.closeAuthority&&!after.isFrozen)
 const tokenDelta=after.amount-(prev?.amount||0n),nativeDelta=BigInt(wallet.lamports)-BigInt(before[0].lamports)
 check(fees<10000000n&&tokenDelta>=(buy?min:-amount)&&nativeDelta>=(buy?-amount:min)-fees,'Simulation differs from the quote. Refresh before signing.')
 const bytes=Buffer.from(tx.message.serialize())
 guard();check(provider.publicKey?.toBase58()===owner,'Wallet changed.')
 const signed=await provider.signTransaction(tx)
 check(bytes.equals(Buffer.from(signed.message.serialize()))&&signed.signatures[0]?.some(Boolean),'The signed order changed.')
 guard()
 const signature=bs58.encode(signed.signatures[0])
 submitted(signature)
 const r=await getJSON(base+'execute',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({signedTransaction:Buffer.from(signed.serialize()).toString('base64'),requestId}),signal:AbortSignal.timeout(60000)})
 check(r.status==='Success'&&r.signature===signature,'Could not confirm execution. Check your wallet before retrying.')
 const status=await conn.getSignatureStatus(signature,{searchTransactionHistory:true})
 check(status.value&&!status.value.err&&['confirmed','finalized'].includes(status.value.confirmationStatus),'Awaiting confirmation. Check your wallet before retrying.')
 }
 return {native:9,precision,balance,quote,execute}
}
