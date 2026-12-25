import {solanaWallets,connectSolana} from './sol-wallet.js'
import {SolanaUnavailable} from './sol-rpc.js'
import {rewardPanel} from './reward-ui.js'
import {planMetadata,publishPlan,hostedMetadata} from './sol-metadata.js'
import {safeArt} from './launch-art.js'
import {assetLogo,previewPair,previewPairLabel} from './asset-ui.js'
import {icon} from './icons.js'
import {pickWallet} from './chooser.js'
import {publishMedia} from './logos.js'
import {removed} from './community.js'
import {showOverview,leaveOverview} from './market.js'
import {setTradingWallet} from './order.js'
import {SOL_TREASURY,checkQuote} from './fees.js'
import {chainLabel} from './chain-ui.js'
import {connectRPC,prepareSol,checkSigned,program,getLaunch,infoFor,feed,simulate} from './sol-protocol.js'
import {PublicKey} from '@solana/web3.js'
import {OnlinePumpSdk} from '@pump-fun/pump-sdk'
const $=s=>document.querySelector(s),form=$('#form'),modal=$('#modal'),content=$('#content')
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n}
const btn=(label,fn,cls)=>{const b=el('button',label,cls);b.type='button';b.onclick=fn;return b}
const a=(label,url)=>{const l=el('a',label,'link');l.href=url;l.rel='noopener noreferrer';l.target='_blank';return l}
const short=s=>s.slice(0,6)+'…'+s.slice(-4)
function metrics(obj){const box=el('div',null,'metrics');for(const [k,v] of Object.entries(obj)){const row=el('div'),val=el('strong',v)
 if(k==='Network')val.replaceChildren(chainLabel(v,'span'))
 if(k==='Pool'||k==='Curve')previewPairLabel(val,v)
 row.append(el('span',k),val);box.append(row)}return box}
function show(title,...nodes){content.replaceChildren(el('h2',title),...nodes);if(!modal.open)modal.showModal();modal.scrollTop=0}
let timer,active,provider,account,p,submitting=false,routeId=0
const message=e=>e?.code===4001||e?.cause?.code===4001?'Request declined in wallet.':String(e?.shortMessage||e?.message||'Could not reach Solana. Please try again.').slice(0,240)
function notify(s){const n=$('#alert');n.textContent=s;n.hidden=false;clearTimeout(timer);timer=setTimeout(()=>n.hidden=true,5200)}
function close(){if(!submitting){active?.abort();modal.close()}}
$('#modal .close').onclick=close;modal.oncancel=e=>{if(submitting)e.preventDefault();else active?.abort()}
function error(e){show('Check required',el('p',message(e),'error'),btn('Go back',close))}
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function save(key,data){try{localStorage.setItem(key,JSON.stringify(data))}catch{notify('Local storage blocked. Save your transaction hash separately.')}}
async function copy(value){try{await navigator.clipboard.writeText(value);if(modal.open)content.append(el('p','Copied.','ok'));else notify('Copied.')}catch{window.prompt('Copy this value',value)}}
const data=()=>Object.fromEntries(new FormData(form))
function validUrl(value,img=false){
 if(!value)return ''
 if(img&&/^ipfs:\/\/[a-zA-Z0-9]{32,}(\/[a-zA-Z0-9._/-]*)?$/.test(value))return 'https://ipfs.io/ipfs/'+value.slice(7)
 try{const u=new URL(value);if(u.protocol==='https:'&&!u.username&&!u.password)return u.href}catch{}
 throw Error('Use a valid HTTPS link or an IPFS logo URI.')
}
const img=$('#photo');img.referrerPolicy='no-referrer';img.onload=()=>img.hidden=false;img.onerror=()=>img.hidden=true
function image(){img.hidden=true;try{const url=validUrl(form.elements.image.value,true);if(url)img.src=url;else img.removeAttribute('src')}catch{img.removeAttribute('src')}}
function row(label,detail,...actions){const box=el('div',null,'row'),left=el('div');const open=actions.find(a=>a.tagName==='BUTTON'&&['Details','Open'].includes(a.textContent))
 const title=chainLabel(label,open?'button':'div')
 if(open){title.classList.add('ovOpen');title.type='button';title.onclick=()=>open.click()}
 left.append(title,el('span',detail));box.append(left,...actions);return box}
