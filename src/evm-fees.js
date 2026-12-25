import {assertPaidChain} from './paid-launch.js'
import {encodeFunctionData,isAddressEqual} from 'viem'
import {EVM_TREASURY,checkQuote} from './fees.js'
import {requireAtomic} from './wallet-check.js'
export {requireAtomic}
export const directLaunch=chainId=>chainId===8453
export async function checkLaunchWallet(wallet,owner,chainId,firstBuy=false){
 if(wallet.chain.id!==chainId)throw Error('Wallet network mismatch.')
 if(directLaunch(chainId))return 'direct'
 assertPaidChain(wallet.chain)
 if(!firstBuy)return 'routed'
 return requireAtomic(wallet,owner,chainId)
}
export function directRequest(request,owner,chain,factory,quote){
 if(!directLaunch(chain.id)||quote?.amount!==0n||!isAddressEqual(request.account,owner)||
    !isAddressEqual(request.address,factory)||!['createLaunch','createLaunchAndBuy'].includes(request.functionName))
  throw Error('Invalid Base launch. Review again.')
 return {account:owner,chain,to:factory,value:request.value,data:encodeFunctionData(request)}
}
export function launchCalls(request,quote,factory){
 checkQuote(quote)
 if(!isAddressEqual(request.address,factory))throw Error('Unexpected launch factory.')
 return [{to:factory,value:request.value??0n,data:encodeFunctionData(request)},{to:EVM_TREASURY,value:quote.amount}]
}
export function batchResult(result,chainId){
 if(result.atomic!==true||result.chainId!==chainId)throw Error('Cannot verify atomic batch status on this network. Check your wallet before retrying.')
 if(result.status==='pending')return {pending:true}
 if(result.status==='failure'&&[400,500].includes(result.statusCode))return {failed:true}
 if(result.status!=='success'||!result.receipts.length||result.receipts.some(r=>r.status!=='success'))throw Error('Batch outcome is uncertain. Check wallet activity before retrying.')
 const hashes=[...new Set(result.receipts.map(r=>r.transactionHash))]
 if(hashes.length!==1||!/^0x[0-9a-f]{64}$/i.test(hashes[0]))throw Error('Cannot verify a single atomic transaction. Check wallet activity.')
 return {hash:hashes[0]}
}
