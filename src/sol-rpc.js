import {Connection} from '@solana/web3.js'

export const genesis='5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d'
export const endpoints=['https://solana-rpc.publicnode.com','https://solana.api.pocket.network']
export class SolanaUnavailable extends Error {}
const options={commitment:'confirmed',disableRetryOnRateLimit:true}
const post=(url,opts,ms)=>fetch(url,{...opts,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(ms)})
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const verifiedFetch=new WeakMap()
export function rpcRead(rpc,opts){
 return (verifiedFetch.get(rpc)||post)(rpc.rpcEndpoint,opts,14000)
}
// Verify each candidate independently. A failed read can move to another
// verified node, but a wallet submission is never replayed by this transport.
export async function verifiedSolana(verify,urls=endpoints,delay=850){
 let selected
 const verified=[]
 async function probe(url,index){
  if(index)await pause(index*delay)
  const rpc=new Connection(url,{...options,fetch:(u,opts)=>post(u,opts,8000)})
  if(await rpc.getGenesisHash()!==genesis)throw Error('Unexpected Solana network.')
  const state=verify?await verify(rpc):null
  const node={url,state}
  verified.push(node)
  return node
 }
 const probes=urls.map((url,i)=>probe(url,i))
 try{selected=await Promise.any(probes)}
 catch(e){
  const paused=e.errors?.find(reason=>reason?.code==='PUMP_PAUSED')
  if(paused)throw paused
  throw new SolanaUnavailable(verify?'Solana nodes could not confirm the Pump.fun program. Retry to check a fresh connection.':'Could not reach a verified Solana mainnet node.')
 }
 async function transport(_,opts){
  const method=JSON.parse(opts.body).method
  const current=selected
  if(!/^get[A-Z]/.test(method)&&method!=='simulateTransaction')return post(current.url,opts,20000)
  const attempt=async node=>{
   const res=await post(node.url,opts,method==='simulateTransaction'?15000:10000)
   if(!res.ok)throw Error('Node unavailable.')
   const body=await res.clone().json()
   if(!Object.hasOwn(body,'result')||body.error)throw Error('Read failed.')
   return res
  }
  try{return await attempt(current)}catch{}
  await Promise.allSettled(probes)
  for(const node of verified){
   if(node===current)continue
   try{const res=await attempt(node);selected=node;return res}catch{}
  }
  throw new SolanaUnavailable('Solana could not complete this network check. Refresh the connection and try again.')
 }
 const rpc=new Connection(selected.url,{...options,fetch:transport})
 verifiedFetch.set(rpc,transport)
 return {rpc,state:selected.state}
}
