export function statement(origin,{room,wallet,action,target,body,id,time}){
 return ['BaseGoBrrr community','Site: '+origin,'Action: '+action,'Token: '+room,'Wallet: '+wallet,'Target: '+(target||'this token'),'Issued: '+new Date(time).toISOString(),'Unique ID: '+id,'Message: '+JSON.stringify(body),'This message does not authorize a transfer.'].join('\n')
}
export const networksRPC={
 base:['https://mainnet.base.org','https://base-rpc.publicnode.com'],
 bsc:['https://bsc-rpc.publicnode.com','https://bsc-dataseed.bnbchain.org'],
 solana:['https://solana-rpc.publicnode.com','https://api.mainnet-beta.solana.com'],
 monad:['https://rpc.monad.xyz'],robinhood:['https://rpc.mainnet.chain.robinhood.com'],'x-layer':['https://xlayerrpc.okx.com'],arc:['https://rpc.mainnet.arc.io'],elysium:['https://rpc.elysium.kinetiq.xyz']
}
export const roomKey=c=>c.network+':'+(c.network==='solana'?c.addr:c.addr.toLowerCase())
