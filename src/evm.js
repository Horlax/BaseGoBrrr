import {reviewActions,displayAmount} from './review-actions.js'
import {rewardPanel} from './reward-ui.js'
import {checkRouter,router,simulatePaid} from './paid-launch.js'
import {launchArt} from './launch-art.js'
import {baseCost,eth} from './base-cost.js'
import {platformShare,tradeSplit,basePercent} from './revenue.js'
import {walletOptions,WalletCheckError} from './wallet-check.js'
import {planner} from './reserve.js'
import {assetLogo,stockLogo,previewPair,previewPairLabel} from './asset-ui.js'
import {assetPicker,choice,pickWallet,stockRewardButton} from './chooser.js'
import {isStock} from './pairs.js'
import {bindPolicy} from './rules.js'
import {removed} from './community.js'
import {teamForm,rewards,opening} from './team.js'
import {showOverview,leaveOverview} from './market.js'
import {setTradingWallet} from './order.js'
import {quoteFee,EVM_TREASURY,checkQuote} from './fees.js'
import {directLaunch,checkLaunchWallet,directRequest,launchCalls,batchResult} from './evm-fees.js'
import {chainLabel} from './chain-ui.js'
import {checkQuoteToken,rewardTokens,decimals,policy,config,prepare,addresses,factory,quotes,rpc,sdk,launchLog,identity,recent} from './protocol.js'
import {getAddress,isAddress,isAddressEqual,formatEther,formatUnits,createWalletClient,custom,encodeFunctionData} from 'viem'
import {chain,key,name as network,unit} from './networks.js'
import {withBaseAttribution} from './builder-code.js'
const direct=directLaunch(chain.id)
const explorer=chain.blockExplorers.default.url
const draftKey=key==='base'?'lift-draft':'lift-draft:'+key
const canBuy=pair=>pair===unit&&chain.id!==5042
const $=s=>document.querySelector(s),form=$('#form'),modal=$('#modal'),content=$('#content')
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n}
const btn=(label,fn,cls)=>{const b=el('button',label,cls);b.type='button';b.onclick=fn;return b}
const a=(label,url)=>{const l=el('a',label,'link');l.href=url;l.rel='noopener noreferrer';l.target='_blank';return l}
const short=s=>s.slice(0,6)+'…'+s.slice(-4),eq=(s,t)=>!!s&&!!t&&s.toLowerCase()===t.toLowerCase()
const showPair=assetPicker($('#pairControl'),quotes,checkQuoteToken)
$('#fee').textContent=direct?'$0':'$0.20'
if(direct)$('#team p').textContent='Split the creators’ '+(100-basePercent)+'% of post-Clanker rewards with up to six other wallets. Leave this empty to keep the whole creator portion.'
$('#firstLabel').textContent='First buy in '+unit
if(!direct)$('#initial p').textContent='Leave blank for a standard launch. An optional first buy needs a wallet with atomic batch support and uses 1% slippage protection.'
$('footer a').href=explorer+'/address/'+factory
if(key!=='base')$('.footnote').textContent='Powered by Clanker V5'
const receiptLink=hash=>a('View transaction',explorer+'/tx/'+hash)
function metrics(obj){const box=el('div',null,'metrics');for(const [k,v] of Object.entries(obj)){const row=el('div'),val=el('strong',v)
 if(k==='Network')val.replaceChildren(chainLabel(v,'span'))
 if(k==='Pool'||k==='Curve')previewPairLabel(val,v)
 row.append(el('span',k),val);box.append(row)}return box}
