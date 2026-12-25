import {pickWallet} from './chooser.js'
import {parseUnits,formatUnits} from 'viem'
import {net} from './networks.js'
import {assetLogo} from './asset-ui.js'
import {check} from './trade-checks.js'
import {icon} from './icons.js'

const short=s=>s.slice(0,6)+'…'+s.slice(-4)
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n}
const button=(label,fn,cls='')=>{const b=el('button',cls,label);b.type='button';b.onclick=fn;return b}
const row=(name,value)=>{const r=el('div','tradeRow');r.append(el('span','',name),el('b','',value));return r}
const announced=new Map()
window.addEventListener('eip6963:announceProvider',e=>{if(e.detail?.provider?.request)announced.set(e.detail.provider,String(e.detail.info.name).slice(0,45))})
window.dispatchEvent(new Event('eip6963:requestProvider'))
let shared
export function setTradingWallet(api){shared=api}

export function order(box,c,n,tokenImage,signal){
 const sol=!n.chain,modal=document.querySelector('#marketModal')
 let buy=true,bps=100,client,quote,serial=0,delay,countdown,signing=false,wallet,balance=0n,decimals,expires
 const tabs=el('div','sideTabs'),buyBtn=button('Buy',()=>side(true)),sellBtn=button('Sell',()=>side(false))
 const field=el('div','payBox'),input=el('input'),asset=el('span','asset'),pay=el('div','tradeRow'),available=el('span')
 input.inputMode='decimal';input.placeholder='0.00';input.autocomplete='off';input.maxLength=60;input.setAttribute('aria-label','Amount to pay')
 const tools=el('div','presets'),slips=el('div','slipBtns'),slip=el('div','tradeRow slip'),est=el('div','payBox estimate'),receive=el('b'),output=el('span','asset')
 const info=el('div','breakdown'),status=el('div','tradeStatus'),action=button('',proceed,'primary'),address=el('div','tradeRow'),result=el('div','tradeReceipt')
 const label=el('div','tradeRow ticketTitle','Trade');label.append(el('small','',n.name+' mainnet'))
 status.setAttribute('role','status')
 tabs.append(buyBtn,sellBtn)
 pay.append(el('span','','You pay'),available)
 const line=el('div','tradeRow');line.append(input,asset)
 field.append(pay,line,tools)
 const out=el('div','tradeRow');out.append(receive,output)
 est.append(el('span','','Estimated receive'),out)
 for(const value of [50,100,200,300]){
 const b=button(value/100+'%',()=>{bps=value;setSlip();changed()})
 b.dataset.bps=value;slips.append(b)
 }
 slip.append('Slippage',slips)
 function setSlip(){for(const b of slips.children)b.setAttribute('aria-pressed',String(+b.dataset.bps===bps))}
 const note=el('div','tradeNote',(n.key==='base'?'BaseGoBrrr may earn a share of the token tax on eligible Base launches. ':'No BaseGoBrrr trading fee. ')+'Routing fees, token taxes and network costs may apply. Check the contract. You may lose your entire trade.')
 box.append(label,tabs,field,est,slip,info,address,action,status,result,note)
 function live(){return !signal.aborted&&modal.open}
 function side(next){
 buy=next;input.value='';buyBtn.setAttribute('aria-pressed',String(buy));sellBtn.setAttribute('aria-pressed',String(!buy))
 asset.replaceChildren(buy?assetLogo(n.unit):tokenImage(c,true),buy?n.unit:c.symbol)
 output.replaceChildren(buy?tokenImage(c,true):assetLogo(n.unit),buy?c.symbol:n.unit)
 result.replaceChildren();setSlip();refreshBalance();changed()
 }
 function ready(){
 if(signing)return
 action.disabled=false
 action.replaceChildren(...(!wallet?[icon('wallet'),sol?'Connect Solana':'Connect wallet']:[quote?(quote.approval?'Approve exact amount':(buy?'Buy ':'Sell ')+c.symbol)+' · '+Math.max(0,Math.ceil((expires-Date.now())/1000))+'s':'Get quote']))
 }
 function reset(){
 serial++;clearTimeout(delay);clearInterval(countdown)
 quote=null;receive.removeAttribute('title');info.replaceChildren();status.textContent='';receive.textContent='—';ready()
 }
 function changed(){
 if(signing)return
 reset()
 if(input.value.trim())delay=setTimeout(()=>getQuote(serial),600)
 }
 let balanceId=0,unlisten=()=>{}
 function drop(){
 unlisten();wallet=null
 if(signing){serial++;return}
 refreshBalance();changed()
 }
 function listen(){
 unlisten()
 if(!wallet)return
 const {provider}=wallet
 const events=[sol?'accountChanged':'accountsChanged','disconnect']
 for(const e of events)provider.on?.(e,drop)
 unlisten=()=>{for(const e of events)provider.removeListener?.(e,drop)}
 }
 async function refreshBalance(){
 const id=++balanceId
 balance=0n;available.textContent='';tools.replaceChildren()
 if(buy){
 const values=({ETH:['0.001','0.005','0.01'],SOL:['0.05','0.1','0.5'],BNB:['0.005','0.01','0.05'],HYPE:['0.1','0.5','1']})[n.unit]||['1','5','10']
 for(const v of values)tools.append(button(v,()=>{input.value=v;changed()}))
 }else for(const v of [25,50,75,100]){
 const b=button(v+'%',()=>{input.value=formatUnits(balance*BigInt(v)/100n,decimals);changed()})
 b.disabled=true;tools.append(b)
 }
 address.replaceChildren()
 if(!wallet)return
 address.append(short(wallet.owner),button('Disconnect',()=>{if(shared?.current()?.provider===wallet.provider)shared.disconnect();drop()}))
 available.textContent='Checking balance…'
 try{
 const api=await apiReady
 const precision=await api.precision()
 const funds=await api.balance(wallet.owner,buy)
 if(id!==balanceId)return
 balance=funds;decimals=precision
 const exact=formatUnits(funds,buy?api.native:precision)
 available.title=exact;available.textContent='Bal. '+Number(exact).toLocaleString('en-US',{maximumSignificantDigits:6})
 if(!buy&&funds)for(const b of tools.children)b.disabled=false
 }catch{if(id===balanceId)available.textContent='Balance unavailable'}
 }
 function fail(e){
 status.textContent=e?.code===4001||e?.cause?.code===4001?'Cancelled in wallet.':String(e?.shortMessage||e?.message||'Try again in a moment.').slice(0,175)
 }
 async function getQuote(id){
 const value=input.value.trim()
 if(!value)return input.focus()
 const current=()=>id===serial&&live()
 status.textContent='Finding a route…';action.disabled=!!wallet
 try{
 const api=await apiReady
 if(!current())return
 const precision=wallet||!Number.isInteger(c.decimals)?await api.precision():c.decimals
 if(!current())return
 const d=buy?api.native:precision,other=buy?precision:api.native
 check(/^\d*\.?\d+$/.test(value)&&(value.split('.')[1]||'').length<=d,'Enter a positive amount with up to '+d+' decimal places.')
 const amount=parseUnits(value,d)
 check(amount>0n&&amount<(sol?2n**64n:2n**256n),'Enter a valid amount above zero.')
 const q=await api.quote({owner:wallet?.owner,buy,amount,bps,decimals:precision})
 if(!current())return
 const target=buy?c.symbol:n.unit
 receive.title=formatUnits(q.out,other);receive.textContent=Number(receive.title).toLocaleString('en-US',{maximumSignificantDigits:7})
 info.replaceChildren(row('Minimum received',formatUnits(q.min,other)+' '+target),row('Route',q.route))
 if(Number.isFinite(q.difference)){
 const diff=row('Est. USD change',q.difference.toFixed(2)+'%')
 if(q.difference< -5)diff.lastChild.className='risk'
 info.append(diff)
 }
 if(q.fee)info.append(row('Included',q.fee))
 if(q.gas)info.append(row(sol?'Network + rent est.':'Est. gas',q.gas))
 status.textContent=wallet?'Check the amount and minimum before signing.':'Connect for an updated wallet quote.'
 if(q.approval){
 info.append(row('Approve',value+' '+(buy?n.unit:c.symbol)),row('Spender',api.router))
 status.textContent='Approval costs gas. Review a fresh quote before trading.'
 }
 if(q.difference< -5)status.textContent='High cost. Estimated output value is '+Math.abs(q.difference).toFixed(1)+'% below your input before gas. '+status.textContent
 if(wallet)quote=q
 expires=Date.now()+30000
 countdown=setInterval(()=>{if(Date.now()>=expires){reset();status.textContent='Quote expired. ';if(!wallet)status.append(button('Refresh quote',()=>{reset();getQuote(serial)},'retry'))}else ready()},500)
 }catch(e){if(current())fail(e)}
 finally{if(current())ready()}
 }
 function connected(w){
 if(!live()||!w?.owner)return
 wallet=w;listen();refreshBalance();changed()
 }
 function connect(){
 if(shared&&!!net.chain===!!n.chain)return shared.connect(()=>connected(shared.current()))
 const options=sol?[[window.phantom?.solana||window.solana,'Phantom'],[window.solflare,'Solflare']]:announced.size?[...announced]:[[window.ethereum,'Browser wallet']]
 const found=options.filter(([provider])=>sol?provider?.signTransaction:provider?.request)
 if(!found.length){status.textContent='Open BaseGoBrrr in '+(sol?'Phantom or Solflare':'a wallet browser such as MetaMask')+' and select '+n.name+'.';return}
 pickWallet(found,n.name,async provider=>{try{
 const owner=sol?(await provider.connect()).publicKey.toBase58():(await provider.request({method:'eth_requestAccounts'}))[0]
 connected({owner,provider})
 }catch(e){fail(e)}})
 }
 async function proceed(){
 if(signing)return
 if(!wallet)return connect()
 if(!quote){reset();return getQuote(serial)}
 const order=quote,id=serial
 const guard=()=>check(live()&&id===serial&&Date.now()<expires,'Quote expired or changed. Request a new one.')
 let hash
 signing=true;clearInterval(countdown);modal.querySelector('.close').disabled=true
 for(const x of box.querySelectorAll('button,input'))x.disabled=true
 action.textContent='Check your wallet…';status.textContent='Simulating and verifying the order…';result.replaceChildren()
 try{
 guard()
 await client.execute(order,wallet.provider,guard,h=>{
 hash=h;action.textContent='Checking confirmation…'
 const link=el('a','link','View transaction ↗');link.href=(sol?'https://solscan.io':n.chain.blockExplorers.default.url)+'/tx/'+encodeURIComponent(h);link.target='_blank';link.rel='noopener noreferrer';result.replaceChildren(link)
 })
 if(!order.approval)input.value=''
 reset();status.textContent=order.approval?'Approved. Get a fresh sell quote.':'Trade confirmed on '+n.name+'.'
 }catch(e){
 reset();fail(e)
 if(hash)status.textContent+=' Check the receipt before retrying.'
 }finally{
 signing=false;modal.querySelector('.close').disabled=false
 for(const x of box.querySelectorAll('button,input'))x.disabled=false
 ready();refreshBalance()
 }
 }
 modal.oncancel=e=>{if(signing)e.preventDefault()}
 signal.addEventListener('abort',()=>{clearTimeout(delay);clearInterval(countdown);unlisten();modal.oncancel=null},{once:true})
 input.oninput=changed
 const apiReady=(sol?import('./sol-trade.js'):import('./evm-trade.js')).then(m=>client=m.adapter(n,c))
 apiReady.catch(e=>{if(live())fail(e)})
 if(shared&&!!net.chain===!!n.chain)wallet=shared.current()
 listen();side(true)
}
export const currentWallet=()=>shared?.current()
