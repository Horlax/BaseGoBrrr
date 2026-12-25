import {spotReader} from './spot.js'
import {poolData,mergeBars} from './pools.js'
export function chart(root,trades,c,net,signal,{el,price,money,ages,gt,onPrice}){
 const ticks=[]
 let axis,grid
 function chartPalette(){
 const styles=getComputedStyle(document.documentElement)
 axis=styles.getPropertyValue('--chart-axis').trim()||'#667792'
 grid=styles.getPropertyValue('--chart-grid').trim()||'#e8eef8'
 }
 chartPalette()
 let step='5m',candles=[],highlight=null,marker=null,spot=null,version=0,checking=false
 const bar=el('div','chartBar'),modes=el('div','chartModes'),plot=el('div','plot'),canvas=el('canvas'),ctx=canvas.getContext('2d'),note=el('div','chartError'),tip=el('div','chartTip'),stamp=el('small')
 canvas.setAttribute('aria-label',c.symbol+' USD price candles and trading volume')
 const times={'1m':['minute',1],'5m':['minute',5],'1h':['hour',1],'4h':['hour',4],'1d':['day',1]}
 const fmt=t=>new Date(t*1000).toLocaleString('en-US',step.endsWith('m')?{hour:'2-digit',minute:'2-digit',hour12:false}:step==='1d'?{month:'short',day:'numeric'}:{day:'numeric',month:'short',hour:'numeric'})
 for(const t of Object.keys(times)){
 const b=el('button','',t);b.onclick=()=>{if(t===step&&candles.length)return;step=t;load()};modes.append(b)
 }
 bar.append(el('b','','Price · USD'),modes)
 tip.hidden=true;plot.append(canvas,tip,note);root.append(bar,plot)
 const heading=el('div','tradeRow');heading.append(el('h3','','Recent trades'),stamp)
 const table=el('div','tradeTable')
 trades.append(heading,table)
 function paintSpot(w,h){
 if(!ticks.length)return
 const start=ticks[0].time,last=ticks.at(-1)
 const top=Math.max(...ticks.map(t=>t.value)),bottom=Math.min(...ticks.map(t=>t.value))
 const span=top-bottom||top*.0002
 const x=t=>8+(w-24)*(t.time-start)/Math.max(20000,last.time-start)
 const y=t=>30+(h-75)*(.5+((top+bottom)/2-t.value)/span*.8)
 ctx.font='11px DM, sans-serif';ctx.fillStyle=axis
 ctx.fillText('Session prices · waiting for candles',5,13)
 ctx.fillText(clock(start),5,h-5)
 if(last.time-start>20000){ctx.textAlign='right';ctx.fillText(clock(last.time),w-5,h-5)}
 for(let i=0;i<4;i++){
 const py=30+i*(h-75)/3
 ctx.strokeStyle=grid;ctx.beginPath();ctx.moveTo(0,py);ctx.lineTo(w,py);ctx.stroke()
 }
 ctx.beginPath();ctx.moveTo(x(ticks[0]),y(ticks[0]))
 for(const t of ticks)ctx.lineTo(x(t),y(t))
 ctx.strokeStyle='#1654ff';ctx.lineWidth=2;ctx.lineJoin='round';ctx.stroke()
 ctx.beginPath();ctx.arc(x(last),y(last),4,0,Math.PI*2);ctx.fillStyle='#1654ff';ctx.fill()
 }
 function paint(){
 const w=plot.clientWidth,h=plot.clientHeight,r=devicePixelRatio||1
 if(!w||!h)return
 canvas.width=w*r;canvas.height=h*r;ctx.scale(r,r)
 tip.hidden=true
 if(!candles.length)return paintSpot(w,h)
 const rawMin=Math.min(marker||Infinity,...candles.map(a=>a[3])),rawMax=Math.max(marker||0,...candles.map(a=>a[2]))
 const span=(rawMax-rawMin)||rawMax*.04||.01,lo=rawMin-span*.06,hi=rawMax+span*.06
 const vol=Math.max(1,...candles.map(a=>a[5]))
 const pw=w-(w<500?75:90),dx=pw/Math.max(12,candles.length),y=p=>12+(hi-p)/(hi-lo)*(h-90)
 const line=(x,y,X,Y,color,width=1)=>{ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke()}
 ctx.font='11px DM, sans-serif';ctx.textBaseline='middle';ctx.fillStyle=axis
 for(let i=0;i<5;i++){
 const value=hi-i*(hi-lo)/4,py=y(value)
 line(1,py,pw,py,grid)
 if(!marker||Math.abs(py-y(marker))>16)ctx.fillText(value.toLocaleString('en-US',{maximumSignificantDigits:5}),pw+8,py,w-pw-9)
 }
 const count=w<520?3:5
 for(let i=0;i<count;i++){
 const j=Math.round((candles.length-1)*i/(count-1))
 if(i>0&&candles.length<count)break
 ctx.textAlign=i===0?'left':i===count-1?'right':'center'
 ctx.fillText(fmt(candles[j][0]),(j+.5)*dx,h-9,pw/count)
 }
 ctx.textAlign='left'
 candles.forEach((a,i)=>{
 const x=(i+.5)*dx,color=a[4]>=a[1]?'#00ab80':'#f14b65',size=Math.max(1,dx*.69)
 line(x,y(a[2]),x,y(a[3]),color)
 ctx.fillStyle=color;ctx.fillRect(x-size/2,y(Math.max(a[1],a[4])),size,Math.max(1,Math.abs(y(a[1])-y(a[4]))))
 ctx.globalAlpha=.26;ctx.fillRect(x-size/2,h-26,size,-a[5]*38/vol);ctx.globalAlpha=1
 })
 if(marker>0){
 const py=y(marker)
 ctx.save();ctx.setLineDash([4,3]);line(1,py,pw,py,'#245cff')
 ctx.fillStyle='#0b4dff';ctx.fillRect(pw,py-9,w-pw,18)
 ctx.fillStyle='white';ctx.fillText(marker.toLocaleString('en-US',{maximumSignificantDigits:5}),pw+5,py,w-pw-9)
 ctx.restore()
 }
 if(highlight!=null){
 const i=Math.min(candles.length-1,Math.max(0,Math.floor(highlight/dx))),a=candles[i]
 ctx.setLineDash([3,3]);line((i+.5)*dx,0,(i+.5)*dx,h-25,'#3a65e7')
 line(0,y(a[4]),pw,y(a[4]),'#3a65e7')
 tip.hidden=false;tip.textContent=fmt(a[0])+' · '+price(a[4])+' · Vol '+money(a[5])
 }
 }
 canvas.onpointermove=e=>{highlight=e.offsetX;paint()}
 canvas.onpointerdown=canvas.onpointermove
 canvas.onpointerleave=()=>{highlight=null;paint()}
 window.addEventListener('appearancechange',()=>{chartPalette();paint()},{signal})
 const resize=new ResizeObserver(paint);resize.observe(plot)
 const get=async path=>{
 return (await poolData(gt+'networks/'+c.network+'/pools/'+encodeURIComponent(c.pool)+'/'+path,signal,true)).data
 }
 const dialog=root.closest('dialog'),modal=document.querySelector('#marketModal')
 const active=()=>!signal.aborted&&!document.hidden&&(dialog?dialog.open:!modal.open)
 let recent=[],history=[],busy=false,attempts=0,pending=0,nextHistory=0,nextTrades=0,nextSpot=0
 let lastCheck=0,lastSpot=0,lastFeed=0,failures=0,readSpot=spotReader(c,net,signal)
 const caption=el('small','chartSource');root.append(caption)
 const clock=t=>new Date(t).toLocaleTimeString('en-GB',{hour12:false,hour:'2-digit',minute:'2-digit',second:'2-digit'})
 const tickBar=el('div','tickBar'),indicator=el('span','tickFlag'),quote=el('span','tickQuote')
 tickBar.append(indicator,quote);root.insertBefore(tickBar,plot)
 function updateStatus(){
 const now=Date.now(),delay=lastCheck&&now-lastCheck>14000
 const liveSpot=spot&&now-lastSpot<14000
 const delayed=delay||(!lastCheck&&attempts>0)
 indicator.classList.toggle('lag',!!delayed)
 indicator.textContent=delayed?'Delayed':lastCheck?'5s · Checked '+clock(lastCheck):'Checking price…'
 if(delay)indicator.textContent+=' · '+clock(lastCheck)
 const mark=liveSpot?spot.value:candles.at(-1)?.[4]
 const label=liveSpot?spot.label:'Last close'
 quote.textContent=mark?label+' '+price(mark):''
 quote.title=liveSpot?spot.label==='Jupiter'?'Indicative token price from Jupiter. Pool trades may differ.':'On-chain pool ratio using the latest available USD conversion.':'Latest candle close from pool trades.'
 if(mark)onPrice?.(mark,quote.title)
 if(ticks.length&&!candles.length)note.hidden=true
 if(marker!==mark){marker=mark;paint()}
 if(delayed)caption.textContent='Keeping the last available data. Retrying automatically.'
 else if(!history.length&&candles.length)caption.textContent='Partial candles from recent pool trades'
 else if(lastFeed&&now-lastFeed>35000)caption.textContent='Pool trade updates delayed'
 else caption.textContent=''
 }
 function redraw(){
 candles=mergeBars(history,recent,step,c.addr,!net.chain)
 note.hidden=!!candles.length
 if(!candles.length)note.textContent=historyFailed?'Waiting for market data. Retrying automatically.':'No candles yet. Try a longer interval.'
 updateStatus();paint()
 }
 let historyFailed=false
 async function load(quiet=false){
 if(!active()||quiet&&pending)return
 const id=++version;pending=id;nextHistory=Date.now()+15000
 for(const b of modes.children)b.setAttribute('aria-pressed',String(b.textContent===step))
 if(!quiet){
 history=[];highlight=null;historyFailed=false;redraw()
 if(!candles.length&&!ticks.length)note.textContent='Loading candles…'
 }
 try{
 const [frame,aggregate]=times[step],data=await get('ohlcv/'+frame+'?aggregate='+aggregate+'&limit=80&currency=usd&token=base')
 if(id!==version||signal.aborted)return
 const fresh=data.attributes.ohlcv_list.filter(a=>a.length>=6&&a.every(Number.isFinite)).reverse()
 if(fresh.length&&(!history.length||fresh.at(-1)[0]>=history.at(-1)[0]))history=fresh
 historyFailed=false
 redraw()
 }catch{if(id===version&&!signal.aborted){
 historyFailed=true;nextHistory=Date.now()+25000;redraw()
 }}finally{if(pending===id)pending=0}
 }
 async function activity(){
 if(checking)return
 checking=true
 try{
 const rows=await get('trades')
 if(signal.aborted||!Array.isArray(rows))return
 const first=Date.parse(rows[0]?.attributes?.block_timestamp)
 if(recent.length&&(!rows.length||first<Date.parse(recent[0].attributes.block_timestamp)))return
 lastFeed=lastCheck=Date.now();attempts=0;nextTrades=0
 recent=rows;redraw()
 const scroll=table.scrollTop
 table.replaceChildren()
 function add(values,cls=''){const line=el('div',cls);for(const v of values)line.append(el('span','',v));table.append(line)}
 add(['Time','Side','Value','Trader'],'tradeCols')
 for(const {attributes:t} of rows.slice(0,18)){
 const maker=t.tx_from_address
 add([ages(t.block_timestamp),t.kind==='buy'?'Buy':'Sell',money(t.volume_in_usd),maker?maker.slice(0,5)+'…'+maker.slice(-4):'—'],t.kind==='buy'?'bid':'ask')
 }
 if(!rows.length)table.textContent='No recent trades.'
 table.scrollTop=scroll
 stamp.textContent=Number.isFinite(first)?'Last trade '+clock(first):'Checked '+clock(lastCheck)
 }catch{
 if(signal.aborted)return
 nextTrades=Date.now()+Math.min(60000,5000*2**Math.min(4,++attempts))
 stamp.textContent='Update delayed';if(!table.childElementCount)table.textContent='Waiting for trade data.'
 updateStatus()
 }finally{checking=false}
 }
 async function sample(){
 if(!readSpot||busy||Date.now()<nextSpot)return
 busy=true
 try{
 const data=await readSpot()
 if(signal.aborted)return
 spot=data;lastSpot=lastCheck=Date.now();failures=0
 ticks.push({time:lastSpot,value:data.value})
 if(ticks.length>120)ticks.shift()
 if(!candles.length)paint()
 }catch{
 nextSpot=Date.now()+Math.min(60000,4000*2**Math.min(4,failures++))
 }finally{
 busy=false
 if(!signal.aborted)updateStatus()
 }
 }
 function tick(){
 if(!active())return
 const now=Date.now()
 if(now>=nextHistory)load(true)
 if(now>=nextTrades)activity()
 sample();updateStatus()
 }
 function resume(){if(active()){nextHistory=0;tick()}}
 load();tick()
 const interval=setInterval(tick,5000)
 document.addEventListener('visibilitychange',resume,{signal})
 if(!dialog)modal.addEventListener('close',resume,{signal})
 signal.addEventListener('abort',()=>{clearInterval(interval);resize.disconnect()},{once:true})
}