function show(title,...nodes){content.replaceChildren(el('h2',title),...nodes);if(!modal.open)modal.showModal();modal.scrollTop=0}
let timer,active,provider,account,p,submitting=false,routeId=0
const message=e=>e?.code===4001||e?.cause?.code===4001?'Request declined in wallet.':String(e?.shortMessage||e?.message||'Could not reach '+network+'. Please try again.').slice(0,240)
function notify(s){const n=$('#alert');n.textContent=s;n.hidden=false;clearTimeout(timer);timer=setTimeout(()=>n.hidden=true,5200)}
function close(){if(!submitting){active?.abort();modal.close()}}
$('#modal .close').onclick=close;modal.oncancel=e=>{if(submitting)e.preventDefault();else active?.abort()}
function error(e){
 if(e instanceof WalletCheckError){
  show('Wallet check · '+network,el('p',message(e),'error'),el('code',e.codeLabel),
   btn('Check again',checkWallet),btn('Choose wallet',()=>{close();connect(checkWallet)}),btn('Go back',close,'plain'))
  return
 }
 show('Check required',el('p',message(e),'error'),btn('Go back',close))}
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function save(key,data){try{localStorage.setItem(key,JSON.stringify(data))}catch{notify('Local storage blocked. Save your transaction hash separately.')}}
const providers=new Map()
window.addEventListener('eip6963:announceProvider',({detail})=>{if(detail?.provider?.request)providers.set(detail.provider,String(detail.info.name).slice(0,55))})
window.dispatchEvent(new Event('eip6963:requestProvider'))
function resetAccount(list=[]){
 const next=list[0]&&isAddress(list[0])?getAddress(list[0]):null
 if(next!==account&&!submitting)close()
 account=next;window.dispatchEvent(new Event('walletchange'));if(account)$('#wallet span').textContent=short(account);else $('#wallet span').innerHTML='Connect<span class="walletWord"> wallet</span>'
 if(location.hash==='#studio')studio()
}
function networkChanged(){if(!submitting&&modal.open)close()}
function detach(){provider?.removeListener?.('accountsChanged',resetAccount);provider?.removeListener?.('chainChanged',networkChanged);provider=null;resetAccount()}
async function attach(wallet,after){
 try{const accounts=await wallet.request({method:'eth_requestAccounts'});if(!accounts.length)throw Error('Unlock your wallet to continue.')
 detach();provider=wallet;provider.on?.('accountsChanged',resetAccount);provider.on?.('chainChanged',networkChanged);resetAccount(accounts);close();if(after)after()}catch(e){error(e)}
}
function connect(after){
 const options=walletOptions(providers,window)
 if(!options.length)return show('Connect wallet',el('p','Open this site in a wallet browser or install a browser wallet such as MetaMask or Coinbase Wallet. Then reload this page. BaseGoBrrr will never ask for a seed phrase.'),btn('Copy site link',()=>copy(location.href)))
 pickWallet(options,network,wallet=>attach(wallet,after))
}
setTradingWallet({connect,disconnect:detach,current:()=>account&&provider?{owner:account,provider}:null})
$('#wallet').onclick=()=>account?show('Connected wallet',el('code',account),btn('Copy address',()=>copy(account)),btn('Disconnect from BaseGoBrrr',detach)):connect()
async function ensureNetwork(owner,switchAllowed){
 if(!eq(owner,account)||!provider)throw Error('Reconnect the original wallet.')
 const req=(method,params=[])=>provider.request({method,params})
 if(Number(await req('eth_chainId'))!==chain.id&&switchAllowed){
 const chainId='0x'+chain.id.toString(16)
 try{await req('wallet_switchEthereumChain',[{chainId}])}catch(e){
 if(e.code!==4902)throw e
 await req('wallet_addEthereumChain',[{chainId,chainName:network,nativeCurrency:chain.nativeCurrency,rpcUrls:chain.rpcUrls.default.http,blockExplorerUrls:[explorer]}])
 }
 }
 if(Number(await req('eth_chainId'))!==chain.id||!eq((await req('eth_accounts'))[0],owner))throw Error('Select '+network+' mainnet and the original wallet, then review again.')
}
async function copy(value){try{await navigator.clipboard.writeText(value);if(modal.open)content.append(el('p','Copied.','ok'));else notify('Copied.')}catch{window.prompt('Copy this value',value)}}
teamForm(form,read(draftKey,{}))
const data=()=>Object.fromEntries(new FormData(form))
const setField=name=>value=>{
 const field=form.elements.namedItem(name);field.value=value
 field.dispatchEvent(new Event('input',{bubbles:true}))
}
const revenueText='After Clanker’s cut, creators receive '+(100-basePercent)+'% and BaseGoBrrr receives '+basePercent+'% of trading rewards. This split is fixed at launch and adds no extra tax.'
if(direct){
 const box=el('fieldset')
 box.append(el('legend','Trading reward split'),el('p',revenueText))
 $('#rates').closest('fieldset').after(box)
}
const showTax=choice($('#rates'),'Buy and sell tax','The same rate applies to both sides of a regular trade.',()=>[1,2,3,4,5].map(rate=>{
 const parts=p&&tradeSplit(rate,p.rules,platformShare(chain.id))
 const note=parts?parts.creator+'% to creators · '+parts.protocol+'% to Clanker'+(parts.platform?' · '+parts.platform+'% to BaseGoBrrr':''):'Applies to buys and sells'
 return {value:String(rate),label:rate+'%',icon:'chart-no-axes-column',note,caption:note}
}),setField('tax'))
const showProtection=choice($('#protectChoice'),'Opening protection','Choose how the fees work immediately after launch.',()=>[
 {value:'on',label:'On',caption:'Discourage early sniping',icon:'zap',note:p?opening(p.rules):'Start at a higher fee, then return to the regular rate.'},
 {value:'off',label:'Off',caption:'Regular tax from launch',icon:'activity',note:'Charge the regular buy and sell tax from the first trade.'}
],setField('protection'))
function validUrl(value,img=false){
 if(!value)return ''
 if(img&&/^ipfs:\/\/[a-zA-Z0-9]{32,}(\/[a-zA-Z0-9._/-]*)?$/.test(value))return 'https://ipfs.io/ipfs/'+value.slice(7)
 try{const u=new URL(value);if(u.protocol==='https:'&&!u.username&&!u.password)return u.href}catch{}
 throw Error('Use a valid HTTPS link or an IPFS logo URI.')
}
function paint(){
 form.elements.symbol.value=form.elements.symbol.value.toUpperCase()
 const d=data()
 showPair(d.pair);showTax(d.tax);showProtection(d.protection)
 $('#initial').hidden=form.elements.buy.disabled=!canBuy(d.pair)
 $('#coin').textContent=d.name.trim()||'Your token';$('#ticker').textContent='$'+(d.symbol||'TICKER')
 $('#bio').textContent=d.description;$('#bio').hidden=!d.description;$('#count').textContent=d.description.length+' / 400'
 previewPair($('#pair'),Object.hasOwn(quotes,d.pair)?d.pair:'');$('#tax').textContent=d.tax+'% / '+d.tax+'%'
 $('#letters').textContent=Array.from(d.symbol||d.name||'?')[0].toUpperCase()
 const breakdown=$('#teamBalance')
 try{
 const slots=rewards(d,account)
 breakdown.textContent='Your share · '+slots[0].bps/100+'% of creator rewards'
 breakdown.className='ok'
 }catch(e){breakdown.textContent=e.message;breakdown.className='error'}
 $('#opening').textContent=d.protection==='on'?opening(p?.rules)+'. The extra fee goes to the protocol. A first buy in the launch transaction is exempt.':'Normal trading tax applies immediately.'
 if(p){
 const r=tradeSplit(+d.tax,p.rules,platformShare(chain.id))
 $('#split').textContent='Regular trades · '+r.creator+'% to creators, '+r.protocol+'% to Clanker and '+r.platform+'% to BaseGoBrrr.'
 $('#supply').textContent=Number(formatEther(p.supply)).toLocaleString('en-US')
 $('#protocolFee').textContent=formatEther(p.fee)+' '+unit+(direct?'':' + gas')
 }
}
const img=$('#photo');img.referrerPolicy='no-referrer';img.onload=()=>img.hidden=false;img.onerror=()=>img.hidden=true
function image(){img.hidden=true;try{const url=validUrl(form.elements.image.value,true);if(url)img.src=url;else img.removeAttribute('src')}catch{img.removeAttribute('src')}}
form.elements.image.onchange=image
form.oninput=()=>{if(!canBuy(form.elements.pair.value))form.elements.buy.value='';paint();save(draftKey,data())}
function clearDraft(){form.reset();form.elements.protection.value='on';form.elements.tax.value='1';form.elements.pair.value=Object.keys(quotes)[0];form.elements.buy.disabled=false;save(draftKey,{});paint();image()}
$('#clear').onclick=()=>show('Clear draft?',el('p','This only removes the form saved in this browser.'),btn('Clear draft',()=>{clearDraft();close()}))
for(const [key,val] of Object.entries(read(draftKey,{}))){
 const input=form.elements.namedItem(key)
 if(!input||typeof val!=='string')continue
 if(key==='protection'&&!['on','off'].includes(val)||key==='tax'&&!/^[1-5]$/.test(val))continue
 input.value=key==='pair'&&!Object.hasOwn(quotes,val)?'':val
}
if(!canBuy(form.elements.pair.value))form.elements.buy.value=''
paint();image()
async function health(){
 try{p=await policy();bindPolicy(p.rules);paint();$('#health').textContent=direct?'Review is free. Launching requires ETH on Base for network gas.':'You’ll confirm in your wallet.'}catch{$('#health').replaceChildren(btn('Retry '+network+' connection',health,'plain'));$('#supply').textContent=$('#protocolFee').textContent='Unavailable'}
}
health()
$('#help').onclick=()=>show('How launches work',el('p',direct?'Base uses a single Clanker V5 transaction. BaseGoBrrr charges no launch fee. Network gas, any factory fee and optional first buy are separate. '+revenueText:'One wallet transaction launches your token through Clanker V5 on '+network+' and pays the $0.20 equivalent only if it succeeds. Multicall3 combines the calls. Your wallet keeps creator rights. An optional first buy requires wallet batching instead.'),el('p','The full supply goes into permanent liquidity. No tokens are reserved for you. This launch format has fixed metadata and optional opening protection.'),el('p','Recipients claim their trading rewards from My launches. Your draft and receipts stay in this browser. Anyone can view on-chain data.'),el('p','Token prices can fall to zero. Signing a mainnet transaction can cost real '+unit+', even if the transaction fails.','warning'),a('Inspect V5 factory',explorer+'/address/'+factory))
const historyKey=owner=>'liftoff:'+(key==='base'?'':chain.id+':')+owner.toLowerCase()
const recordId=item=>item.batchId||item.hash
function records(owner){return read(historyKey(owner),[]).filter(r=>typeof r.batchId==='string'&&r.batchId.length>0||/^0x[0-9a-f]{64}$/i.test(r.hash))}
function remember(owner,item){save(historyKey(owner),[item,...records(owner).filter(t=>recordId(t)!==recordId(item))])}
const recordLink=item=>item.hash?receiptLink(item.hash):el('code','Batch ID: '+item.batchId)
const checkRecord=(owner,item)=>item.batchId&&!item.hash?resolveBatch(owner,item):resolveReceipt(owner,item)
const walletFor=owner=>createWalletClient({account:owner,chain,transport:custom(provider,{retryCount:0})})
function buyUnavailable(err){
 if(!(err instanceof WalletCheckError)||['NETWORK','ACCESS','DISCONNECTED'].includes(err.codeLabel))throw err
 show('First buy needs wallet support',
  el('p','This wallet could not confirm support for a first buy on '+network+'. You can launch without buying tokens. The $0.20 launch fee and network gas still apply.'),
  el('p','Nothing was submitted. Removing the first buy opens a new review.'),
  btn('Review without first buy',()=>{close();setField('buy')('');form.requestSubmit()},'primary'),
  btn('Choose another wallet',()=>{close();connect(()=>form.requestSubmit())}),btn('Back to draft',close,'plain'))
}
async function checkWallet(){
 if(submitting)return
 if(!account)return connect(checkWallet)
 const owner=account,source=provider
 const current=active=new AbortController()
 const stillHere=()=>active===current&&!current.signal.aborted&&source===provider&&owner===account&&modal.open
 show('Checking wallet',el('p',direct?'Checking the selected Base account. No signature or payment needed.':'Checking your account and the launch router on '+network+'. No payment or signature is needed.'),btn('Cancel',close))
 try{
  const chainId=Number(await source.request({method:'eth_chainId'}))
  if(!stillHere())return
  if(chainId!==chain.id)throw new WalletCheckError('NETWORK','Select '+network+' in your wallet, then check again.')
  await ensureNetwork(owner,false)
  if(!direct)await checkRouter(rpc)
  if(!stillHere())return
  show('Connected to '+network,el('p',network+' · '+short(owner)),
   el('p',direct?'Base uses one standard transaction with no platform fee. Gas and optional purchases still cost ETH.':'A standard launch uses one wallet transaction. The $0.20 fee is included only if the launch succeeds. Network gas is separate.'),
   ...(!direct&&canBuy(form.elements.pair.value)?[el('p','Leave the first buy blank to launch without wallet batching.')]:[]),
   el('p','Nothing was submitted. Review launch checks the actual transaction.'),btn('Back to draft',close,'primary'))
 }catch(e){if(stillHere())error(e)}
}
const testWallet=btn('Check wallet compatibility',checkWallet,'walletCheck')
testWallet.id='walletCheck'
if(direct){
 const row=el('div')
 row.append(el('span','Base network gas'),el('strong','ETH · estimated in review'))
 $('#protocolFee').parentElement.after(row)
}
$('#review').before(testWallet)
const amount=(v,up=true)=>displayAmount(v,chain.nativeCurrency.decimals,unit,up)
function budgetRows(box,owner,balance,charges,total,partial=false){
 const missing=total>balance?total-balance:0n
 const values={'Available':balance,...charges,'Estimated total':total,...(missing?{'Estimated shortfall':missing}:{})}
 const rows={'Wallet':short(owner)},exact={}
 for(const [label,v] of Object.entries(values)){
  const prefix=partial&&label.startsWith('Estimated')?'At least ':''
  rows[label]=prefix+amount(v,label!=='Available')
  exact[label]=prefix+formatUnits(v,chain.nativeCurrency.decimals)+' '+unit
 }
 if(direct)rows['Platform launch fee']='$0'
 const details=el('details',null,'exactAmounts')
 details.append(el('summary','Exact amounts'),metrics(exact))
 box.append(el('h3',missing?'More '+unit+' needed on '+network:'Estimated cost on '+network),metrics(rows),details)
}
function costPanel(cost,owner){
 const box=el('div',null,'baseBudget')
 budgetRows(box,owner,cost.balance,{'Platform launch fee':0n,'First buy + factory':cost.value,'Network estimate':cost.network},cost.total,cost.partial)
 const details=el('details')
 details.append(el('summary','Network fee breakdown'),metrics({'Base execution':eth(cost.execution),'Ethereum data':eth(cost.data),'Operator fee':eth(cost.operator)}))
 box.append(details)
 if(cost.partial)box.append(el('p','One or more network charges are unavailable and excluded from this estimate. The final cost can be higher.','warning'))
 if(cost.shortfall>0n){
  box.append(el('p','Nothing was sent. This review is free. Launching uses ETH on Base for network costs. ETH on other networks and wrapped ETH do not count toward this balance.'))
 }else box.append(el('p','Network fees change. Check the final cost in your wallet before signing.'))
 return box
}
form.onsubmit=e=>{e.preventDefault();reviewLaunch()}
async function reviewLaunch(automatic=false){
 if(submitting||automatic&&!account)return
 const d=data()
 active?.abort();active=null
 try{
 validUrl(d.image,true);for(const k of ['website','x','telegram'])validUrl(d[k])
 if(!Object.hasOwn(quotes,d.pair))throw Error('Choose an available trading pair before reviewing.')
 if(!account)return connect(()=>form.requestSubmit())
 const owner=account
 const launchConfig=config(d,owner)
 for(const row of document.querySelectorAll('.teamLine:not([hidden])'))if(!row.querySelector('input').value.trim())throw Error('Fill in or remove empty wallet rows.')
 const pending=records(owner).find(r=>r.pending)
 if(pending)return show('Check your previous launch',el('p','Confirm the status before you launch again.'),recordLink(pending),btn('Check receipt',()=>checkRecord(owner,pending)),btn('Review pending record',()=>managePending(owner,pending)))
 await ensureNetwork(owner,!automatic)
 active=new AbortController();const signal=active.signal
 show('Checking launch',el('p','Checking the pool, token address and transaction against '+network+' mainnet. No funds have moved.'),btn('Cancel',close))
 const wallet=walletFor(owner)
 let mode
 try{mode=await checkLaunchWallet(wallet,owner,chain.id,!!launchConfig.devBuy)}
 catch(err){if(signal.aborted)return;return buyUnavailable(err)}
 if(signal.aborted)return
 const routed=mode==='routed'
 const tx=await prepare(d,owner,signal,routed)
 if(signal.aborted)return
 const quote=await quoteFee(key,chain.nativeCurrency.decimals,signal)
 if(signal.aborted)return
 p=tx.p;bindPolicy(p.rules);paint()
 const cost=direct?await baseCost(rpc,tx.request):null
 let paidGas,paidBalance
 if(routed){
  const preview=await simulatePaid(rpc,tx,owner,quote,true)
  paidGas=preview.fee;paidBalance=preview.balance
 }else if(!direct){
  paidGas=await rpc.estimateContractGas(tx.request)*await rpc.getGasPrice()
  paidBalance=await rpc.getBalance({address:owner})
 }
 if(signal.aborted)return
 await ensureNetwork(owner,false)
 if(signal.aborted)return
 const share=platformShare(chain.id)
 const {creator,protocol,platform}=tradeSplit(+d.tax,p.rules,share)
 const slots=rewards(d,owner)
 const info=metrics({'Network':network+' mainnet','Pool':d.symbol+' / '+d.pair,'Supply':$('#supply').textContent,'Buy / sell tax':d.tax+'% / '+d.tax+'%','Opening protection':d.protection==='on'?opening(p.rules):'Off','Clanker per regular trade':protocol+'%','Creators per regular trade':creator+'%','BaseGoBrrr per regular trade':platform+'%','BaseGoBrrr launch fee':direct?'$0':'≈ '+formatUnits(quote.amount,chain.nativeCurrency.decimals)+' '+unit+' ($0.20)','Factory fee':formatEther(p.fee)+' '+unit,'First buy':(d.buy||'0')+' '+unit,[direct||routed?'Transaction value':'Combined call value']:formatUnits(tx.request.value+quote.amount,chain.nativeCurrency.decimals)+' '+unit})
 const terms=direct
  ?[el('p','One Base transaction. No launch fee transfer. '+revenueText),el('p','BaseGoBrrr trading rewards recipient'),el('code',EVM_TREASURY)]
  :[el('p','Platform fee recipient · '+quote.source),el('code',EVM_TREASURY),...(routed?[el('p','One transaction through Multicall3. The platform fee and launch succeed or revert together. Your wallet keeps creator rights.'),a('Inspect Multicall3',explorer+'/address/'+router)]:[el('p','Your wallet must approve the launch with first buy and fee together.')])]
 const required=cost?cost.total:tx.request.value+quote.amount+paidGas
 const balance=cost?cost.balance:paidBalance
 const box=cost?costPanel(cost,owner):el('div',null,'baseBudget')
 if(!cost){
  budgetRows(box,owner,balance,{'Platform fee':quote.amount,'First buy + factory':tx.request.value,[routed?'Estimated gas':'Est. factory gas']:paidGas},required)
  box.append(el('p','Gas can change. '+(routed?'Check your wallet for final costs.':'Wallet batch overhead is extra.')))
  if(balance<required)box.append(el('p','Nothing was sent. Only native '+unit+' on '+network+' counts toward this balance.'))
 }
 box.append(el('p','Refreshing an estimate can change the expected token address.'))
 const actions=reviewActions({
  balance,required,unit,network,decimals:chain.nativeCurrency.decimals,signal,
  current:()=>modal.open&&actions.isConnected&&account===owner&&!submitting,
  readBalance:()=>rpc.getBalance({address:owner}),
  onConfirm:()=>sendLaunch(owner,tx,quote,d.name,required),
  refresh:automatic=>{
   close()
   if(automatic&&JSON.stringify(data())===JSON.stringify(d)&&form.checkValidity())reviewLaunch(true)
   else if(!automatic)form.requestSubmit()
  },back:close
 })
 show('Review '+d.name,box,info,el('p','Quote asset · '+d.pair),...(quotes[d.pair].match(/^0x0+$/)?[]:[el('code',quotes[d.pair])]),...[d.image,d.description,d.website,d.x,d.telegram].filter(Boolean).map(text=>el('p',text)),...terms,...slots.flatMap((slot,i)=>[el('p',(i?'Co-creator '+i:'Your wallet')+' · '+slot.bps/100+'% of creator rewards'),el('code',slot.recipient)]),...(tx.minimum?[el('p','Minimum received after first buy at 1% slippage: '+formatEther(tx.minimum)+' '+d.symbol)]:[]),el('p','Expected token address'),el('code',tx.expectedAddress),a('Check factory on explorer',explorer+'/address/'+factory),el('p','All supply enters permanent liquidity. Name, ticker, metadata and percentage splits are locked. No reserved tokens.'),el('p','Irreversible. Check the final network fee in your wallet, including L1 data costs. Trading can result in total loss.','warning'),actions)
 }catch(err){if(err.name!=='AbortError'&&!active?.signal.aborted)error(err)}
}
async function sendLaunch(owner,tx,quote,tokenName,required){
 if(submitting)return
 let asked=false,item
 try{
 submitting=true;$('#modal .close').disabled=true
 if(Number(tx.deadline)<Date.now()/1000+40)throw Error('Launch quote expired. Review again.')
 if(!direct)checkQuote(quote)
 await ensureNetwork(owner,false)
 const wallet=walletFor(owner)
 let routedRequest
 if(tx.routed){
  routedRequest=(await simulatePaid(rpc,tx,owner,quote)).transaction
 }else{
  if(!direct&&tx.request.functionName!=='createLaunchAndBuy')throw Error('Review the standard launch again.')
  await rpc.simulateContract(tx.request)
 }
 if(await rpc.getBalance({address:owner})<required)throw Error('The '+unit+' balance is now below the estimate. Review your launch again.')
 await ensureNetwork(owner,false)
 if(!direct)checkQuote(quote)
 if(Number(tx.deadline)<Date.now()/1000+30)throw Error('Launch quote expired. Review again.')
 if(direct||tx.routed){
  const request=direct?withBaseAttribution(directRequest(tx.request,owner,chain,factory,quote),chain.id):routedRequest
  if(direct){
   await rpc.call(request)
   await ensureNetwork(owner,false)
   if(Number(tx.deadline)<Date.now()/1000+30)throw Error('Launch quote expired. Review again.')
  }
  show('Confirm '+network+' launch',el('p',direct?'One Clanker V5 transaction. BaseGoBrrr launch fee is $0. Check the contract, ETH amount and network gas before signing.':'One Multicall3 transaction includes the launch and the $0.20 equivalent. Check the amount and network gas before signing.'),el('code',request.to))
  asked=true
  const hash=await wallet.sendTransaction(request)
  if(!/^0x[a-f0-9]{64}$/i.test(hash))throw Error('Wallet returned no valid transaction hash.')
  item={hash,name:tokenName,expected:tx.expectedAddress,pending:true,platformFee:direct?'0':formatUnits(quote.amount,chain.nativeCurrency.decimals),routed:!!tx.routed}
  remember(owner,item)
  show('Submitted to '+network,recordLink(item),el('p','Waiting for launch confirmation. Do not submit again.'))
  return await resolveReceipt(owner,item,true)
 }
 const calls=launchCalls(tx.request,quote,factory)
 show('Confirm atomic launch in wallet',el('p','Confirm both calls together: the Clanker launch and the $0.20-equivalent fee. Check the final gas and fee recipient before signing.'),el('code',EVM_TREASURY))
 asked=true
 const {id}=await wallet.sendCalls({account:owner,chain,forceAtomic:true,calls})
 if(typeof id!=='string'||!id)throw Error('Wallet returned no batch identifier.')
 item={batchId:id,name:tokenName,expected:tx.expectedAddress,pending:true,platformFee:formatUnits(quote.amount,chain.nativeCurrency.decimals)}
 remember(owner,item)
 show('Submitted to '+network,recordLink(item),el('p','Waiting for atomic launch confirmation. Do not submit again.'))
 await resolveBatch(owner,item,true)
 }catch(e){
 if(!asked||e.code===4001||e.cause?.code===4001)error(e)
 else show('Check wallet activity',el('p',message(e)),el('p','Submission may have reached '+network+'. Check your wallet before trying again.','warning'),...(item?[recordLink(item)]:[]))
 }
 finally{submitting=false;$('#modal .close').disabled=false}
}
async function resolveBatch(owner,item,wait=false){
 try{
 await ensureNetwork(owner,false)
 const wallet=walletFor(owner)
 let result
 for(let i=0;i<(wait?12:1);i++){
 result=batchResult(await wallet.getCallsStatus({id:item.batchId}),chain.id)
 if(!result.pending)break
 if(wait)await new Promise(r=>setTimeout(r,1800))
 }
 if(result.failed){remember(owner,{...item,pending:false,failed:true});throw Error('Atomic launch failed or was rejected. Gas may still apply.')}
 if(!result.hash)throw Error('Confirmation is pending. Check My launches before trying again.')
 item={...item,hash:result.hash}
 remember(owner,item)
 await resolveReceipt(owner,item,wait)
 }catch(e){show('Check atomic launch',el('p',message(e)),recordLink(item),el('p','Check your wallet and My launches before retrying.'))}
 if(location.hash==='#studio')studio()
}
async function send(owner,request){
 if(submitting)return
 let sent=false,hash
 try{
 submitting=true;$('#modal .close').disabled=true
 if(!isAddressEqual(request.address,addresses.escrow))throw Error('Unexpected rewards contract.')
 show('Confirm claim in your wallet',el('p','Check the network and gas. No additional BaseGoBrrr fee applies to this claim.'),el('code',request.address))
 await rpc.simulateContract(request)
 await ensureNetwork(owner,false)
 const wallet=walletFor(owner)
 const claim=withBaseAttribution({account:owner,chain,to:request.address,value:request.value??0n,data:encodeFunctionData(request)},chain.id)
 if(direct){await rpc.call(claim);await ensureNetwork(owner,false)}
 sent=true
 hash=await wallet.sendTransaction(claim)
 show('Submitted to '+network,receiptLink(hash),el('p','Waiting for confirmation. Do not submit again.'))
 const result=await rpc.waitForTransactionReceipt({hash,timeout:100000})
 if(result.status!=='success')throw Error('Claim reverted. Check the receipt.')
 show('Claim confirmed',receiptLink(hash));studio()
 }catch(e){if(!sent||e.code===4001||e.cause?.code===4001)error(e);else show('Check wallet activity',el('p',message(e)),el('p','Submission may have reached '+network+'. Check your wallet before trying again.','warning'),...(hash?[receiptLink(hash)]:[]))}
 finally{submitting=false;$('#modal .close').disabled=false}
}
async function resolveReceipt(owner,item,wait=false){
 try{
 const result=wait?await rpc.waitForTransactionReceipt({hash:item.hash,timeout:100000}):await rpc.getTransactionReceipt({hash:item.hash})
 if(result.status==='reverted'){remember(owner,{...item,pending:false,failed:true});throw Error('Launch reverted on '+network+'.')}
 const {token,originalCreator}=launchLog(result,item.expected)
 if(item.routed&&!eq(originalCreator,owner))throw Error('Creator address does not match the launch receipt. Check the transaction before continuing.')
 remember(owner,{...item,pending:false,token})
 if(wait&&form.elements.name.value===item.name&&modal.open)clearDraft()
 show('Launch confirmed',el('p',item.name+' is on '+network+'.','ok'),el('code',token),receiptLink(item.hash),btn('Open token',()=>{close();location.hash='token/'+token},'primary'))
 }catch(e){show('Check transaction',el('p',message(e)),receiptLink(item.hash),el('p','Check My launches before resubmitting.'))}
 if(location.hash==='#studio')studio()
}
function row(label,detail,...actions){const box=el('div',null,'row'),left=el('div');const open=actions.find(a=>a.tagName==='BUTTON'&&['Details','Open'].includes(a.textContent))
 const title=chainLabel(label,open?'button':'div')
 if(open){title.classList.add('ovOpen');title.type='button';title.onclick=()=>open.click()}
 left.append(title,el('span',detail));box.append(left,...actions);return box}
