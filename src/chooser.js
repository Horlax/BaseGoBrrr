import {assets,assetLogo} from './asset-ui.js'
import {net,networks} from './networks.js'
import {chainLabel,chainLogo} from './chain-ui.js'
import {icon} from './icons.js'
import {stocks,shareBySymbol} from './pairs.js'
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n}
export const button=(label,cls,fn)=>{const b=el('button',cls,label);b.type='button';b.onclick=fn;return b}
export function sheet(title,description){
 const dialog=el('dialog','studioSheet'),head=el('div','sheetTitle'),h=el('h2','',title)
 const close=button('×','dismiss',()=>dialog.close());close.setAttribute('aria-label','Close')
 head.append(h,close);dialog.append(head,el('p','sheetDescription',description))
 dialog.setAttribute('aria-label',title)
 dialog.onclick=e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)dialog.close()}}
 dialog.addEventListener('close',()=>dialog.remove(),{once:true})
 document.body.append(dialog)
 return dialog
}
export function switchNetwork(n){
 const target=new URL(location.href)
 target.searchParams.set('chain',n.key)
 if(location.hash.startsWith('#token/'))target.hash='explore'
 else if(location.hash==='#create/stocks')target.hash='create'
 location.assign(target.href)
}
export function pickChain(current=net,choose=switchNetwork,scope='Launch network',all=false){
 const d=sheet(scope,scope==='Launch network'?'Each network keeps its own launch draft.':'Choose which markets to display.')
 const choices=el('div','chainChoices')
 for(const n of all?[null,...networks]:networks){
 const b=button('','chainChoice',()=>{d.close();choose(n)})
 const id=el('div','chainIdentity')
 id.append(el('b','',n?.name||'All chains'),el('small','',n?n.unit+' · '+(n.chain?'Clanker V5':'Pump.fun'):'Across supported markets'))
 b.append(n?chainLogo(n):icon('globe'),id)
 b.setAttribute('aria-pressed',String(n===current))
 if(n===current)b.append(icon('check'))
 choices.append(b)
 }
 d.append(choices);d.showModal()
}
export function chainTrigger(b,n){
 b.classList.add('chainTrigger')
 b.replaceChildren(chainLabel(n.name,'span',n),icon('chevron-down'))
 b.setAttribute('aria-haspopup','dialog')
}
export function launchChooser(){
 const top=document.querySelector('#chain'),inForm=document.querySelector('#launchChain')
 for(const b of [top,inForm]){
 chainTrigger(b,net)
 b.onclick=()=>pickChain()
 }
}
function stockChooser(onChoose){
 const d=sheet('Existing token rewards','Search past Robinhood Chain rewards by token. These are on-chain tokens, with no ownership of company shares.')
 const input=el('input','stockSearch'),list=el('div','stockList'),note=el('p','stockCount')
 input.type='search';input.placeholder='Search by ticker or company';input.setAttribute('aria-label',input.placeholder);input.autofocus=true
 const pinned=['AAPL','TSLA','NVDA','MSFT','SPY','QQQ','AMZN','META']
 const ordered=[...pinned.map(s=>shareBySymbol.get(s)).filter(Boolean),...stocks.filter(t=>!pinned.includes(t[0]))]
 function draw(){
 const q=input.value.trim().replace(/^\$/,'').toLowerCase()
 const matches=ordered.filter(([s,a,,name])=>[s,a,name].some(t=>t.toLowerCase().includes(q)))
 note.textContent=matches.length?matches.length+(matches.length===1?' match':' matches')+' · reward lookup only':'No registered pair found.'
 list.replaceChildren()
 for(const [s,a,,name] of matches){
 const b=button('','stockRow',()=>{d.close();onChoose(s)})
 const img=el('img'),nameBox=el('div','chainIdentity')
 img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer'
 img.src='https://cdn.robinhood.com/ncw_assets/logos/'+a.toLowerCase()+'.png'
 img.onerror=()=>img.replaceWith(el('span','stockFallback',s.slice(0,2)))
 nameBox.append(el('b','',s),el('small','',name))
 b.append(img,nameBox,el('small','',a.slice(0,6)+'…'+a.slice(-4)))
 b.append(icon('arrow-up-right'))
 list.append(b)
 }
 list.scrollTop=0
 }
 input.oninput=draw;draw()
 d.append(input,note,list);d.showModal()
}
export function stockRewardButton(onChoose){
 return button('Look up past token rewards','stockPicker',()=>stockChooser(onChoose))
}
function badge(row){
 if(row.asset)return assetLogo(row.asset)
 const item=el('span','pickBadge')
 item.append(icon(row.icon||'layers'))
 return item
}
function chooseCard(title,description,rows,current,select){
 const d=sheet(title,description),list=el('div','pickList')
 const cards=rows.map(row=>{
 const b=button('','pickCard',()=>{
 if(!d.open)return
 d.close()
 select(row.value)
 })
 const text=el('span','pickText')
 text.append(el('b','',row.label))
 if(row.note)text.append(el('small','',row.note))
 b.append(badge(row),text)
 if(row.value===current)b.append(icon('check'))
 if(current!==null)b.setAttribute('aria-pressed',String(row.value===current))
 else b.append(icon('chevron-down'))
 list.append(b)
 return b
 })
 const active=cards.find(b=>b.getAttribute('aria-pressed')==='true')||cards[0]
 if(active)active.autofocus=true
 list.onkeydown=e=>{
 const i=cards.indexOf(document.activeElement)
 if(i<0)return
 const next={ArrowDown:(i+1)%cards.length,ArrowUp:(i+cards.length-1)%cards.length,Home:0,End:cards.length-1}[e.key]
 if(typeof next==='number'){e.preventDefault();cards[next].focus()}
 }
 if(rows.some(row=>row.asset)&&!rows.some(row=>row.asset==='SOL')){
 const jump=button('','solJump',()=>{d.close();switchNetwork(networks.find(n=>n.key==='solana'))})
 const text=el('span','pickText')
 text.append(el('b','','SOL · Switch to Solana'),el('small','','Native SOL pairs use a separate Solana draft.'))
 jump.append(assetLogo('SOL'),text,icon('arrow-up-right'))
 d.append(jump)
 }
 d.append(list)
 const dismiss=()=>d.close()
 window.addEventListener('hashchange',dismiss,{once:true})
 d.addEventListener('close',()=>window.removeEventListener('hashchange',dismiss),{once:true})
 d.showModal()
}
export function choice(trigger,title,description,rows,onPick,compact=false){
 const available=()=>typeof rows==='function'?rows():rows
 trigger.type='button'
 trigger.classList.add('pickTrigger')
 trigger.classList.toggle('pickCompact',compact)
 trigger.setAttribute('aria-haspopup','dialog')
 let current
 const render=value=>{
 const row=available().find(t=>t.value===value)
 current=row?value:''
 trigger.value=current
 const label=row?.label||'Choose an asset'
 trigger.setAttribute('aria-label',title+' · '+label)
 const caption=el('span','pickText')
 caption.append(el('b','',label))
 if(!compact&&row?.caption)caption.append(el('small','',row.caption))
 trigger.replaceChildren(...(compact?[]:[badge(row||{icon:'coins'})]),caption,icon('chevron-down'))
 }
 trigger.onclick=()=>chooseCard(title,typeof description==='function'?description():description,available(),current,value=>{
 if(!trigger.isConnected)return
 render(value);onPick(value)
 })
 return render
}
export function pickWallet(options,network,select){
 const rows=options.map(([,name],i)=>({value:i,label:name,note:network,icon:'wallet'}))
 chooseCard('Choose a wallet','Connecting shares your public address. Each transaction needs separate approval.',rows,null,i=>select(options[i][0]))
}
export function assetPicker(host,quotes,check){
 const field=host.querySelector('input'),trigger=host.querySelector('button'),note=host.querySelector('p')
 const rows=Object.keys(quotes).map(s=>{
 const [name]=assets[s]
 const addr=quotes[s],native=/^0x0+$/.test(addr)
 return {value:s,label:s,caption:name,asset:s,note:name+' · '+(native?'Native asset':addr.slice(0,6)+'…'+addr.slice(-4))}
 })
 field.defaultValue=rows[0].value
 const render=choice(trigger,'Pair with','Select the asset for your '+net.name+' pool. Creator rewards are paid in this asset.',rows,s=>{
 field.value=s;field.dispatchEvent(new Event('input',{bubbles:true}))
 })
 let current
 return async s=>{
 if(current===s)return
 current=s
 render(s)
 if(!Object.hasOwn(quotes,s)){
 note.textContent='The saved pair is no longer available. Choose another asset before reviewing your launch.'
 return
 }
 note.textContent='Creator rewards are paid in '+s+'.'
 const addr=quotes[s]
 if(!/^0x0+$/.test(addr)){
 const a=el('a','assetAddr',addr.slice(0,7)+'…'+addr.slice(-5))
 a.href=net.chain.blockExplorers.default.url+'/address/'+addr;a.target='_blank';a.rel='noopener'
 note.append(' ',a)
 }
 if(s!==net.unit&&net.chain.id!==5042)note.append(' First buys require a native pair.')
 if(net.key==='base'&&!['ETH','USDC'].includes(s)){
 const state=el('span','pairStatus','Checking registration…');note.append(state)
 try{await check(s);state.textContent='✓ Registered with Clanker V5'}
 catch{state.textContent='Registration unconfirmed. Review will recheck.'}
 }
 }
}
