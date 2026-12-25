import {launchArt} from './launch-art.js'
import {planner} from './reserve.js'
import {board} from './community.js'
import {heatTag} from './rules.js'
import {icon} from './icons.js'
import {poolData} from './pools.js'
import {chart} from './chart.js'
import {chainLabel} from './chain-ui.js'

const el=(tag,cls='',text='')=>{const node=document.createElement(tag);node.className=cls;node.textContent=text;return node}
const format=v=>v!=null&&Number.isFinite(+v)?Number(v).toLocaleString('en-US'):'—'
function action(label,graphic,onclick,cls=''){
 const b=el('button',cls);b.type='button';b.onclick=onclick
 b.append(icon(graphic),el('span','',label));return b
}
function copy(label,value){
 return action(label,'copy',async e=>{
 const b=e.currentTarget
 try{
 await navigator.clipboard.writeText(value)
 b.replaceChildren(icon('check'),'Copied')
 setTimeout(()=>b.replaceChildren(icon('copy'),el('span','',label)),1700)
 }catch{window.prompt(label,value)}
 })
}
function link(label,url){
 const a=el('a','ovLink',label);a.target='_blank';a.rel='noopener noreferrer nofollow';a.href=url
 a.append(icon('external-link'));return a
}
function card(title,graphic,cls=''){
 const box=el('div','ovCard '+cls),h=el('h2','',title)
 h.prepend(icon(graphic));box.append(h);return box
}
function line(label,value){
 const row=el('div','ovLine'),v=el('b')
 v.append(value??'—');row.append(el('span','',label),v);return row
}
export function overview(root,c,n,launch,signal,ui){
 const {tokenImage,saveButton,copyButton,price,money,pct,ages,fetchRows,gt,trade,back}=ui
 const isLaunch=!!launch
 const cleanAddress=s=>typeof s==='string'&&(n.chain?s.toLowerCase()===c.addr.toLowerCase():s===c.addr)
 const basePath='networks/'+c.network+'/tokens/'+encodeURIComponent(c.addr)
 const header=el('div','ovNav'),backBtn=el('button','ovBack','←  '+(isLaunch?'Launch feed':ui.games?'Games':'Discover'))
 backBtn.onclick=back
 header.append(backBtn,copy('Copy link',location.href))
 const banner=el('div','ovBanner'),identity=el('div','ovIdentity'),controls=el('div','ovActions')
 const button=action('Trade','activity',()=>{
 trade({...c})
 document.querySelector('#marketModal').addEventListener('close',()=>{if(!signal.aborted)heading()},{once:true})
 },'primary')
 const copyAddr=copy('Copy address',c.addr)
 controls.append(button,copyAddr)
 banner.append(identity,controls)
 const cols=el('div','ovGrid'),graph=el('div','ovCard ovGraph'),numbers=el('div','ovValue'),plot=el('div','ovPlot'),trades=el('div','activityBox ovTrades')
 const market=card('Market','chart-no-axes-column','ovMarket'),stats=el('div'),breakdown=el('div','ovBreakdown')
 market.append(stats,breakdown)
 const about=card('About','globe','ovAbout'),bio=el('p'),social=el('div','ovLinks')
 about.append(bio,social)
 const contract=card(n.chain?'Contract':'Token mint','layers','ovContract'),address=el('div','address'),links=el('div','ovLinks')
 address.append(el('code','',c.addr),copyButton(c))
 const explorer=n.chain?n.chain.blockExplorers.default.url+'/address/'+c.addr:'https://solscan.io/token/'+c.addr
 links.append(link(n.chain?n.chain.blockExplorers.default.name:'Solscan',explorer))
 if(launch?.receipt)links.append(launch.receipt)
 if(n.key==='base')links.append(action('Reserve planner','coins',()=>{
  const d=planner(c.addr,c.symbol)
  const close=()=>d.close()
  signal.addEventListener('abort',close,{once:true})
  d.addEventListener('close',()=>signal.removeEventListener('abort',close),{once:true})
 }))
 contract.append(address,links)
 if(launch){
 contract.append(line('Launch protocol',launch.protocol),line('Creator',launch.creator))
 if(launch.poolId)contract.append(line('Pool ID',launch.poolId))
 }
 const note=el('p','ovFoot','Market data from GeckoTerminal. Verify the address and liquidity before trading.')
 graph.append(numbers,plot)
 const left=el('div','ovLeft'),right=el('div','ovRight')
 const chat=card('Holder chat','activity','holderChat')
 board(chat,c,signal,ui.onHidden)
 left.append(graph,about,trades,chat);right.append(market,contract)
 cols.append(left,right)
 root.replaceChildren(header,banner,cols,note)
 let metadata={},charted=false,loading=false,latestPrice=null
 function heading(){
 const name=el('div','ovName'),details=el('div','ovBadges'),ticker=el('div','ovTicker')
 ticker.append(el('h1','',c.name),el('span','','$'+c.symbol))
 details.append(chainLabel(n.name,'span',n),...heatTag(c,el))
 if(launch)details.append(el('span','',launch.protocol))
 if(c.created||launch?.created)details.append(el('span','',(launch?.created?'Launched ':'Pool age ')+ages(launch?.created||c.created)+(launch?.created?' ago':'')))
 name.append(ticker,details)
 identity.replaceChildren(tokenImage(c),name,saveButton(c))
 button.lastChild.textContent='Trade $'+c.symbol
 button.disabled=!c.identified
 document.title=c.name+' ($'+c.symbol+') · BaseGoBrrr'
 }
 function render(){
 const cap=c.cap??c.fdv,capLabel=c.cap!=null?'Market cap':'Fully diluted value'
 numbers.replaceChildren(el('span','ovCaption',cap==null?'Market cap':capLabel),el('div','ovAmount',money(cap)))
 const delta=el('div','ovDelta');delta.append(pct(c.change),' 24h');numbers.append(delta)
 stats.replaceChildren(line('Price',price(latestPrice??c.price)),line('Volume · 24h',money(c.vol)),line('Liquidity',money(c.liq)),line('Holders',format(metadata.holders?.count)))
 if(c.pair||launch?.pair)stats.append(line('Pair',c.pair||c.symbol+' / '+launch.pair))
 if(launch?.tax)stats.append(line('Buy / sell tax',launch.tax))
 if(launch?.platformShare)stats.append(line('BaseGoBrrr share after Clanker',launch.platformShare+'%'))
 if(launch?.supply!=null)stats.append(line('Supply',format(launch.supply)))
 if(launch?.curve)stats.append(line('Bonding curve',launch.curve))
 breakdown.replaceChildren()
 const buys=c.activity?.buys,sells=c.activity?.sells
 if(Number.isFinite(buys)&&Number.isFinite(sells)){
 const labels=el('div','ovSides')
 labels.append(el('span','gain',format(buys)+' buys'),el('span','loss',format(sells)+' sells'))
 breakdown.append(el('div','ovCaption','Trades · 24h'),labels)
 if(buys+sells){const meter=el('div','ovBar'),fill=el('div');fill.style.width=buys/(buys+sells)*100+'%';meter.append(fill);breakdown.append(meter)}
 }
 if(c.pool&&!charted){
 charted=true;plot.replaceChildren();trades.hidden=false
 chart(plot,trades,c,n,signal,{el,price,money,ages,gt,onPrice:(value,source)=>{
 latestPrice=value
 const output=stats.firstChild.lastChild
 output.textContent=price(value);output.title=source
 }})
 }
 const desc=typeof metadata.description==='string'?metadata.description.trim().slice(0,2400):''
 bio.textContent=desc||c.name+' ($'+c.symbol+') is a token on '+n.name+'.'+(c.pair?' These market figures track the '+c.pair+' pool.':'')+(launch?' Its launch was recorded by '+launch.protocol+'.':'')
 social.replaceChildren()
 if(/^[a-zA-Z0-9_]{1,15}$/.test(metadata.twitter_handle||''))social.append(link('X','https://x.com/'+metadata.twitter_handle))
 if(/^[a-zA-Z0-9_]{3,32}$/.test(metadata.telegram_handle||''))social.append(link('Telegram','https://t.me/'+metadata.telegram_handle))
 try{const u=new URL(metadata.websites?.[0]);if(u.protocol==='https:'&&!u.username&&!u.password)social.append(link(u.hostname,u.href))}catch{}
 }
 function pending(){
 const empty=el('div','ovPending')
 empty.append(icon('chart-no-axes-column'),el('b','','No chart yet'),el('span','','A chart needs indexed trades for this token.'),action('Retry market data','refresh-cw',refresh))
 plot.replaceChildren(empty)
 }
 async function refresh(){
 if(loading||signal.aborted||document.hidden)return
 loading=true
 if(!c.pool)plot.replaceChildren(el('div','ovPending','Finding a market…'))
 try{
 const path=c.pool?'networks/'+c.network+'/pools/multi/'+encodeURIComponent(c.pool):basePath+'/pools'
 const result=await fetchRows(path+'?include=base_token',true)
 if(signal.aborted)return
 const match=result.find(d=>d.network===c.network&&cleanAddress(d.addr)&&(!c.pool||d.pool===c.pool))
 if(match){
 Object.assign(c,{...match,uid:c.uid,addr:c.addr,identified:true,...(launch?{name:c.name,symbol:c.symbol}:{})})
 heading();render()
 }
 }catch{}
 finally{loading=false}
 if(!signal.aborted&&!c.pool)pending()
 }
 async function readInfo(){
 try{
 const d=(await poolData(gt+basePath+'/info',signal)).data?.attributes
 if(signal.aborted||!cleanAddress(d?.address))return
 metadata=d
 if(!c.identified&&d.name&&d.symbol){c.name=d.name.slice(0,70);c.symbol=d.symbol.slice(0,20);c.identified=true}
 if(!c.image)c.image=d.image_url
 heading();render()
 }catch{}
 }
 trades.hidden=true;heading();render()
 // Keep the launch logo independent of market snapshots, including empty image_url fields.
 if(n.chain||launch?.art)(launch?.art||launchArt(c.network,c.addr)).then(url=>{
 if(signal.aborted||!url||url===c.launchImage)return
 c.launchImage=url
 heading()
 })
 if(!c.pool||!c.asof||Date.now()-c.asof>60000)refresh()
 readInfo()
 const timer=setInterval(()=>{if(!document.querySelector('#marketModal').open)refresh()},60000)
 signal.addEventListener('abort',()=>clearInterval(timer),{once:true})
}