const draft='lift-draft:solana',sol=n=>(n/1e9).toLocaleString('en-US',{maximumFractionDigits:9})+' SOL'
const receipt=hash=>a('View transaction','https://solscan.io/tx/'+hash)
const openMint=mint=>{close();location.hash='token/'+mint}
const records=owner=>read('liftoff:solana:'+owner,[]).filter(t=>/^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(t.hash))
const remember=(owner,item)=>save('liftoff:solana:'+owner,[item,...records(owner).filter(t=>t.hash!==item.hash)])
const settings=$('.fields .panel:last-child')
settings.innerHTML='<h2>Solana launch settings</h2><fieldset class="solPair"><legend>Pair with</legend><div class="fixedPair"><span class="pickText"><b>SOL</b><small>Solana · Native asset</small></span></div><p>All Solana launches here pair with SOL on Pump.fun. Pump.fun sets the trading fees. No first buy or reserved allocation.</p></fieldset><div class="metaAuto"><b>Token details</b><span>Automatic</span></div><p>We create the file wallets use to display your logo, description and links. You can review it before publishing.</p><details id="customMeta"><summary>Custom metadata <small>Optional</small></summary><label>Metadata JSON link<input name="uri" maxlength="200" placeholder="https:// or ipfs://" autocomplete="off"></label><p>Only add a link if you host your own matching file. Clear it to use automatic metadata.</p></details>'
const customMeta=$('#customMeta')
const solPair=settings.querySelector('.fixedPair')
solPair.prepend(assetLogo('SOL'))
solPair.append(icon('check'))
const metadata=d=>{
 validUrl(d.image,true)
 for(const k of ['x','website','telegram'])validUrl(d[k])
 return {name:d.name.trim(),symbol:d.symbol,image:validUrl(d.image,true),description:d.description,twitter:d.x,website:d.website,telegram:d.telegram,showName:true}
}
const download=btn('Download metadata JSON',()=>{
 try{
 if(!form.elements.name.reportValidity()||!form.elements.symbol.reportValidity())return
 const file=new Blob([JSON.stringify(metadata(data()),null,2)],{type:'application/json'})
 const link=el('a');link.download=data().symbol+'.json';link.href=URL.createObjectURL(file);link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000)
 }catch(e){error(e)}
})
download.id='download';customMeta.append(download)
const clearLink=btn('Use automatic metadata',()=>{
 form.elements.uri.value='';paint();customMeta.open=false
},'plain')
customMeta.append(clearLink)
async function checkMetadata(d,signal){
 const expected=metadata(d)
 const res=await fetch(validUrl(d.uri,true),{signal:AbortSignal.any([signal,AbortSignal.timeout(12000)]),credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'})
 if(!res.ok||Number(res.headers.get('content-length'))>65536)throw Error('Use a publicly accessible JSON file under 64 KB.')
 const meta=await res.json()
 for(const k of Object.keys(expected)){
 if(k==='showName')continue
 if((meta[k]??'')!==expected[k])throw Error('Metadata mismatch for '+k+'. Update the file or clear the custom link to use automatic metadata.')
 }
}
form.elements.name.maxLength=32
previewPair($('#pair'),'SOL')
$('#taxLabel').textContent='Trading fees'
$('#tax').textContent='Set by Pump.fun'
$('#fee').textContent='$0.20'
$('#protocolFeeLabel').textContent='Protocol / rent / gas'
$('#protocolFee').textContent='At review'
$('.footnote').textContent='Pump.fun · Token-2022'
$('footer a').textContent='Pump program';$('footer a').href='https://solscan.io/account/'+program
$('#studio .title p').textContent='See launch receipts saved in this browser and check SOL creator rewards.'
const lookup=$('#lookup input')
lookup.placeholder='Paste a Solana mint or launch signature'
lookup.setAttribute('aria-label',lookup.placeholder)
lookup.pattern='[1-9A-HJ-NP-Za-km-z]{32,44}|[1-9A-HJ-NP-Za-km-z]{80,90}'
$('#lookup').onsubmit=e=>{e.preventDefault();openMint(lookup.value)}
$('#help').onclick=()=>show('Launch on Solana',el('p','Connect OKX Wallet, Phantom or Solflare on Solana mainnet. Review your token details and the SOL estimate. By default we publish the details when you confirm, before requesting a wallet signature. The review simulates creating a Token-2022 mint and a Pump.fun bonding curve.'),el('p','The wallet signs only after you confirm. BaseGoBrrr charges approximately $0.20 in SOL only when the launch succeeds. The fee is included atomically with the launch. Pump.fun manages trading fees; BaseGoBrrr takes no trading fee. Metadata at an HTTPS link may change.'),el('p','Network fees may apply even on failed transactions. Tokens can lose all value.','warning'),a('View Pump program',$('footer a').href))
function paint(){
 form.elements.symbol.value=form.elements.symbol.value.toUpperCase()
 const d=data()
 const hasLink=!!d.uri.trim()
 $('.metaAuto span').textContent=hasLink?'Custom link':'Automatic'
 clearLink.hidden=!hasLink
 if(hasLink)customMeta.open=true
 $('#letters').textContent=Array.from(d.symbol||d.name||'?')[0].toUpperCase()
 $('#coin').textContent=d.name.trim()||'Your token'
 $('#ticker').textContent='$'+(d.symbol||'TICKER')
 $('#bio').hidden=!d.description;$('#bio').textContent=d.description
 $('#count').textContent=d.description.length+' / 400'
 save(draft,d)
}
for(const [k,v] of Object.entries(read(draft,{})))if(form.elements.namedItem(k)&&typeof v==='string')form.elements.namedItem(k).value=v
// Links created by the old Publish button were persisted as manual input.
if(hostedMetadata(form.elements.uri.value))form.elements.uri.value=''
form.elements.image.onchange=image
form.oninput=paint;paint();image()
function clear(){form.reset();customMeta.open=false;paint();image();close()}
$('#clear').onclick=()=>show('Clear Solana draft?',el('p','Other networks keep their drafts.'),btn('Clear draft',clear))
let connection,connectedAt=0
async function getRPC(fresh=false){
 if(fresh||Date.now()-connectedAt>60000){
  connection=null
  connectedAt=Date.now()
 }
 const pending=connection??=connectRPC()
 try{
 const {rpc,state}=await pending
 if(pending===connection){
  $('#health').textContent='Solana mainnet verified · Confirm in your wallet after review.'
  $('#supply').textContent=(Number(state.tokenTotalSupply.toString())/1e6).toLocaleString('en-US')
 }
 return rpc
 }catch(e){
 if(pending===connection){
  connection=null;$('#supply').textContent='Unavailable'
  $('#health').replaceChildren(btn('Retry Solana connection',()=>getRPC(true).catch(error),'plain'))
 }
 throw e
 }
}
getRPC().catch(()=>{})
function reset(){
 provider?.removeListener?.('accountChanged',reset)
 provider?.removeListener?.('disconnect',reset)
 provider=account=null;$('#wallet span').innerHTML='Connect<span class="walletWord"> wallet</span>'
 close();if(location.hash==='#studio')studio()
}
async function attach(wallet,after){
 try{
 const owner=await connectSolana(wallet)
 reset();provider=wallet;account=owner
 provider.on?.('accountChanged',reset);provider.on?.('disconnect',reset)
 $('#wallet span').textContent=short(account)
 if(location.hash==='#studio')studio()
 after?.()
 }catch(e){error(e)}
}
function connect(after){
 const wallets=solanaWallets(window)
 if(!wallets.length)return show('Connect a Solana wallet',el('p','Open this site in OKX Wallet, Phantom or Solflare, or install the browser extension and reload. Select Solana mainnet. Never share a seed phrase.'),btn('Copy site link',()=>copy(location.href)))
 pickWallet(wallets,'Solana',w=>attach(w,after))
}
setTradingWallet({connect,disconnect:reset,current:()=>account&&provider?{owner:account,provider}:null})
$('#wallet').onclick=()=>account?show('Solana wallet',el('code',account),btn('Copy address',()=>copy(account)),btn('Disconnect from BaseGoBrrr',reset)):connect()
function requireOwner(owner){
 if(owner!==account||provider?.publicKey?.toBase58()!==owner)throw Error('Reconnect your original Solana wallet and review again.')
}
form.onsubmit=async e=>{
 e.preventDefault()
 if(submitting)return
 if(!account)return connect(()=>form.requestSubmit())
 const owner=account,d=data(),pending=records(owner).find(t=>t.pending)
 if(pending)return show('Check your previous launch',receipt(pending.hash),btn('Check receipt',()=>resolve(owner,pending)),btn('Review pending record',()=>archive(owner,pending)))
 active=new AbortController()
 const {signal}=active
 try{
 show('Checking Solana launch',el('p','Checking your metadata and simulating the launch. No funds have moved.'),btn('Cancel',close))
 const plan=await planMetadata(metadata(d),d.uri)
 d.uri=plan.uri
 if(!plan.auto)await checkMetadata(d,signal)
 if(signal.aborted)return
 const rpc=await getRPC(true)
 if(signal.aborted)return
 requireOwner(owner)
 const built=await prepareSol(d,owner,rpc,signal)
 if(signal.aborted)return
 requireOwner(owner)
 show('Launch '+d.name+'?',metrics({'Network':'Solana mainnet','Curve':d.symbol+' / SOL','Supply':$('#supply').textContent,'First buy':'None','BaseGoBrrr fee':'≈ '+sol(Number(built.quote.amount))+' ($0.20)','Network fee':sol(built.fee),'Protocol / rent estimate':sol(built.cost-built.fee-Number(built.quote.amount)),'Est. total incl. platform fee':sol(built.cost)}),el('p','Platform fee recipient · '+built.quote.source),el('code',SOL_TREASURY),el('p','Creator and payer'),el('code',owner),el('p','Expected mint'),el('code',built.mint),...reviewMetadata(plan),el('p','Pump.fun sets trading fees. A signed launch is irreversible and network fees may apply even if it fails.','warning'),btn(plan.auto?'Publish & continue to wallet':'Confirm in wallet',()=>send(owner,d,built,rpc,plan),'primary'))
 }catch(e){
 if(signal.aborted)return
 if(e instanceof SolanaUnavailable||e.message?.includes('Solana could not complete')){
  connection=null
  show('Solana connection interrupted',el('p',message(e),'error'),el('p','Your draft is safe. No launch or payment was sent.'),btn('Retry review',()=>{close();form.requestSubmit()},'primary'),btn('Back to draft',close))
 }else error(e)
 }
}
function reviewMetadata(plan){
 if(!plan.auto)return [el('p','Your metadata link'),a('View metadata',validUrl(plan.uri,true))]
 const details=el('details')
 details.append(el('summary','Preview public token details'),el('code',JSON.stringify(JSON.parse(plan.body),null,2),'jsonPreview'))
 return [details,el('p','Continuing publishes this file before your wallet opens. It stays public even if you cancel the transaction.')]
}
async function send(owner,d,built,rpc,plan){
 if(submitting)return
 let item
 try{
 submitting=true;$('#modal .close').disabled=true
 show('Checking transaction',el('p','Verifying the SOL cost before requesting a signature.'))
 requireOwner(owner);checkQuote(built.quote)
 const [height,balance,post]=await Promise.all([rpc.getBlockHeight(),rpc.getBalance(new PublicKey(owner)),simulate(rpc,built.tx,owner)])
 if(height+12>=built.lastValidBlockHeight||balance-post!==built.cost)throw Error('Estimate changed or expired. Review again.')
 requireOwner(owner);checkQuote(built.quote)
 const current=await planMetadata(metadata(data()),data().uri)
 if(current.body!==plan.body||current.uri!==plan.uri||current.auto!==plan.auto)throw Error('Token details changed. Review again.')
 if(plan.auto){
  show('Publishing token details',el('p','Saving and verifying the public file before signing.'))
  await publishPlan(plan,publishMedia)
 }else await checkMetadata(d,active.signal)
 if(await rpc.getBlockHeight()+12>=built.lastValidBlockHeight)throw Error('Launch estimate expired. Review again.')
 requireOwner(owner);checkQuote(built.quote)
 show('Confirm in your wallet',el('p','Check the SOL cost, the $0.20 platform fee and Pump.fun program address. Both launch and platform fee succeed together.'),el('code',program))
 const signed=await provider.signTransaction(built.tx)
 requireOwner(owner)
 checkQuote(built.quote)
 const hash=checkSigned(signed,built)
 item={hash,name:d.name,expected:built.mint,pending:true,image:safeArt(metadata(d).image)}
 remember(owner,item)
 const sent=await rpc.sendRawTransaction(signed.serialize(),{skipPreflight:false,preflightCommitment:'confirmed',maxRetries:2})
 if(sent!==hash)throw Error('Signature mismatch. Check your wallet.')
 show('Submitted to Solana',receipt(hash),el('p','Waiting for confirmation. Do not submit twice.'))
 await resolve(owner,item,true)
 }catch(e){if(item)show('Check wallet activity',receipt(item.hash),el('p','Submission is uncertain. Check My launches before retrying.','warning'));else error(e)}
 finally{submitting=false;$('#modal .close').disabled=false}
}
async function resolve(owner,item,wait=false){
 try{
 const rpc=await getRPC()
 let status
 for(let i=0;i<(wait?12:1);i++){
 status=(await rpc.getSignatureStatuses([item.hash],{searchTransactionHistory:true})).value[0]
 if(status?.err||['confirmed','finalized'].includes(status?.confirmationStatus))break
 if(wait)await new Promise(r=>setTimeout(r,1800))
 }
 if(status?.err){remember(owner,{...item,pending:false,failed:true});throw Error('Launch failed. Check the Solana receipt.')}
 if(!['confirmed','finalized'].includes(status?.confirmationStatus))throw Error('Confirmation is pending. Check My launches before trying again.')
 const mint=await getLaunch(rpc,item.hash)
 if(item.expected!==mint.toBase58())throw Error('The confirmed mint does not match your review.')
 remember(owner,{...item,pending:false,mint:item.expected})
 if(wait&&account===owner&&data().name===item.name)clear()
 show('Launch confirmed',el('p',item.name+' is on Solana.','ok'),el('code',item.expected),receipt(item.hash),btn('Open token',()=>openMint(item.expected),'primary'))
 }catch(e){show('Check transaction',el('p',message(e)),receipt(item.hash))}
 if(location.hash==='#studio')studio()
}
function archive(owner,item){
 const input=el('input');input.placeholder='Paste the transaction signature'
 show('Archive pending launch?',el('p','Only archive after you verify the transaction failed or expired. Archiving cannot cancel a launch. A duplicate can cost SOL.','warning'),receipt(item.hash),el('code',item.hash),input,btn('Archive after checking',()=>{if(input.value.trim()!==item.hash)return input.focus();remember(owner,{...item,pending:false,archived:true});close();studio()}))
}
async function solArt(info){
 if(!hostedMetadata(info.uri))return ''
 try{
 const res=await fetch(info.uri,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(6000)})
 if(!res.ok)return ''
 const meta=await res.json()
 return meta.symbol===info.symbol&&meta.name===info.name?safeArt(meta.image):''
 }catch{return ''}
}
function markRow(line,url){
 const title=line.querySelector('.ovOpen')
 if(title&&safeArt(url)){
 const mark=el('img',null,'launchThumb')
 mark.width=mark.height=34;mark.alt='';mark.referrerPolicy='no-referrer'
 mark.onload=()=>title.prepend(mark);mark.src=url
 }
 return line
}
async function explore(id,before){
 const box=$('#feed'),status=el('p','Reading Solana launches…')
 if(!before)box.replaceChildren(el('h2','Latest launches'))
 box.append(status)
 try{
 const rpc=await getRPC(),list=await feed(rpc,before)
 if(id!==routeId)return
 status.remove()
 if(!list.length)box.append(el('p','No successful launches in this group.'))
 const rows=list.map(t=>{
 const line=row(short(t.signature),t.blockTime?new Date(t.blockTime*1000).toLocaleString():'Solana',receipt(t.signature),btn('Details',()=>openMint(t.signature)))
 box.append(line);return line
 })
 if(list.length){const more=btn('Older launches',()=>{more.remove();explore(id,list.at(-1).signature)});more.style.marginTop='18px';box.append(more)}
 for(let i=0;i<list.length;i++){
 if(routeId!==id)return
 try{
 const mint=await getLaunch(rpc,list[i].signature)
 const info=await infoFor(rpc,mint)
 if(removed({network:'solana',addr:info.mint})){rows[i].remove();continue}
 const line=row(info.name+' · $'+info.symbol,short(info.mint),receipt(list[i].signature),btn('Details',()=>openMint(info.mint)))
 rows[i].replaceWith(line);solArt(info).then(url=>markRow(line,url))
 }catch{}
 }
 }catch(e){status.replaceChildren(btn('Retry Solana launches',()=>{status.remove();explore(id,before)}))}
}
async function details(value,id){
 const box=$('#record')
 box.replaceChildren(el('p','Verifying Pump.fun launch…'))
 try{
 const rpc=await getRPC(),mint=value.length>44?await getLaunch(rpc,value):new PublicKey(value)
 const info=await infoFor(rpc,mint)
 if(routeId!==id)return
 showOverview({addr:info.mint,...info,art:solArt(info),protocol:'Pump.fun',curve:info.complete?'Complete':'Active',receipt:value.length>44?receipt(value):null})
 }catch(e){if(id===routeId)box.replaceChildren(el('h2','Could not verify this launch'),el('p',message(e)),btn('Back to launch feed',()=>location.hash='explore'))}
}
async function studio(){
 const owner=account,h=$('#history'),r=$('#rewards')
 h.replaceChildren(el('h2','Solana launches'));r.replaceChildren()
 const readReward=rewardPanel(r,{owner,connect:()=>connect(),precision:()=>9,
  note:'Combined SOL rewards from Pump.fun and PumpSwap. Claim through Pump.fun.',
  load:async()=>{
   const sdk=new OnlinePumpSdk(await getRPC())
   const balance=await sdk.getCreatorVaultBalanceBothPrograms(new PublicKey(owner))
   return BigInt(balance.toString())
  }
 })
 readReward('SOL')
 if(!owner)return h.append(el('p','Connect a wallet to see your saved receipts.'),btn('Connect wallet',()=>connect()))
 const items=records(owner)
 if(!items.length)h.append(el('p','No Solana receipts saved for this wallet.'))
 for(const item of items)h.append(markRow(row(item.name,item.mint?short(item.mint):item.archived?'Archived':item.failed?'Failed':'Pending',receipt(item.hash),...(item.failed?[]:[btn(item.mint?'Open':'Check',()=>item.mint?openMint(item.mint):resolve(owner,item))])),item.image))
}
function route(){
 const [key,value]=location.hash.slice(1).split('/'),page=key==='coin'?'token':['home','create','explore','studio','token','rules'].includes(key)?key:'home'
 routeId++
 leaveOverview(page)
 for(const s of document.querySelectorAll('main>section'))s.hidden=s.id!==page
 for(const l of document.querySelectorAll('nav a'))l.classList.toggle('on',l.hash==='#'+(key==='coin'?'home':page==='token'?'explore':page))
 window.scrollTo(0,0)
 if(page==='studio')studio()
 if(page==='explore')explore(routeId)
 if(key==='coin')showOverview()
 else if(page==='token')details(value,routeId)
}
window.addEventListener('hashchange',route);route()
