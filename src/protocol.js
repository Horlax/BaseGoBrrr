import {router,assertPaidChain} from './paid-launch.js'
import {platformShare,validateAllocation} from './revenue.js'
import {EVM_TREASURY} from './fees.js'
import {stocks,basePairs} from './pairs.js'
import {rewards} from './team.js'
import {Clanker,STABLE_ROUTES,ARC_USDC,ELYSIUM_USDC,TAX_ADDRESSES,TaxRWAERC20LaunchpadFactory_abi as abi} from 'clanker-sdk/v5'
import {createPublicClient,http,fallback,zeroAddress,getAddress,isAddressEqual,parseEventLogs,formatUnits,erc20Abi,encodeFunctionData,parseEther} from 'viem'
import {chain,name,unit} from './networks.js'
const id=chain.id
export const addresses=TAX_ADDRESSES[id], factory=addresses.factory
const expected=id===8453?'0x572e88d3cd7f23e4241eb6cedd96667271bf09a0':'0xca111dcdd2ce924c3378d6514fdcbc46217bca16'
if(factory.toLowerCase()!==expected)throw Error('Unexpected V5 factory')
export const quotes=id===5042?{USDC:ARC_USDC}:{[unit]:zeroAddress,[id===4663?'USDG':'USDC']:id===99901?ELYSIUM_USDC:STABLE_ROUTES[id].stable}
const extras=id===8453?basePairs:[]
const precision=new Map()
for(const [symbol,token,size] of extras){quotes[symbol]=token;precision.set(symbol,size)}
export const rewardTokens={...quotes}
if(id===4663)for(const [symbol,token,size] of stocks){rewardTokens[symbol]=token;precision.set(symbol,size)}
export const decimals=currency=>precision.get(currency)??((currency===unit&&id!==5042)||id===56?18:6)
export async function checkQuoteToken(pair){
 if(!precision.has(pair))return
 const [enabled,size]=await sdk.quoteConfig(quotes[pair])
 if(!enabled||size!==decimals(pair))throw Error('The factory has not approved this quote asset with the expected decimals.')
}
const urls=({4663:['https://rpc.mainnet.chain.robinhood.com'],8453:['https://mainnet.base.org','https://base-rpc.publicnode.com'],56:['https://bsc-rpc.publicnode.com','https://bsc-dataseed.bnbchain.org']})[id]||chain.rpcUrls.default.http
export const rpc=createPublicClient({chain,transport:fallback(urls.map(url=>http(url,{retryCount:1,timeout:11000})),{retryCount:0})})
export const sdk=new Clanker({publicClient:rpc})
const read=functionName=>rpc.readContract({address:factory,abi,functionName})
export async function policy(){
 const [id,open,supply,fee,rules,version]=await Promise.all([rpc.getChainId(),sdk.launchCreationEnabled(),read('launchSupply'),read('nativeLaunchFee'),sdk.taxPolicy(),sdk.configVersion()])
 if(id!==chain.id||!open)throw Error('The '+name+' V5 factory is unavailable for launches.')
 return {supply,fee,rules,version}
}
export {split} from './team.js'
export function config(d,account){
 const tokenAdmin=getAddress(account),fee=Number(d.tax)
 if(!d.name.trim()||d.name.trim().length>40||!/^([A-Z0-9]){1,10}$/.test(d.symbol)||!Object.hasOwn(quotes,d.pair)||![1,2,3,4,5].includes(fee))throw Error('Check the token details.')
 const t={name:d.name.trim(),symbol:d.symbol,tokenAdmin,chainId:id,buyFee:fee,sellFee:fee,image:d.image||'',metadata:{description:d.description||'',socialMediaUrls:['website','x','telegram'].filter(k=>d[k]).map(k=>({platform:k,url:d[k]}))},context:{interface:'Liftoff'},pool:{pairedToken:quotes[d.pair]},antiSnipeEnabled:d.protection==='on',metadataEditable:false}
 const share=platformShare(id)
 if(share)t.integrator={address:EVM_TREASURY,share}
 const recipients=rewards(d,tokenAdmin)
 if(recipients.length>1)t.rewards={recipients}
 if(d.buy&&parseEther(d.buy)>0n){
 if(d.pair!==unit||id===5042||!/^\d+(\.\d{1,18})?$/.test(d.buy))throw Error('Check the first buy in '+unit+'.')
 t.devBuy={ethAmount:d.buy}
 }
 return t
}
export async function prepare(d,account,signal,routed=false){
 const t=config(d,account)
 if(routed){
  assertPaidChain(chain)
  if(t.devBuy)throw Error('A first buy must use the creator wallet directly.')
 }
 // Clanker derives the salt from the factory caller. The creator remains tokenAdmin.
 const caller=routed?router:account
 await checkQuoteToken(d.pair)
 const [tx,p]=await Promise.all([sdk.getDeployTransaction(t,{account:caller,signal,devBuySlippagePercent:1}),policy()])
 const {address,functionName,args,value,expectedAddress}=tx
 if(!isAddressEqual(address,factory)||args[0].expectedConfigVersion!==p.version||value!==p.fee+parseEther(t.devBuy?.ethAmount||'0'))throw Error('Factory settings changed. Review again.')
 if(t.antiSnipeEnabled&&(!p.rules.antiSnipeConfiguration?.windowSeconds||!p.rules.antiSnipeConfiguration.startTotalFeeRate))throw Error('Opening protection unavailable on this network.')
 const launch=args[0],slots=t.rewards?.recipients||[]
 validateAllocation(launch,id,d)
 if(!isAddressEqual(launch.quoteToken,quotes[d.pair]))throw Error('Unexpected quote asset in launch transaction.')
 if(launch.antiSnipeEnabled!==t.antiSnipeEnabled||launch.metadataEditable!==false||
 !isAddressEqual(launch.creatorFeeRecipient,account)||launch.feeSlots.length!==slots.length||
 slots.some(({recipient,admin,bps},i)=>{
 const entry=launch.feeSlots[i]
 return !isAddressEqual(entry.recipient,recipient)||!isAddressEqual(entry.admin,admin)||
 Number(entry.relativeWeightBps)!==bps||entry.isCreator!==(i===0)
 }))throw Error('The transaction differs from your launch settings. Start a new review.')
 const request={address,abi,functionName,args,value,account:caller}
 if(routed)return {routed:true,chainId:id,request,expectedAddress,p,deadline:launch.deadline}
 const {result}=await rpc.simulateContract(request)
 if(!isAddressEqual(result[0],expectedAddress))throw Error('The predicted token address does not match.')
 return {request,expectedAddress,p,minimum:args[1]?.minAmountOut,output:result[2],deadline:args[0].deadline}
}
export function launchLog(receipt,expected){
 if(receipt.status!=='success')throw Error('Transaction reverted. Network fees may still apply.')
 const logs=parseEventLogs({abi,eventName:'Launched',logs:receipt.logs.filter(l=>isAddressEqual(l.address,factory))})
 const found=logs.find(l=>!expected||isAddressEqual(l.args.token,expected))
 if(!found)throw Error('Matching V5 launch event missing. Check the transaction before retrying.')
 return found.args
}
export async function recent(end){
 const toBlock=end??await rpc.getBlockNumber(),fromBlock=toBlock-BigInt(id===56?900:id===8453?9999:id===196||id===143?99:1999)
 const logs=await rpc.getLogs({address:factory,event:abi.find(i=>i.name==='Launched'&&i.type==='event'),fromBlock,toBlock,strict:true})
 return {logs:logs.reverse(),next:fromBlock-1n}
}
export async function identity(token){
 const [name,symbol]=await Promise.all(['name','symbol'].map(functionName=>rpc.readContract({address:token,abi:erc20Abi,functionName})))
 return {name:name.slice(0,60),symbol:symbol.slice(0,20)}
}
