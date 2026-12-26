import {encodeFunctionData,formatEther,parseAbi} from 'viem'
import {estimateL1Fee} from 'viem/op-stack'
import {withBaseAttribution} from './builder-code.js'

const operatorAbi=parseAbi(['function getOperatorFee(uint256 gasUsed) view returns (uint256)'])
export function budget(balance,value,execution,data,operator){
 const partial=data==null||operator==null
 const network=execution+(data??0n)+(operator??0n)
 const total=value+network
 return {balance,value,execution,data,operator,network,total,partial,shortfall:total>balance?total-balance:0n}
}
export function eth(wei){
 if(wei===null)return 'Unavailable'
 return formatEther(wei)+' ETH'
}
export async function baseCost(client,request){
 if(client.chain.id!==8453)throw Error('Select Base before checking network costs.')
 const {account,address:to,value}=request
 const attributed=withBaseAttribution({account,to,value,data:encodeFunctionData(request)},client.chain.id)
 const [balance,gas,price]=await Promise.all([
  client.getBalance({address:request.account}),client.estimateGas(attributed),client.getGasPrice()
 ])
 if(gas<=0n||price<=0n)throw Error('Could not estimate gas on Base. Retry review.')
 const [data,operator]=await Promise.all([
  estimateL1Fee(client,{account,to,value,gas,data:attributed.data,maxFeePerGas:price}).catch(()=>null),
  client.readContract({address:client.chain.contracts.gasPriceOracle.address,abi:operatorAbi,functionName:'getOperatorFee',args:[gas]}).catch(()=>null)
 ])
 return budget(balance,value,gas*price,data,operator)
}
