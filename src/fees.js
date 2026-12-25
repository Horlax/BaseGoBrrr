// Public treasury addresses supplied by the owner. Never handle private keys.
export const EVM_TREASURY='0x6c2b7b6d78bd8d0c179614edabBfaa84B4a55Aa7'
export const SOL_TREASURY='6ExRhHxsLJExfJuWV853NxpH4v3EbY5Sxv8NRfKmQXWP'
export const USD_FEE='$0.20'
const ids={solana:'solana',bnb:'binancecoin',monad:'monad',robinhood:'ethereum',xlayer:'okb',elysium:'hyperliquid'}
const paprika={solana:'sol-solana',bnb:'bnb-binance-coin',monad:'mon-monad',robinhood:'eth-ethereum',xlayer:'okb-okb',elysium:'hype-hyperliquid'}
export function feeFromPrice(usd,decimals,updated,now=Date.now()){
 if(!Number.isFinite(usd)||usd<=0||!Number.isFinite(updated)||updated*1000<now-300000||updated*1000>now+60000)throw Error('A fresh USD price is unavailable. Review again shortly.')
 const scale=BigInt(Math.round(usd*1e8))
 if(scale<=0n)throw Error('Invalid market price.')
 const numerator=20000000n*10n**BigInt(decimals)
 return {amount:(numerator+scale-1n)/scale,expires:Math.min(now+90000,updated*1000+300000)}
}
export async function quoteFee(key,decimals,signal){
 if(key==='base')return {amount:0n,source:'No launch fee'}
 if(key==='arc')return {amount:2n*10n**BigInt(decimals-1),expires:Date.now()+90000,source:'USDC face value'}
 const id=ids[key]
 if(!id)throw Error('Unsupported fee network.')
 const opts=()=>({signal:signal?AbortSignal.any([signal,AbortSignal.timeout(10000)]):AbortSignal.timeout(10000),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})
 try{
 const response=await fetch('https://api.coingecko.com/api/v3/simple/price?ids='+id+'&vs_currencies=usd&include_last_updated_at=true',opts())
 if(!response.ok)throw Error('Price service unavailable.')
 const price=(await response.json())[id]
 return {...feeFromPrice(price?.usd,decimals,price?.last_updated_at),source:'CoinGecko'}
 }catch(e){if(signal?.aborted)throw e}
 try{
 const response=await fetch('https://api.coinpaprika.com/v1/tickers/'+paprika[key],opts())
 if(!response.ok)throw Error('Fallback price service unavailable.')
 const price=await response.json()
 if(price.id!==paprika[key])throw Error('Price asset mismatch.')
 return {...feeFromPrice(price.quotes?.USD?.price,decimals,Date.parse(price.last_updated)/1000),source:'CoinPaprika'}
 }catch(e){if(signal?.aborted)throw e;throw Error('Unable to obtain a fresh $0.20 fee quote. No transaction was requested. Try again shortly.')}
}
export function checkQuote(quote){
 if(!quote||typeof quote.amount!=='bigint'||quote.amount<=0n||Date.now()>=quote.expires)throw Error('Platform fee quote expired. Review again.')
}
