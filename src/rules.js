import {pickChain,chainTrigger,choice} from './chooser.js'
import {moderation,removed} from './community.js'
import {basePercent,tradeSplit} from './revenue.js'
import {opening} from './team.js'
import {levels,level,standings} from './rankings.js'
import {networks,net} from './networks.js'
import {icon} from './icons.js'
const $=s=>document.querySelector(s)
const usd=v=>v.toLocaleString('en-US',{style:'currency',currency:'USD'})
let policy
export function bindPolicy(p){policy=p;estimate()}
function estimate(){
 const rate=+$('#estimateRate').value,volume=+$('#estimateVol').value,share=+$('#estimateShare').value
 const valid=volume>=0&&volume<=1e12&&$('#estimateVol').value!==''
 const settings=policy||{protocolFeeConfiguration:{protocolTaxShare:1e7,minimumProtocolFeeRate:5e5,maximumProtocolFeeRate:1e6}}
 const example=!net.chain||net.key==='base'
 const shareRate=example?basePercent:0
 const {creator,protocol,platform}=tradeSplit(rate,settings,shareRate)
 const value=percent=>valid?usd(volume*percent/100):'—'
 $('#earnings').textContent=value(creator*share/100)
 $('#calcLabel').textContent=policy?net.name+' · Clanker V5 launch settings':net.name+' · sample fee policy, live settings unavailable'
 if(!net.chain)$('#calcLabel').textContent='Base V5 example · Solana uses Pump.fun fees'
 $('#rateText').textContent=rate+'%'
 $('#shareText').textContent=share+'%'
 $('#yourRate').textContent=valid?+(creator*share/100).toFixed(6)+'% of regular volume':'Enter volume from $0 to $1 trillion.'
 $('#coEarnings').textContent=value(creator*(100-share)/100)
 $('#clankerCut').textContent=value(protocol)
 $('#platformCut').textContent=value(platform)
 $('#openingGuide').textContent=(policy?opening(policy):'Base example · 99% total at launch, falling to the regular tax over 20 seconds')+'. This applies to buys and sells when enabled. Clanker gets the extra fee. The launch transaction’s creator buy is exempt. Bots can still trade.'
}
export function heatTag(c,el){
 const i=level(c.cap)
 if(i<0)return []
 const tag=el('span','heat heat'+i,levels[i][0])
 tag.title='Market cap · '+levels[i][2]
 return [tag]
}
export function installRules(ui){
 const {el,id,money,fetchRows,pathFor,openCoin,tokenImage,pct}=ui
 const root=$('#rules')
 root.innerHTML=`
 <div class="ruleIntro"><div><h1>House rules<span>.</span></h1><p>Launch costs, creator rewards and how the rankings work.</p></div>
 <div class="ruleTabs"><a href="#rules" class="on">Launch guide</a><a href="#rules/games">Games</a></div></div>
 <div id="guide">
 <div class="ruleLayout">
 <div class="ruleSheet"><h2>Before you launch</h2><div id="ruleRows"></div></div>
 <div class="payout">
 <h2>Creator calculator</h2><p id="calcLabel"></p>
 <div class="earnBlock"><span>Your estimated rewards</span><output id="earnings"></output><span id="yourRate"></span></div>
 <label>Trading volume in USD<input id="estimateVol" value="10000" min="0" max="1000000000000" type="number" inputmode="decimal"></label>
 <label>Buy and sell tax <b id="rateText"></b><input type="range" id="estimateRate" min="1" max="5" value="3"></label>
 <label>Your share of creator rewards <b id="shareText"></b><input type="range" id="estimateShare" min="1" max="100" value="100"></label>
 <div class="cut"><span>Co-creators</span><b id="coEarnings"></b></div>
 <div class="cut"><span>Clanker</span><b id="clankerCut"></b></div>
 <div class="cut"><span>BaseGoBrrr rewards</span><b id="platformCut"></b></div>
 <p>Estimates exclude opening fees, claim costs and price changes. Actual rewards depend on trading activity. This calculator leaves your draft unchanged.</p>
 <a class="primary" href="#create">Launch a coin</a>
 </div></div>
 <a class="jumpGames" href="#rules/games">See heat levels and market races <span>→</span></a>
 <details id="modTools"></details>
 </div>
 <div id="games" hidden>
 <div class="raceTools"><h2>Market games</h2><button id="raceNet" aria-label="Rankings network"></button><button id="raceRefresh" aria-label="Refresh rankings"></button></div>
 <p id="raceNote" role="status"></p>
 <div class="ruleLayout">
 <div class="ruleSheet"><div class="raceTools"><h2>Race to <span id="targetTitle"></span></h2><button id="target" type="button"></button></div>
 <div id="metric"><button value="cap" aria-pressed="true">Market cap</button><button value="vol" aria-pressed="false">24h volume</button></div>
 <div id="racers"></div><h3 id="crossed">Above the line</h3><div id="finishers"></div></div>
 <div class="raceAside"><div class="ruleSheet topPool"><h2>Volume leader</h2><p>Highest pool volume in the last 24 hours</p><div id="winner"></div></div>
 <div class="ruleSheet"><h2>Heat levels</h2><p>Based on reported market cap. A coin can move up or down.</p><div id="heatLevels"></div></div></div>
 </div>
 <p class="raceTerms">Rankings cover the new and trending pools we track on GeckoTerminal, including launches elsewhere. We use one pool per coin and favor higher 24h volume. Missing market caps are excluded from cap races. Rankings carry no prizes or endorsement.</p>
 </div>`
 const guide=[
 ['rocket','Start with a wallet','Base has a $0 platform launch fee and uses one wallet transaction. Other networks charge about $0.20 per successful launch. Standard launches need no wallet batching. On paid EVM networks, adding a first buy requires a wallet that supports atomic batches. Gas, protocol charges and optional purchases are separate. Failed transactions can still cost gas.'],
 ['layers','Check your name and ticker','Clanker V5 launches lock the name, ticker and metadata. The supply goes into permanent liquidity. A first buy costs extra. Always verify the address, since different coins can use the same name.'],
 ['chart-no-axes-column','Set your trading tax','On Clanker V5, choose 1% to 5% for both buys and sells. After Clanker’s cut on new Base launches, creators get '+(100-basePercent)+'% and BaseGoBrrr gets '+basePercent+'% of the trading rewards. This split is set at launch. Other chains pay no BaseGoBrrr trading share.'],
 ['zap','Opening protection',''],
 ['star','Launch with up to six friends','Split V5 creator rewards across up to seven wallets including yours. Each slot has a fixed percentage and its own payout controls. Each recipient can claim from My launches. Check every address before signing.'],
 ['coins','Choose your pair','A trading pair links two assets on the same network. The second asset determines your V5 reward currency. Each pool uses an on-chain asset. Company shares such as Tesla (TSLA) and NVIDIA (NVDA) cannot be deposited into these pools.'],
 ['sparkles','Keep your draft private','Cropping and generating a logo happens on your device. Publishing a logo or Solana metadata creates a public link. Clearing a draft leaves published files online. Only upload content you can share publicly.'],
 ['globe','Launching on Solana','Solana uses Pump.fun and its fee rules. This launch form supports a single creator. V5 tax, team and opening controls apply to EVM launches only.'],
 ['activity','Holder chat and reports','We check your balance before you sign and again when you post. Creating a token alone gives you no tokens. Report an impersonator or an abusive comment for review. Hiding a listing here leaves the on-chain token intact.'],
 ['coins','Planning a Base reserve','A fixed supply means rewards need a source. Budget separately acquired tokens for bond payouts and staking. A weekly rebase compounds rewards against that balance. The planner runs scenarios only. BaseGoBrrr does not take deposits or pay staking rewards.'],
 ['flame','A coin can go to zero','Anyone can create a token. Rankings and holder comments do not establish safety. Check liquidity, contract details and fees before committing funds.']
 ]
 for(const [i,[name,title,body]] of guide.entries()){
 const row=el('div','guideRow'),text=el('div'),p=el('p','',body)
 if(i===3)p.id='openingGuide'
 if(title==='Planning a Base reserve'){
  const a=el('a','', 'Open reserve planner')
  a.href=net.key==='base'?'#create/reserve':'?chain=base#create/reserve'
  p.append(' ',a)
 }
 text.append(el('h3','',title),p);row.append(icon(name),text);$('#ruleRows').append(row)
 }
 moderation($('#modTools'))
 root.querySelector('.payout').oninput=estimate;estimate()
 $('#raceRefresh').append(icon('refresh-cw'))
 let raceChain=net
 chainTrigger($('#raceNet'),net)
 $('#raceNet').onclick=()=>pickChain(raceChain,n=>{
 raceChain=n;chainTrigger($('#raceNet'),n);$('#raceNet').value=id(n);$('#raceNet').onchange()
 },'Rankings network')
 $('#raceNet').value=id(net)
 for(const [i,[name,min,label]] of levels.entries()){
 const row=el('div','cut');row.append(el('span','heat heat'+i,name),el('b','',label));$('#heatLevels').append(row)
 }
 let metric='cap',rows=[],seq=0,busy=false,last=0
 function raceRow(c,win=false){
 const b=el('button','runner'),main=el('div','runnerMain'),line=el('div','cut')
 const target=+$('#target').value
 const v=win?c.vol:c[metric]
 const identity=el('b','raceName','$'+c.symbol)
 identity.append(el('small','raceAddr',c.addr.slice(0,6)+'…'+c.addr.slice(-4)))
 line.append(identity,el('b','',money(v)))
 main.append(line)
 const sub=el('div','cut')
 if(!win&&v<target){
 const percent=Math.min(99.9,Math.floor(v/target*1000)/10)
 const bar=el('div','raceBar'),fill=el('div')
 fill.style.width=percent+'%';bar.append(fill);main.append(bar)
 sub.append(el('span','',percent+'%'),el('span','',money(target-v)+' to go'))
 }else if(win)sub.append(el('span','','24h price'),pct(c.change))
 else sub.append(el('span','','Over target'),...heatTag(c,el))
 main.append(sub);b.append(tokenImage(c),main);b.onclick=()=>openCoin(c);b.title=c.name+' · '+c.addr
 return b
 }
 function draw(){
 const target=+$('#target').value
 $('#targetTitle').textContent=money(target)
 const {near,above,leader}=standings(rows.filter(c=>!removed(c)),target,metric)
 $('#racers').replaceChildren(...near.map(c=>raceRow(c)))
 if(!near.length)$('#racers').append(el('p','',busy?'Checking pools…':'No qualifying coins below this target. Try another target or metric.'))
 $('#crossed').hidden=!above.length
 $('#finishers').replaceChildren(...above.map(c=>raceRow(c)))
 $('#winner').replaceChildren(leader?raceRow(leader,true):el('p','',busy?'Checking volume…':'No reported volume.'))
 }
 async function refresh(force=false){
 const serial=++seq,n=$('#raceNet').value,note=$('#raceNote')
 busy=true;$('#raceRefresh').disabled=true
 note.textContent='Checking new and trending pools…';draw()
 const results=await Promise.allSettled(['trending','new'].map(sort=>fetchRows(pathFor(n,sort,''),force)))
 if(serial!==seq)return
 const ok=results.filter(x=>x.status==='fulfilled')
 const globalOnly=!ok.length
 if(globalOnly){
 const global=await fetchRows(pathFor('','trending','')).catch(()=>[])
 if(serial!==seq)return
 if(global.some(c=>c.network===n))ok.push({value:global})
 }
 busy=false;$('#raceRefresh').disabled=false
 if(ok.length){
 rows=ok.flatMap(r=>r.value).filter(c=>c.network===n)
 last=Date.now()
 const count=standings(rows.filter(c=>!removed(c)),69000).count
 note.textContent=(globalOnly?'Global trending sample only · ':ok.length===1?'Partial data · ':'')+count+' coins tracked · checked '+new Date(last).toLocaleTimeString()+' · refreshes every minute'
 }else note.textContent='Could not refresh this network. '+(last?'Showing results from '+new Date(last).toLocaleTimeString()+'.':'Try again or choose another network.')
 draw()
 }
 $('#raceRefresh').onclick=()=>refresh(true)
 $('#raceNet').onchange=()=>{rows=[];last=0;refresh()}
 const setTarget=choice($('#target'),'Race target',()=>metric==='cap'?'Rank coins by how close their market cap is to the target.':'Rank coins by how close their 24h trading volume is to the target.',[
 {value:'69000',label:'$69K',icon:'flame',note:'$69,000'},
 {value:'100000',label:'$100K',icon:'zap',note:'$100,000'},
 {value:'1000000',label:'$1M',icon:'rocket',note:'$1,000,000'},
 {value:'10000000',label:'$10M',icon:'sparkles',note:'$10,000,000'}
 ],draw,true)
 setTarget('69000')
 for(const b of root.querySelectorAll('#metric button'))b.onclick=()=>{
 metric=b.value
 for(const t of root.querySelectorAll('#metric button'))t.setAttribute('aria-pressed',String(t===b))
 draw()
 }
 function route(){
 const game=location.hash==='#rules/games'
 $('#games').hidden=!game;$('#guide').hidden=game
 for(const a of root.querySelectorAll('.ruleTabs a'))a.classList.toggle('on',game===(a.hash==='#rules/games'))
 if(game&&!busy&&Date.now()-last>=60000)refresh()
 if(location.hash!=='#rules')$('#modTools').open=false
 }
 route()
 window.addEventListener('hashchange',route)
 window.addEventListener('moderated',draw)
 setInterval(()=>{if(location.hash==='#rules/games'&&!document.hidden&&!busy&&Date.now()-last>=60000)refresh(true)},5000)
}
