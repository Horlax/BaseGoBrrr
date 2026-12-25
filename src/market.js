import {pickChain} from './chooser.js'
import {installRules,heatTag} from './rules.js'
import {syncHidden,removed} from './community.js'
import {overview} from './overview.js'
import {poolData} from './pools.js'
import {order} from './order.js'
import {chart} from './chart.js'
import {networks,net} from './networks.js'
import {chainLogo,chainLabel} from './chain-ui.js'
import {icon} from './icons.js'
const $=s=>document.querySelector(s)
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!=null)node.textContent=text;return node}
const gt='https://api.geckoterminal.com/api/v2/'
const id=n=>({bnb:'bsc',xlayer:'x-layer'}[n.key]||n.key)
const chainFor=k=>networks.find(n=>id(n)===k)
const compact=new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2})
const money=n=>n==null||!Number.isFinite(+n)?'—':'$'+compact.format(+n)
const price=n=>n==null||!Number.isFinite(+n)?'—':'$'+(+n).toLocaleString('en-US',{maximumSignificantDigits:5})
const change=n=>n==null||!Number.isFinite(+n)?'—':(n>0?'+':'')+(+n).toLocaleString('en-US',{maximumFractionDigits:2})+'%'
const pct=n=>el('span',n==null?'neutral':n>=0?'gain':'loss',change(n))
const ctrl=(name,title,action)=>{
 const b=el('button','iconButton');b.title=title;b.setAttribute('aria-label',title);b.append(icon(name))
 b.onclick=e=>{e.stopPropagation();action(b)};return b
}
const ages=t=>{
 const age=Math.max(0,Math.floor((Date.now()-Date.parse(t))/1000))
 if(!Number.isFinite(age))return '—'
 for(const [limit,label] of [[31536000,'y'],[86400,'d'],[3600,'h'],[60,'m'],[1,'s']])if(age>=limit)return Math.floor(age/limit)+label
 return 'now'
}
function normalize(body){
 const tokens=new Map((body.included||[]).map(t=>[t.id,t.attributes]))
 const seen=new Set(),rows=[],order=new Map(body.data.map((p,i)=>[p.attributes?.address,i]))
 for(const p of [...body.data].sort((a,b)=>Number(b.attributes?.volume_usd?.h24||0)-Number(a.attributes?.volume_usd?.h24||0))){
 const network=p.id.split('_')[0],n=chainFor(network),t=tokens.get(p.relationships?.base_token?.data?.id),a=p.attributes
 if(!n||!t||!a||!t.address||!a.address)continue
 const uid=network+'_'+t.address
 if(seen.has(uid))continue
 seen.add(uid)
 rows.push({uid,network,pool:a.address,dex:p.relationships?.dex?.data?.id,quote:p.relationships?.quote_token?.data?.id?.split('_')?.[1],quoteUSD:a.quote_token_price_usd,addr:t.address,name:(t.name||t.symbol||'Unknown').slice(0,70),symbol:(t.symbol||'—').slice(0,20),decimals:t.decimals,image:t.image_url,price:a.base_token_price_usd,change:a.price_change_percentage?.h24,activity:a.transactions?.h24,vol:a.volume_usd?.h24,cap:a.market_cap_usd,fdv:a.fdv_usd,liq:a.reserve_in_usd,created:a.pool_created_at,pair:a.name,asof:Date.now()})
 }
 return rows.sort((a,b)=>order.get(a.pool)-order.get(b.pool))
}
const cache=new Map()
async function fetchRows(path,force=false){
 const last=cache.get(path)
 if(!force&&last&&Date.now()-last.time<60000)return last.rows
 const list=/^networks\/([a-z-]+)\/(trending_pools|new_pools)\?include=base_token$/.exec(path)
 let payload
 if(list){
 try{
 const response=await fetch('/markets/'+list[1]+'/'+list[2],{signal:AbortSignal.timeout(8500)})
 if(response.ok)payload=await response.json()
 }catch{}
 }
 const rows=normalize(payload||await poolData(gt+path))
 cache.set(path,{rows,time:Date.now()})
 if(cache.size>40)cache.delete(cache.keys().next().value)
 return rows
}
function tokenImage(c,small=false){
 const wrap=el('span',small?'coinImg mini':'coinImg')
 const fallback=el('span','monogram',c.symbol.slice(0,2).toUpperCase());fallback.setAttribute('aria-hidden','true');wrap.append(fallback)
 wrap.style.setProperty('--tone',String([...c.uid].reduce((a,v)=>a+v.charCodeAt(0),0)%360))
 try{
 const url=new URL(c.image)
 if(url.protocol==='https:'&&['coin-images.coingecko.com','assets.coingecko.com','assets.geckoterminal.com','coin-images.geckoterminal.com'].includes(url.hostname)&&!url.pathname.includes('missing')){
 const img=el('img','coinPic');img.alt='';img.referrerPolicy='no-referrer';img.onerror=()=>img.remove();img.src=url.href;wrap.append(img)
 }
 }catch{}
 if(!small)wrap.append(chainLogo(chainFor(c.network)))
 return wrap
}
let mode='trending',network='',coins=[],trend=[],requestNo=0,limit=6,searchTimer,saved=[]
try{saved=JSON.parse(localStorage.getItem('brrr-watchlist')||'[]').filter(c=>c&&chainFor(c.network)&&typeof c.addr==='string'&&typeof c.symbol==='string'&&typeof c.uid==='string')}catch{}
function saveList(){try{localStorage.setItem('brrr-watchlist',JSON.stringify(saved))}catch{$('#marketNote').textContent='Storage unavailable. Saved coins will only last for this visit.'}}
function saveButton(c){
 const on=saved.some(t=>t.uid===c.uid)
 const b=ctrl('star',(on?'Unsave ':'Save ')+c.symbol,b=>{
 saved=on?saved.filter(t=>t.uid!==c.uid):[c,...saved]
 saveList();b.replaceWith(saveButton(c))
 if(mode==='saved')load();else draw()
 })
 b.classList.toggle('starred',on);b.setAttribute('aria-pressed',String(on));return b
}
function copyButton(c){
 return ctrl('copy','Copy '+c.symbol+' address',async b=>{
 try{await navigator.clipboard.writeText(c.addr);b.replaceChildren(icon('check'));setTimeout(()=>b.replaceChildren(icon('copy')),1400)}
 catch{window.prompt('Copy contract address',c.addr)}
 })
}
function updateTape(){
 const box=$('#scrollTape')
 box.replaceChildren()
 const visible=trend.filter(c=>!removed(c));for(const c of visible.slice(0,14)){
 const b=el('button','tickerItem');b.title=c.name+' on '+chainFor(c.network).name+' · 24h change';b.append(tokenImage(c,true),el('b','',c.symbol),pct(c.change));b.onclick=()=>openCoin(c);box.append(b)
 }
 $('#tape').hidden=!visible.length
}
function card(c){
 const box=el('article','coinCard')
 const row=el('div','coinHead'),identity=el('div','coinID'),name=el('button','cardLink',c.name)
 name.onclick=()=>openCoin(c);name.title='View '+c.name+' details'
 const line=el('div','subline')
 line.append(el('span','symbol','$'+c.symbol),copyButton(c),el('span','pairAge',ages(c.created)),...heatTag(c,el))
 identity.append(name,line);row.append(tokenImage(c),identity,saveButton(c))
 const stats=el('div','coinStats')
 for(const [label,value] of [[c.cap!=null?'Market cap':'FDV',money(c.cap??c.fdv)],['Vol 24h',money(c.vol)],['24h change',pct(c.change)]]){
 const cell=el('div'),v=el('b');v.append(value);cell.append(el('span','statLabel',label),v);stats.append(cell)
 }
 box.append(row,stats)
 return box
}
function draw(){
 const visible=coins.filter(c=>!removed(c))
 const box=$('#list');box.replaceChildren(...visible.slice(0,limit).map(card))
 if(!visible.length)box.append(el('p','empty',mode==='saved'&&!saved.length?'Star a coin to save it on this device.':'No matching markets. Try another search or chain.'))
 $('#more').hidden=visible.length<=limit
}
let openMarket
function detail(c){
 const modal=$('#marketModal'),body=$('#marketDetails'),n=chainFor(c.network)
 if(!n)return
 openMarket?.abort()
 const controller=openMarket=new AbortController(),signal=controller.signal
 const closeMarket=modal.querySelector('.close')
 closeMarket.setAttribute('aria-label','Back to token overview')
 closeMarket.title='Back to token overview'
 modal.onclose=()=>{controller.abort();modal.prepend(closeMarket);body.replaceChildren();document.documentElement.classList.remove('trading')}
 const title=el('div','coinHead'),info=el('div','coinID'),sub=el('div','subline')
 sub.append(el('span','symbol','$'+c.symbol),el('span','',n.name),copyButton(c))
 info.append(el('h2','',c.name),sub);title.append(tokenImage(c),info,saveButton(c))
 const top=el('div','tradeTop'),left=el('div','tradeMarket'),ticket=el('div','orderBox'),trades=el('div','activityBox'),plot=el('div','tradeChart'),amounts=el('div','tradeStats'),priceLine=el('div','priceLine')
 let latestPrice=null
 function stats(d){
 priceLine.replaceChildren(el('b','',price(latestPrice??d.price)),pct(d.change),el('small','','24h'))
 amounts.replaceChildren()
 for(const [label,value] of [[d.cap==null?'FDV':'Market cap',money(d.cap??d.fdv)],['Volume · 24h',money(d.vol)],['Liquidity',money(d.liq)],['Pool age',ages(d.created)]]){
 const row=el('div');row.append(el('small','',label),el('b','',value));amounts.append(row)
 }
 }
 stats(c)
 const address=el('div','address');address.append(el('code','',c.addr),copyButton(c))
 const meta=el('div','tradeMeta'),pair=el('div','',c.pair||n.name)
 meta.append(pair,el('small','',n.chain?'Token contract':'Token mint'),address)
 const jump=el('button','jumpTrade','Trade')
 const back=el('button','tradeBack','← Overview')
 back.onclick=()=>{if(!closeMarket.disabled)modal.close()}
 jump.onclick=()=>ticket.scrollIntoView({behavior:'smooth',block:'start'})
 top.append(back,title,jump,closeMarket);left.append(priceLine,amounts,plot)
 body.replaceChildren(top,left,ticket,trades,meta)
 modal.setAttribute('aria-label','Trade '+c.symbol+' on '+n.name)
 if(!modal.open)modal.showModal()
 document.documentElement.classList.add('trading');modal.scrollTop=0
 order(ticket,c,n,tokenImage,signal)
 const drawChart=()=>{plot.replaceChildren();trades.replaceChildren();chart(plot,trades,c,n,signal,{el,price,money,ages,gt,onPrice:(value,source)=>{
 latestPrice=value;priceLine.firstChild.textContent=price(value);priceLine.firstChild.title=source
 }})}
 if(c.pool)drawChart()
 else plot.textContent='Finding a market…'
 async function refresh(){
 if(signal.aborted||document.hidden)return
 try{
 const rows=await fetchRows('networks/'+c.network+'/'+(c.pool?'pools/multi/'+encodeURIComponent(c.pool):'tokens/'+encodeURIComponent(c.addr)+'/pools')+'?include=base_token',true)
 const sameAddress=a=>n.chain?a.toLowerCase()===c.addr.toLowerCase():a===c.addr
 const d=rows.find(r=>r.network===c.network&&sameAddress(r.addr)&&(!c.pool||r.pool===c.pool))
 if(!signal.aborted&&d){
 const render=!c.pool
 Object.assign(c,{...d,addr:c.addr,uid:c.uid});stats(c);pair.textContent=d.pair
 if(render){title.firstChild.replaceWith(tokenImage(c));drawChart()}
 }
 }catch{}
 if(!signal.aborted&&!c.pool&&!plot.querySelector('canvas')){plot.textContent='Chart pending. You can still check for a swap route.';trades.textContent='Waiting for the first indexed trades.'}
 }
 if(!c.pool||!c.asof||Date.now()-c.asof>60000)refresh()
 const timer=setInterval(refresh,60000)
 signal.addEventListener('abort',()=>clearInterval(timer))
}
let selectedCoin,viewController,returnPoint
function openCoin(c){
 selectedCoin={...c}
 if(!location.hash.startsWith('#coin/'))returnPoint={hash:location.hash||'#home',y:window.scrollY}
 location.hash='coin/'+c.network+'/'+c.addr
}
export function leaveOverview(page){
 viewController?.abort()
 if($('#marketModal').open)$('#marketModal').close()
 document.title='BaseGoBrrr • '+net.name+' launchpad'
 if((page==='home'||page==='rules')&&returnPoint){
 const pos=returnPoint;returnPoint=null
 if(pos.hash===(location.hash||'#home'))requestAnimationFrame(()=>window.scrollTo(0,pos.y))
 }
}
export function showOverview(launch=null){
 const root=$('#record')
 const [,network,addr]=launch?['token',id(net),launch.addr]:location.hash.split('/')
 const n=chainFor(network)
 if(!n||!(n.chain?/^0x[0-9a-fA-F]{40}$/:/^[1-9A-HJ-NP-Za-km-z]{32,44}$/).test(addr||'')){
 const link=el('a','link','Back to Discover');link.href='#home'
 root.replaceChildren(el('h2','','Invalid token link'),link);return
 }
 const uid=network+'_'+addr
 const candidate=[selectedCoin,...coins,...trend,...saved].find(d=>d?.uid===uid&&d.network===network&&d.addr===addr)
 const c={...candidate,network,addr,uid,name:launch?.name||candidate?.name||addr.slice(0,6)+'…'+addr.slice(-4),symbol:launch?.symbol||candidate?.symbol||'Token',identified:!!(candidate||launch)}
 viewController?.abort()
 viewController=new AbortController()
 const games=returnPoint?.hash==='#rules/games'
 const back=()=>{location.hash=launch?'explore':games?'rules/games':'home'}
 const controller=viewController
 const onHidden=()=>{
 if(controller.signal.aborted)return
 controller.abort()
 if($('#marketModal').open)$('#marketModal').close()
 const link=el('button','','Back');link.onclick=back
 root.replaceChildren(el('h2','','This listing was hidden after review.'),link)
 }
 if(removed(c))return onHidden()
 window.addEventListener('moderated',()=>{if(removed(c))onHidden()},{signal:controller.signal})
 overview(root,c,n,launch,viewController.signal,{tokenImage,saveButton,copyButton,price,money,pct,ages,fetchRows,gt,trade:detail,back,games,onHidden})
}
function setLabel(){
 const label=$('#marketLabel');label.replaceChildren()
 if(network)label.append(chainLabel(chainFor(network).name,'span'))
 else{const stack=el('span','stack');stack.append(...networks.slice(0,3).map(n=>chainLogo(n)));label.append(stack,'All chains')}
}
const pathFor=(net,sort,q)=>{
 const path='networks/'+(net?net+'/':'')
 return q?'search/pools?query='+encodeURIComponent(q)+(net?'&network='+net:'')+'&include=base_token':path+(sort==='new'?'new_pools':'trending_pools')+'?include=base_token'
}
async function load(force=false,quiet=false){
 const request=++requestNo,q=$('#query').value.trim().replace(/^\$/,'')
 const note=$('#marketNote')
 if(!quiet){limit=6;note.textContent='';$('#more').hidden=true;$('#list').replaceChildren(...Array.from({length:3},()=>el('div','ghost')))}
 $('#reload').classList.add('spin')
 try{
 let result=[]
 if(mode==='saved'){
 result=saved.filter(c=>(!network||c.network===network)&&[c.name,c.addr,c.symbol].some(s=>s.toLowerCase().includes(q.toLowerCase())))
 if(force&&result.length){
 const groups=result.reduce((acc,t)=>{(acc[t.network]??=[]).push(t);return acc},{})
 const fresh=await Promise.allSettled(Object.entries(groups).map(([k,items])=>fetchRows('networks/'+k+'/pools/multi/'+items.slice(0,30).map(t=>encodeURIComponent(t.pool)).join(',')+'?include=base_token',true)))
 if(request!==requestNo)return
 if(fresh.every(item=>item.status==='rejected')){coins=result;draw();note.textContent='Could not refresh. Showing saved snapshots.';return}
 const map=new Map(fresh.flatMap(r=>r.value||[]).map(c=>[c.uid,c]))
 saved=saved.map(c=>map.get(c.uid)||c);saveList();result=result.map(c=>map.get(c.uid)||c)
 }
 }else{
 result=await fetchRows(pathFor(network,mode,q),force)
 if(request!==requestNo)return
 if(q){
 const cmp=x=>String(x).toLowerCase().includes(q.toLowerCase())
 result=result.filter(c=>/^0x[0-9a-f]{40}$/i.test(q)?c.addr.toLowerCase()===q.toLowerCase():/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(q)?c.addr===q:cmp(c.name)||cmp(c.symbol)||cmp(c.addr))
 }
 if(mode==='trending'&&!q&&!network){trend=result;updateTape()}
 if(mode==='volume')result=[...result].sort((a,b)=>Number(b.vol)-Number(a.vol))
 if(mode==='new')result=[...result].sort((a,b)=>Date.parse(b.created)-Date.parse(a.created))
 const updated=new Map(result.map(c=>[c.uid,c]))
 if(saved.some(t=>updated.has(t.uid))){saved=saved.map(c=>updated.get(c.uid)||c);saveList()}
 }
 if(request!==requestNo)return
 coins=result;draw()
 note.textContent=mode==='saved'&&coins.length?'Saved market snapshots. Refresh to check for updates.':mode==='volume'?'Ranked by 24h volume among the returned pools.':mode==='new'?'Sorted by pool creation time. A new pool can contain an older coin.':''
 }catch{
 if(request!==requestNo)return
 const previous=cache.get(pathFor(network,mode,q))
 if(!quiet&&previous&&Date.now()-previous.time<900000&&mode!=='saved'){
 coins=previous.rows;draw();note.textContent='Refresh failed. Snapshot from '+new Date(previous.time).toLocaleTimeString()+'.';return
 }
 if(!quiet)$('#list').replaceChildren(el('p','empty','Market data is temporarily unavailable. Use refresh to retry.'))
 note.textContent=quiet?'Refresh failed. Displaying the last available prices.':''
 }finally{if(request===requestNo)$('#reload').classList.remove('spin')}
}
export function initMarket(){
 for(const el of document.querySelectorAll('[data-icon]'))el.prepend(icon(el.dataset.icon))
 $('#marketModal .close').onclick=()=>$('#marketModal').close()
 installRules({el,id,money,fetchRows,pathFor,openCoin,tokenImage,pct})
 $('#how').onclick=()=>location.hash='rules'
 window.addEventListener('moderated',()=>{if(coins.length)draw();if(trend.length)updateTape()})
 syncHidden()
 setInterval(()=>{if(!document.hidden)syncHidden()},60000)
 for(const btn of document.querySelectorAll('[data-sort]'))btn.onclick=()=>{
 mode=btn.dataset.sort
 for(const b of document.querySelectorAll('[data-sort]'))b.setAttribute('aria-pressed',String(b===btn))
 load()
 }
 const menu=$('#marketNetworks')
 setLabel()
 menu.querySelector('summary').onclick=e=>{
 e.preventDefault()
 pickChain(chainFor(network)||null,n=>{network=n?id(n):'';setLabel();load()},'Discover network',true)
 }
 $('#query').oninput=()=>{requestNo++;clearTimeout(searchTimer);searchTimer=setTimeout(()=>load(),400)}
 $('#more').onclick=()=>{limit+=6;draw()}
 $('#reload').onclick=()=>load(true)
 const tape=$('#scrollTape');let pausedUntil=0,forward=1
 for(const ev of ['touchstart','pointerdown','wheel'])tape.addEventListener(ev,()=>pausedUntil=Date.now()+15000,{passive:true})
 setInterval(()=>{
 if(document.hidden||Date.now()<pausedUntil||tape.matches(':hover,:focus-within')||matchMedia('(prefers-reduced-motion: reduce)').matches||tape.scrollWidth<=tape.clientWidth)return
 if(tape.scrollLeft+tape.clientWidth>=tape.scrollWidth-1)forward=-1
 if(tape.scrollLeft<=0)forward=1
 tape.scrollBy({left:forward*178,behavior:'smooth'})
 },4200)
 load()
 setInterval(()=>{if(!document.hidden&&!$('#home').hidden&&!$('#marketModal').open&&!$('#query').value&&mode!=='saved'&&!$('#reload').classList.contains('spin'))load(true,true)},90000)
}
