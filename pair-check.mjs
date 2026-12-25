import assert from 'node:assert/strict'
import {stocks,basePairs} from './src/pairs.js'
import {isAddressEqual,isAddress} from 'viem'
const rh=process.argv.includes('--rh')
if(rh)globalThis.location={search:'?chain=robinhood'}
const {quotes,rewardTokens,config,decimals,prepare}=await import('./src/protocol.js')
const account='0x0000000000000000000000000000000000000001'
const entries=rh?stocks:basePairs
assert.equal(new Set(entries.map(t=>t[0])).size,entries.length)
for(const [pair,addr,size] of entries){
 assert(isAddress(addr))
 assert.equal(decimals(pair),size)
 const d={name:'Test Launch',symbol:'CHECK',tax:3,protection:'on',pair}
 if(rh){
 assert.equal(Object.hasOwn(quotes,pair),false)
 assert(isAddressEqual(rewardTokens[pair],addr))
 assert.throws(()=>config(d,account),/Check the token details/)
 continue
 }
 assert(isAddressEqual(config(d,account).pool.pairedToken,addr))
 assert.throws(()=>config({...d,buy:'0.1'},account))
 if(process.argv.includes('--live')){
 try{
 const tx=await prepare(d,account)
 assert(isAddressEqual(tx.request.args[0].quoteToken,addr))
 console.log('Simulated',pair,tx.expectedAddress)
 }catch(e){console.log(pair,e.shortMessage||e.message.slice(0,120),e.details?.slice(0,125));process.exitCode=1}
 }
}
if(rh){
 assert.deepEqual(Object.keys(quotes),['ETH','USDG'])
 for(const pair of Object.keys(quotes))assert(isAddressEqual(config({name:'Example',symbol:'TEST',pair,tax:1},account).pool.pairedToken,quotes[pair]))
}
console.log('Checked',entries.length,rh?'legacy reward addresses, all excluded from new launches':'Base addresses and decimal settings')
