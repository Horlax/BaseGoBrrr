import {parseAbi,decodeFunctionData,zeroAddress} from 'viem'
export const routers={
 8453:'0x1231DEB6f5749EF6cE6943a275A1D3E7486F4EaE',
 56:'0x1231DEB6f5749EF6cE6943a275A1D3E7486F4EaE',
 196:'0x1231DEB6f5749EF6cE6943a275A1D3E7486F4EaE',
 143:'0x026F252016A7C47CDEf1F05a3Fc9E20C92a49C37',
 4663:'0xB477751B76CF82d00a686A1232f5fCD772414Af3',
 5042:'0xA4072583658Fae592A3506A42431cb6316a8d40b',
 99901:'0x24E6dA91AA4A8FEe2447F542c92E006243bd6Dc5'
}
export const same=(a,b)=>!!a&&!!b&&a.toLowerCase()===b.toLowerCase()
export const swapAbi=parseAbi(['Single','Multiple'].flatMap(size=>['NativeToERC20','ERC20ToNative','ERC20ToERC20'].map(dir=>
 'function swapTokens'+size+'V3'+dir+'(bytes32,string,string,address,uint256,(address callTo,address approveTo,address sendingAssetId,address receivingAssetId,uint256 fromAmount,bytes callData,bool requiresDeposit)'+(size==='Multiple'?'[]':'')+')'+(dir.startsWith('Native')?' payable':'')
)))
export function check(ok,message='Route verification failed. Refresh the quote.'){
 if(!ok)throw Error(message)
}
export function amounts(output,threshold,bps){
 const out=BigInt(output),min=BigInt(threshold)
 check(out>=min&&min>0n&&min>=out*BigInt(10000-bps)/10000n,'The route exceeds your slippage limit.')
 return {out,min}
}
export function verifyRoute(q,{id,owner,input,output,amount,bps}){
 const {action:a,estimate:e,transactionRequest:t}=q
 const router=routers[id],buy=input===zeroAddress
 check(router&&t?.chainId===id&&a.fromChainId===id&&a.toChainId===id&&
  same(t.to,router)&&same(t.from,owner)&&same(a.fromAddress,owner)&&same(a.toAddress,owner)&&
  same(a.fromToken.address,input)&&same(a.toToken.address,output)&&BigInt(a.fromAmount)===amount&&
  BigInt(t.value??0)===(buy?amount:0n)&&(buy||same(e.approvalAddress,router)))
 const {out,min}=amounts(e.toAmount,e.toAmountMin,bps)
 const {functionName,args}=decodeFunctionData({abi:swapAbi,data:t.data})
 const swaps=[].concat(args[5])
 check(functionName.endsWith(buy?'NativeToERC20':output===zeroAddress?'ERC20ToNative':'ERC20ToERC20')&&same(args[3],owner)&&args[4]===min&&
  same(swaps[0].sendingAssetId,input)&&same(swaps.at(-1).receivingAssetId,output)&&swaps[0].fromAmount===amount&&
  swaps.slice(1).every(x=>!x.requiresDeposit))
 return {out,min,tx:{account:owner,to:router,value:buy?amount:0n,data:t.data}}
}
export async function getJSON(url,options={}){
 const response=await fetch(url,{referrerPolicy:'no-referrer',credentials:'omit',signal:AbortSignal.timeout(15000),...options})
 if(!response.ok)throw Error(response.status===429?'Rate limited. Try again in a minute.':response.status>=500?'Routing service unavailable. Try again shortly.':'No route for this pair and amount right now.')
 return response.json()
}
