import {createPublicClient,createWalletClient,http,custom,erc20Abi,zeroAddress,getAddress,formatUnits,fallback,encodeFunctionData} from 'viem'
import {routers,verifyRoute,getJSON,check,same} from './trade-checks.js'
import {withBaseAttribution} from './builder-code.js'

export function adapter(n,c){
 const {chain}=n,id=chain.id,token=getAddress(c.addr),router=routers[id]
 check(router&&token!==zeroAddress,'This market has no supported route.')
 const base=id===5042?'0x3600000000000000000000000000000000000000':zeroAddress
 const native=id===5042?6:chain.nativeCurrency.decimals
 check(!same(token,base),'Select a different token to trade.')
 const urls=[...new Set([...chain.rpcUrls.default.http,...(id===8453?['https://base-rpc.publicnode.com']:id===56?['https://bsc-rpc.publicnode.com']:[])])]
 const rpc=createPublicClient({chain,transport:fallback(urls.map(url=>http(url,{timeout:8500,retryCount:0})),{retryCount:0})})
 const read=(functionName,args=[],address=token)=>rpc.readContract({address,abi:erc20Abi,functionName,args})
 const balance=(owner,buy)=>buy&&base===zeroAddress?rpc.getBalance({address:owner}):read('balanceOf',[owner],buy?base:token)
 async function quote({owner,buy,amount,bps,decimals}){
 const input=buy?base:token,output=buy?token:base
 const address=owner||'0x0000000000000000000000000000000000000001'
 const query=new URLSearchParams({fromChain:id,toChain:id,fromToken:input,toToken:output,fromAmount:amount,fromAddress:address,toAddress:address,slippage:bps/10000})
 const q=await getJSON('https://li.quest/v1/quote?'+query)
 const checked=verifyRoute(q,{id,owner:address,input,output,amount,bps})
 const a=q.action,e=q.estimate
 const precision=buy?a.toToken.decimals:a.fromToken.decimals
 check(precision===decimals&&(buy?a.fromToken:a.toToken).decimals===native)
 let approval=false
 if(owner&&input!==zeroAddress)approval=await read('allowance',[owner,router],input)<amount
 const fee=(e.feeCosts||[]).map(x=>x.name+' '+formatUnits(BigInt(x.amount),x.token.decimals)+' '+x.token.symbol).join(', ')
 const gas=e.gasCosts?.[0]?.amount
 return {...checked,difference:+e.fromAmountUSD>0&&e.toAmountUSD!=null?100*(+e.toAmountUSD/e.fromAmountUSD-1):null,approval,route:'LI.FI · '+q.toolDetails.name,fee,gas:gas?formatUnits(BigInt(gas),chain.nativeCurrency.decimals)+' '+n.unit:null,owner,amount,buy,input}
 }
 async function execute(q,provider,guard,submitted){
 const {owner,approval,buy,amount,tx}=q
 const wallet=createWalletClient({account:owner,chain,transport:custom(provider)})
 async function verify(){
 check(same((await wallet.getAddresses())[0],owner)&&await wallet.getChainId()===id&&await rpc.getChainId()===id,'Wallet or network changed. Get a new quote.')
 guard()
 }
 if(await wallet.getChainId()!==id)await wallet.switchChain({id})
 await verify()
 check(await balance(owner,buy)>=amount,'Insufficient balance. Leave enough for network fees.')
 let hash
 if(approval){
 const {request}=await rpc.simulateContract({account:owner,address:q.input,abi:erc20Abi,functionName:'approve',args:[router,amount]})
 await verify()
 if(id===8453){
 const approvalTx=withBaseAttribution({account:owner,chain,to:request.address,value:request.value??0n,data:encodeFunctionData(request)},id)
 await rpc.call(approvalTx)
 await verify()
 hash=await wallet.sendTransaction(approvalTx)
 }else hash=await wallet.writeContract(request)
 }else{
 const swapTx=withBaseAttribution(tx,id)
 await rpc.call(swapTx)
 await verify()
 hash=await wallet.sendTransaction(swapTx)
 }
 submitted(hash)
 const receipt=await rpc.waitForTransactionReceipt({hash,timeout:100000})
 check(receipt.status==='success'&&same(receipt.transactionHash,hash),'Transaction reverted or replaced. Check your wallet before retrying.')
 if(approval)check(await read('allowance',[owner,router],q.input)>=amount,'Approval was not recorded.')
 }
 return {native,precision:()=>read('decimals'),balance,quote,execute,router}
}
