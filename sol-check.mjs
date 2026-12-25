import {connectRPC,build,feed,getLaunch,infoFor,prepareSol} from './src/sol-protocol.js'
import assert from 'node:assert/strict'
import {PublicKey,Keypair} from '@solana/web3.js'
const d={name:'Read only check',symbol:'CHECK',uri:'https://example.org/metadata.json'}
const owner=Keypair.generate().publicKey.toBase58()
await assert.rejects(build({...d,uri:'javascript:bad'},owner,owner,12345n))
const {tx}=await build(d,owner,owner,12345n)
assert.equal(tx.signatures.length,2)
assert(!tx.signatures[0].some(Boolean))
assert(tx.signatures[1].some(Boolean))
console.log('unsigned payer OK',tx.serialize().length)
const {rpc,state}=await connectRPC()
console.log(rpc.rpcEndpoint,state.tokenTotalSupply.toString())
const entries=await feed(rpc)
console.log('feed',entries.length)
for(const entry of entries){
 try{
 const mint=await getLaunch(rpc,entry.signature)
 const data=await infoFor(rpc,mint)
 console.log('verified launch',data.mint,data.supply)
 if(await rpc.getBalance(new PublicKey(data.creator))<50000000)continue
 const simulation=await prepareSol(d,data.creator,rpc)
 console.log('simulation only',simulation.cost,simulation.fee)
 process.exit(0)
 }catch(e){console.log(e.message.slice(0,240))}
}
process.exitCode=1
