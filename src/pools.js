// Retry read-only pool data once. Never retry a wallet operation here.
export async function poolData(url,signal,fresh=false){
 for(let attempt=0;attempt<2;attempt++){
 try{
 const deadline=AbortSignal.timeout(10500)
 const r=await fetch(url,{cache:fresh?'no-store':'default',credentials:'omit',referrerPolicy:'no-referrer',signal:signal?AbortSignal.any([deadline,signal]):deadline})
 if(r.ok)return await r.json()
 if(r.status===429||r.status>=400&&r.status<500)break
 }catch{if(signal?.aborted)break}
 if(!attempt)await new Promise(resolve=>setTimeout(resolve,900))
 }
 throw Error('Market data temporarily unavailable.')
}
export function fromTrades(rows,step,addr,sol){
 const duration=parseInt(step)*({m:60,h:3600,d:86400}[step.at(-1)])
 const same=a=>a&&(sol?a===addr:a.toLowerCase()===addr.toLowerCase())
 const map=new Map()
 for(const {attributes:t} of [...rows].reverse()){
 const price=Number(same(t.from_token_address)?t.price_from_in_usd:same(t.to_token_address)?t.price_to_in_usd:null)
 const time=Math.floor(Date.parse(t.block_timestamp)/1000/duration)*duration
 if(!Number.isFinite(time)||!Number.isFinite(price)||price<=0)continue
 const bar=map.get(time)||[time,price,price,price,price,0]
 bar[2]=Math.max(price,bar[2]);bar[3]=Math.min(price,bar[3]);bar[4]=price;bar[5]+=Number(t.volume_in_usd)||0
 map.set(time,bar)
 }
 return [...map.values()].sort((a,b)=>a[0]-b[0]).slice(-80)
}

// Overlay trades on the latest bucket only. Both feeds can contain the same
// fills, so never add the two volume figures. The next snapshot reconciles them.
export function mergeBars(history,rows,step,addr,sol){
 const recent=fromTrades(rows,step,addr,sol)
 if(!history.length)return recent
 const bars=history.slice(),last=bars.at(-1)
 for(const bar of recent){
 if(bar[0]>last[0])bars.push(bar)
 else if(bar[0]===last[0]&&bar[5]>=last[5]){
 bars[bars.length-1]=[last[0],last[1],Math.max(bar[2],last[2]),Math.min(bar[3],last[3]),bar[4],bar[5]]
 }
 }
 return bars.slice(-80)
}
