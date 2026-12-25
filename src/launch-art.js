import {decodeFunctionResult,encodeFunctionData,parseAbi} from 'viem'
import {networksRPC} from './board-message.js'

const publicHost='https://liftoff-base-horlax.icylapis16.chatgpt.site'
const marketHosts=new Set(['coin-images.coingecko.com','assets.coingecko.com','assets.geckoterminal.com','coin-images.geckoterminal.com'])
const metadata=parseAbi(['function extraMetadata(string key) view returns (string)'])
const imageCall={abi:metadata,functionName:'extraMetadata',args:['image']}
const data=encodeFunctionData(imageCall)
const cache=new Map()

// Never load arbitrary tracking URLs supplied by token contracts.
export function safeArt(value,origin=globalThis.location?.origin){
 if(typeof value!=='string'||!value||value.length>2048)return ''
 try{
 const u=new URL(value.replace(/^ipfs:\/\//,'https://ipfs.io/ipfs/'))
 if(u.username||u.password||u.protocol!=='https:')return ''
 if((u.origin===origin||u.origin===publicHost)&&/^\/media\/[a-f0-9]{64}\.jpg$/.test(u.pathname)&&!u.search&&!u.hash)return u.href
 if(!u.port&&marketHosts.has(u.hostname)&&!u.pathname.includes('missing'))return u.href
 if(u.origin==='https://ipfs.io'&&/^\/ipfs\/(?:Qm[1-9A-HJ-NP-Za-km-z]{44}|b[a-z2-7]{30,})(?:\/[\w.-]+)*$/.test(u.pathname)&&!u.search&&!u.hash)return u.href
 }catch{}
 return ''
}
async function readArt(network,token){
 for(const url of networksRPC[network]){
 try{
 const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(5000),
 body:JSON.stringify({jsonrpc:'2.0',id:1,method:'eth_call',params:[{to:token,data},'latest']})})
 if(!r.ok)continue
 const {result,error}=await r.json()
 if(error?.code===3||result==='0x')return ''
 if(typeof result!=='string'||result.length>4354)continue
 return safeArt(decodeFunctionResult({...imageCall,data:result}))
 }catch{}
 }
 return ''
}
export function launchArt(network,token){
 if(network==='solana'||!Object.hasOwn(networksRPC,network)||!/^0x[\da-f]{40}$/i.test(token))return Promise.resolve('')
 const key=network+':'+token.toLowerCase()
 const old=cache.get(key)
 if(old&&Date.now()<old.until)return old.promise
 const item={until:Date.now()+30000}
 item.promise=readArt(network,token).then(url=>{
 if(url)item.until=Date.now()+300000
 return url
 })
 cache.set(key,item)
 if(cache.size>160)cache.delete(cache.keys().next().value)
 return item.promise
}
