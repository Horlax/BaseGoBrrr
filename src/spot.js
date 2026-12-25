// Read-only display prices. Never used as order quotes or to build transactions.
import {toFunctionSelector,zeroAddress} from 'viem'

const stateView='0xa3c0c9b65bad0b08107aa264b0f3db444b867a71'
const address=/^0x[0-9a-f]{40}$/i
export function usdSpot(ratio,baseFirst,baseDecimals,quoteDecimals,quoteUSD){
 const result=(baseFirst?ratio:1/ratio)*10**(baseDecimals-quoteDecimals)*Number(quoteUSD)
 if(!Number.isFinite(result)||result<=0)throw Error('No spot price')
 return result
}
async function json(url,signal,init={}){
 const res=await fetch(url,{...init,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(4700)])})
 if(!res.ok)throw Error('Price unavailable')
 return res.json()
}
export function spotReader(c,n,signal){
 if(!n.chain){
 if(!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(c.addr))return null
 let block=0
 return async()=>{
 const row=(await json('https://api.jup.ag/price/v3?ids='+c.addr,signal))[c.addr]
 if(!(row?.usdPrice>0)||!Number.isFinite(row.usdPrice)||!(row.blockId>=block))throw Error('No new price')
 block=row.blockId
 return {value:row.usdPrice,label:'Jupiter'}
 }
 }
 const base=c.addr.toLowerCase(),quote=c.quote?.toLowerCase(),pool=c.pool
 if(!address.test(base)||!address.test(quote)||base===quote||!(c.quoteUSD>0)||!Number.isInteger(c.decimals))return null
 const v4=n.key==='base'&&/^0x[0-9a-f]{64}$/i.test(pool)
 if(!v4&&!address.test(pool))return null
 const urls=[...new Set([...(n.key==='bnb'?['https://bsc-rpc.publicnode.com']:[]),...n.chain.rpcUrls.default.http,...(n.key==='base'?['https://base-rpc.publicnode.com']:[])])]
 let url=0,seq=0,read
 async function call(to,method,param=''){
 const body=JSON.stringify({jsonrpc:'2.0',id:++seq,method:'eth_call',params:[{to,data:toFunctionSelector(method)+param},'latest']})
 const {result}=await json(urls[url],signal,{method:'POST',headers:{'Content-Type':'application/json'},body})
 if(!/^0x([a-f0-9]{64})+$/i.test(result))throw Error('No pool state')
 return result.slice(2).match(/.{64}/g).map(w=>BigInt('0x'+w))
 }
 async function init(){
 const precision=quote===zeroAddress?18:Number((await call(quote,'decimals()'))[0])
 if(precision>36||c.decimals>36)throw Error('Unexpected decimals')
 let first=base<quote
 if(!v4){
 const [[a],[b]]=await Promise.all([call(pool,'token0()'),call(pool,'token1()')])
 if(a!==BigInt(first?base:quote)||b!==BigInt(first?quote:base))throw Error('Wrong pool')
 }
 const convert=ratio=>usdSpot(ratio,first,c.decimals,precision,c.quoteUSD)
 const sqrt=async()=>{
 const [x]=v4?await call(stateView,'getSlot0(bytes32)',pool.slice(2)):await call(pool,'slot0()')
 return convert((Number(x)/2**96)**2)
 }
 const reserves=async()=>{
 const [a,b]=await call(pool,'getReserves()')
 return convert(Number(b)/Number(a))
 }
 if(v4||/v3|slipstream/i.test(c.dex))return sqrt
 if(/v2/i.test(c.dex))return reserves
 return null
 }
 return async()=>{
 try{
 read??=await init()
 if(!read)throw Error('Unsupported market')
 const value=await read()
 // Ignore uninitialized pools and gross mismatches in pair orientation.
 if(c.price>0&&(value/c.price>5||value/c.price<.2))throw Error('Price mismatch')
 return {value,label:'Pool spot'}
 }catch(e){url=(url+1)%urls.length;throw e}
 }
}
