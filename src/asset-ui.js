// Only trusted pool assets and network units use this catalog. Never infer a
// user-created token's identity from its ticker.
export const assets={
 ETH:['Ether','ETH.png'],USDC:['USD Coin','USDC.png'],USDG:['Global Dollar','USDG.png'],
 BNB:['BNB','BNB.png'],MON:['Monad','MON.png'],OKB:['OKB','OKB.png'],HYPE:['Hyperliquid','HYPE.jpg'],
 CLANKER:['Clanker','CLANKER.png'],VVV:['Venice Token','VVV.png'],AERO:['Aerodrome Finance','AERO.png'],
 cbBTC:['Coinbase Wrapped BTC','cbBTC.webp'],BNKR:['BankrCoin','BNKR.png'],SOL:['Solana','SOL.png']
}

export function assetLogo(symbol){
 const img=document.createElement('img')
 img.className='tokenMark'
 img.alt='' // The adjacent text always names the asset.
 img.width=img.height=22
 img.dataset.asset=symbol
 img.onerror=()=>{img.hidden=true}
 img.src='/tokens/'+assets[symbol][1]
 return img
}

export function previewPair(host,symbol){
 if(host.dataset.asset===symbol)return
 host.dataset.asset=symbol
 if(symbol)host.replaceChildren(assetLogo(symbol),symbol)
 else host.textContent='Select asset'
}
