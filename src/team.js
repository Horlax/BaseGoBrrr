import {getAddress,isAddress,zeroAddress} from 'viem'
export const keys=Array.from({length:6},(_,i)=>[i?'partner'+i:'partner',i?'share'+i:'share'])
export function rewards(d,owner){
 const entries=[],seen=new Set([zeroAddress])
 if(owner)seen.add(getAddress(owner))
 let remaining=10000
 for(const [key,pct] of keys){
 const raw=d[key]?.trim()
 if(!raw)continue
 if(!isAddress(raw))throw Error('Check the co-creator wallet address.')
 const wallet=getAddress(raw)
 if(seen.has(wallet))throw Error('Each co-creator needs a distinct, nonzero address different from the creator.')
 seen.add(wallet)
 const bps=Math.round(Number(d[pct])*100)
 if(!/^\d{1,2}(\.\d{1,2})?$/.test(String(d[pct]))||bps<1||bps>=remaining)throw Error('Use positive shares with up to two decimals. Keep at least 0.01% for yourself.')
 remaining-=bps;entries.push({recipient:wallet,admin:wallet,bps})
 }
 return [{recipient:owner,admin:owner,bps:remaining},...entries]
}
export function opening(rules){
 const a=rules?.antiSnipeConfiguration
 if(!a||!a.windowSeconds||!a.startTotalFeeRate)return 'Opening fee settings unavailable'
 return (a.startTotalFeeRate/1e6)+'% total at launch, falling to the regular rate over '+a.windowSeconds+' seconds'
}
export function teamForm(form,saved){
 const host=document.querySelector('#teamRows'),add=document.querySelector('#addWallet')
 for(const [i,[key,pct]] of keys.entries()){
 const row=document.createElement('div');row.className='teamLine'
 row.innerHTML='<label>Wallet '+(i+2)+'<input name="'+key+'" placeholder="0x…" maxlength="42" pattern="0x[a-fA-F0-9]{40}"></label><label>Share %<input name="'+pct+'" type="number" placeholder="%" min="0.01" max="99.99" step="0.01"></label><button type="button" aria-label="Remove wallet '+(i+2)+'">×</button>'
 row.hidden=!saved[key]
 row.querySelector('button').onclick=()=>{for(const input of row.querySelectorAll('input'))input.value='';row.hidden=true;add.disabled=false;form.dispatchEvent(new Event('input'))}
 host.append(row)
 }
 const next=()=>host.querySelector('.teamLine[hidden]')
 add.disabled=!next()
 add.onclick=()=>{const row=next();if(!row)return;row.hidden=false;row.querySelector('input').focus();add.disabled=!next()}
 form.addEventListener('reset',()=>{for(const row of host.children)row.hidden=true;add.disabled=false})
}
export function split(rate,rules){
 const {protocolTaxShare,minimumProtocolFeeRate,maximumProtocolFeeRate}=rules.protocolFeeConfiguration
 const protocol=Math.min(maximumProtocolFeeRate/1e6,Math.max(minimumProtocolFeeRate/1e6,rate*protocolTaxShare/1e8))
 return {creator:+(rate-protocol).toFixed(6),protocol}
}
