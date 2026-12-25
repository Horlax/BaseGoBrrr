export function solanaWallets(win){
 const choices=[[win.okxwallet?.solana,'OKX Wallet'],[win.phantom?.solana,'Phantom'],[win.solflare,'Solflare'],[win.solana,win.solana?.isPhantom?'Phantom':'Solana wallet']]
 return choices.filter(([p],i)=>typeof p?.connect==='function'&&typeof p.signTransaction==='function'&&choices.findIndex(([other])=>other===p)===i)
}
export async function connectSolana(wallet){
 const result=await wallet.connect()
 const owner=(result?.publicKey||wallet.publicKey)?.toBase58()
 if(!owner||wallet.publicKey?.toBase58()!==owner)throw Error('Unlock your Solana wallet and reconnect the same account.')
 return owner
}
