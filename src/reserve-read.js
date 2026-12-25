import {createPublicClient,http,fallback,getAddress,isAddress,erc20Abi,zeroAddress} from 'viem'
import {base} from 'viem/chains'
const baseReader=createPublicClient({chain:base,transport:fallback(
 ['https://mainnet.base.org','https://base-rpc.publicnode.com'].map(url=>http(url,{retryCount:0,timeout:6000})),{retryCount:0})})
export async function snapshot(token,owner,client=baseReader){
 if(![token,owner].every(v=>isAddress(v)&&v.toLowerCase()!==zeroAddress))throw Error('address')
 if(await client.getChainId()!==8453)throw Error('network')
 const blockNumber=await client.getBlockNumber({cacheTime:0})
 const read=(functionName,args=[])=>client.readContract({address:getAddress(token),abi:erc20Abi,functionName,args,blockNumber})
 const [decimals,balance,supply]=await Promise.all([read('decimals'),read('balanceOf',[getAddress(owner)]),read('totalSupply')])
 if(balance>supply||decimals>77)throw Error('invalid data')
 const scale=10n**BigInt(decimals)
 return {balance:balance/scale,supply:supply/scale,blockNumber}
}
