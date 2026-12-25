import {numberToHex} from 'viem'

// Always use the provider the user picks. Some in-app browsers expose the
// wallet directly as well as a separate generic injected provider.
export function walletOptions(announced,win){
 const options=new Map(announced)
 const okx=win.okxwallet
 if(typeof okx?.request==='function'){
  options.delete(okx)
  options.set(okx,'OKX Wallet')
  return [[okx,'OKX Wallet'],...[...options].filter(([p])=>p!==okx)]
 }
 if(!options.size&&typeof win.ethereum?.request==='function')options.set(win.ethereum,'Browser wallet')
 return [...options]
}

export class WalletCheckError extends Error {
 constructor(code,message){
  super(message+' No launch or fee was submitted.')
  this.codeLabel=code
 }
}
function parseCaps(caps,id){
 if(!caps||typeof caps!=='object'||Array.isArray(caps))return 'incomplete'
 const entries=Object.entries(caps).filter(([k])=>/^0x[0-9a-f]+$/i.test(k))
 const matching=entries.filter(([k])=>Number(k)===id)
 const global=entries.filter(([k])=>Number(k)===0)
 if(matching.length>1||global.length>1)return 'invalid'
 for(const [,cap] of [...matching,...global]){
  if(!cap||typeof cap!=='object'||Array.isArray(cap))return 'invalid'
  if(Object.hasOwn(cap,'atomic')){
   const status=cap.atomic?.status
   return ['ready','supported','unsupported'].includes(status)?status:'invalid'
  }
 }
 return matching.length?'incomplete':'missing'
}
async function read(wallet,params){
 let timer
 try{
  return await Promise.race([
   wallet.request({method:'wallet_getCapabilities',params}),
   new Promise((_,reject)=>{timer=setTimeout(()=>reject(new WalletCheckError('TIMEOUT','The wallet took too long. Unlock it and try again.')),10000)})
  ])
 }finally{clearTimeout(timer)}
}
function rpcCode(e){
 for(let i=0;i<5&&e;i++,e=e.cause)if(Number.isInteger(e.code))return e.code
}
function explain(e){
 if(e instanceof WalletCheckError)return e
 const code=rpcCode(e)
 if(code===4001||code===4100)return new WalletCheckError('ACCESS','Your wallet declined the check or needs permission. Reconnect the intended account.')
 if(code===4200||code===-32601)return new WalletCheckError('METHOD','This wallet connection does not offer the batch check. Update the wallet and reconnect in its own browser.')
 if(code===4900||code===4901)return new WalletCheckError('DISCONNECTED','The wallet lost its connection. Check the selected network and reconnect.')
 return new WalletCheckError('RPC'+(code?' '+code:''),'The wallet could not answer the batch check. Reconnect and try again.')
}
export async function requireAtomic(wallet,owner,chainId){
 const name=wallet.chain?.name||'this network'
 let status
 try{
  // Keep the full response so an all-chain (0x0) declaration is visible.
  status=parseCaps(await read(wallet,[owner,[numberToHex(chainId)]]),chainId)
 }catch(e){
  if(rpcCode(e)!==-32602)throw explain(e)
  status='parameters'
 }
 // EIP-5792 permits omitting the chain list. Never override an explicit refusal.
 if(['parameters','missing','incomplete'].includes(status)){
  try{status=parseCaps(await read(wallet,[owner]),chainId)}
  catch(e){if(status==='parameters'||rpcCode(e)!==-32602)throw explain(e)}
 }
 if(status==='supported'||status==='ready')return status
 if(status==='unsupported')throw new WalletCheckError('UNSUPPORTED','This account cannot combine a launch and fee on '+name+'. Choose another batch-capable wallet or account.')
 if(status==='missing')throw new WalletCheckError('CHAIN','The wallet did not list batch support for '+name+'. Check your network and reconnect in the wallet browser.')
 throw new WalletCheckError('INCOMPLETE','The wallet did not confirm that both calls will succeed or fail together on '+name+'. Try an updated wallet connection.')
}