function withArt(item,token){
 const title=item.querySelector('.ovOpen')
 if(title&&token)launchArt(({bnb:'bsc',xlayer:'x-layer'}[key]||key),token).then(url=>{
 if(!url)return
 const logo=el('img',null,'launchThumb')
 logo.alt='';logo.referrerPolicy='no-referrer';logo.width=34;logo.height=34
 logo.onload=()=>title.prepend(logo)
 logo.src=url
 })
 return item
}
function openToken(token){location.hash='token/'+token}
async function feed(end,id=routeId){
 const box=$('#feed'),loading=el('p','Reading '+network+' launch events…')
 if(!end)box.replaceChildren(el('h2','Latest launches'))
 box.append(loading)
 try{
 const {logs,next}=await recent(end)
 const entries=await Promise.all(logs.slice(0,40).map(async({args,transactionHash})=>{
 const {token}=args
 if(removed({network:({bnb:'bsc',xlayer:'x-layer'}[key]||key),addr:token}))return null
 const profile=await identity(token).catch(()=>null)
 return withArt(row(profile?profile.name+' · $'+profile.symbol:short(token),short(token),receiptLink(transactionHash),btn('Details',()=>openToken(token))),token)
 }))
 if(routeId!==id)return
 loading.remove()
 if(entries.some(Boolean))box.append(...entries.filter(Boolean))
 else box.append(el('p','No launches in this block range.'))
 const more=btn('Older blocks',()=>{more.remove();feed(logs.length>40?logs[39].blockNumber:next,id)})
 box.append(more);more.style.marginTop='20px'
 }catch{loading.replaceChildren(btn('Retry loading '+network+' events',()=>{loading.remove();feed(end,id)}))}
}
$('#lookup').onsubmit=e=>{e.preventDefault();openToken($('#lookup input').value)}
function pairLabel(token){
 const s=Object.keys(rewardTokens).find(k=>eq(rewardTokens[k],token))
 return isStock(chain.id,s)?s+' (Robinhood token)':s||short(token)
}
async function details(value,id){
 const box=$('#record');box.replaceChildren(el('p','Verifying launch on '+network+'…'))
 try{
 const hash=/^0x[0-9a-f]{64}$/i.test(value)?value:null
 const token=hash?launchLog(await rpc.getTransactionReceipt({hash})).token:getAddress(value)
 const [cfg,profile]=await Promise.all([sdk.getPoolConfig({token}),identity(token)])
 if(!cfg.initialized||!isAddressEqual(token,cfg.token))throw Error('No V5 pool found.')
 if(id!==routeId)return
 showOverview({addr:token,...profile,protocol:'Clanker V5',creator:cfg.currentCreator,poolId:cfg.poolId,
  created:new Date(Number(cfg.launchTime)*1000).toISOString(),tax:cfg.taxConfiguration.buyTaxRate/1e6+'% / '+cfg.taxConfiguration.sellTaxRate/1e6+'%',
  platformShare:direct&&eq(cfg.integratorFeeRecipient,EVM_TREASURY)?cfg.taxConfiguration.integratorAllocationShare/1e6:0,
  pair:pairLabel(cfg.quoteToken),receipt:hash?receiptLink(hash):null})
 }catch{if(id===routeId)box.replaceChildren(el('h2','Could not verify a V5 launch'),el('p','Check the address or transaction hash and your '+network+' connection.'),btn('Back to launch feed',()=>location.hash='explore'))}
}
async function studio(){
 const h=$('#history'),r=$('#rewards'),owner=account
 h.replaceChildren(el('h2','Launch history'));r.replaceChildren()
 const input=currency=>({rewardRecipient:owner,token:rewardTokens[currency]})
 const load=currency=>sdk.availableRewards(input(currency))
 const readReward=rewardPanel(r,{owner,connect:()=>connect(),load,precision:decimals,
  note:direct&&eq(owner,EVM_TREASURY)?'Includes platform and creator rewards for this wallet. Claims cost gas.':'Clanker V5 rewards across your '+network+' launches. Claims cost gas.',
  stock:s=>isStock(chain.id,s)?rewardTokens[s]:null,
  claim:async(currency,refresh)=>{
   try{
    await ensureNetwork(owner,true)
    const amount=await load(currency)
    if(amount===0n){await refresh();return notify('No '+currency+' rewards left to claim.')}
    const req={...await sdk.getClaimRewardsTransaction(input(currency)),account:owner}
    await rpc.simulateContract(req)
    if(account!==owner||location.hash!=='#studio')return
    const summary=metrics({'Network':network,'Claimable':formatUnits(amount,decimals(currency))+' '+currency})
    summary.lastChild.lastChild.prepend(isStock(chain.id,currency)?stockLogo(currency,rewardTokens[currency]):assetLogo(currency))
    show('Claim '+currency+' rewards?',summary,el('p','Claim the entire current balance to your connected address. Check network gas in your wallet.'),el('code',owner),btn('Confirm in wallet',()=>send(owner,req),'primary'))
   }catch(e){error(e)}
  }
 })
 for(const s of Object.keys(quotes))readReward(s)
 if(!owner)return h.append(el('p','Connect a wallet to see your receipts.'),btn('Connect wallet',()=>connect()))
 if(key==='robinhood')r.append(stockRewardButton(readReward))
 const items=records(owner)
 if(!items.length)h.append(el('p','No saved launches for this wallet. Use the launch feed to look up an existing launch.'))
 for(const item of items)h.append(withArt(row(item.name,item.token?short(item.token):item.failed?'Reverted':item.archived?'Archived':'Unconfirmed',recordLink(item),...(item.failed?[]:[btn(item.token?'Open':'Check',()=>item.token?openToken(item.token):checkRecord(owner,item))])),item.token))
}
let activePlan
$('#planReserve').hidden=key!=='base'
function reserveRoute(){
 if(key==='base'&&location.hash==='#create/reserve'){
  if(activePlan?.open)return
  activePlan=planner('',form.elements.symbol.value)
  activePlan.addEventListener('close',()=>{
   if(location.hash==='#create/reserve')history.replaceState(null,'','#create')
  },{once:true})
 }else if(activePlan?.open)activePlan.close()
}
function route(){
 reserveRoute()
 const [key,value]=(location.hash.slice(1)||'home').split('/'),page=key==='coin'?'token':['home','create','explore','studio','token','rules'].includes(key)?key:'home'
 routeId++
 leaveOverview(page)
 for(const s of document.querySelectorAll('main>section'))s.hidden=s.id!==page
 for(const l of document.querySelectorAll('nav a'))l.classList.toggle('on',l.hash==='#'+(key==='coin'?'home':page==='token'?'explore':page))
 window.scrollTo(0,0)
 if(page==='studio')studio()
 if(page==='explore')feed()
 if(key==='coin')showOverview()
 else if(page==='token')details(value,routeId)
}
window.addEventListener('hashchange',route);route()

function managePending(owner,item){
 const check=el('input')
 check.placeholder='Paste the full pending reference'
 check.setAttribute('aria-label',check.placeholder)
 show('Archive pending receipt?',el('p','Only archive after your wallet confirms the transaction was dropped, cancelled or replaced. Look up any replacement hash in the launch feed. Archiving cannot cancel a transaction. A duplicate launch can cost '+unit+'.','warning'),recordLink(item),el('code',recordId(item)),check,btn('Archive after checking',()=>{if(check.value.trim()!==recordId(item))return check.focus();remember(owner,{...item,pending:false,archived:true});close();if(location.hash==='#studio')studio()}))
}
