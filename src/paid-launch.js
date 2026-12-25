import {decodeFunctionResult,encodeFunctionData,isAddressEqual,keccak256,parseAbi} from 'viem'
import {checkQuote,EVM_TREASURY} from './fees.js'

// Pinned runtime, not just an address. Never send token approvals to Multicall3.
export const router='0xca11bde05977b3631167028862be2a173976ca11'
const runtime='0xd5c15df687b16f2ff992fc8d767b4216323184a2bbc6ee2f9c398c318e770891'
const paidFactory='0xca111dcdd2ce924c3378d6514fdcbc46217bca16'
const abi=parseAbi(['function aggregate3Value((address target,bool allowFailure,uint256 value,bytes callData)[] calls) payable returns ((bool success,bytes returnData)[] results)'])
export function assertPaidChain(chain){
 if(![56,143,4663,196,5042,99901].includes(chain.id)||chain.contracts?.multicall3?.address?.toLowerCase()!==router)
  throw Error('No verified launch route on this network.')
}
export async function checkRouter(client){
 assertPaidChain(client.chain)
 const [id,code]=await Promise.all([client.getChainId(),client.getCode({address:router})])
 if(id!==client.chain.id||!code||keccak256(code)!==runtime)throw Error('Unable to verify the launch router on this network. Launch stopped.')
}
function rightsCall(tx){
 return {abi:tx.request.abi,functionName:'creatorRights',args:[tx.expectedAddress]}
}
export function paidRequest(tx,owner,chain,quote){
 assertPaidChain(chain)
 checkQuote(quote)
 const r=tx.request,launch=r.args[0]
 // First buys pay msg.sender. A shared router must never perform one.
 if(!tx.routed||tx.chainId!==chain.id||r.functionName!=='createLaunch'||r.args.length!==1||
  !isAddressEqual(r.address,paidFactory)||!isAddressEqual(r.account,router)||r.value!==tx.p.fee||
  !isAddressEqual(launch.creator,owner)||!isAddressEqual(launch.creatorFeeRecipient,owner))
  throw Error('Launch route or creator differs from review. Launch stopped.')
 const call=(target,value,callData)=>({target,allowFailure:false,value,callData})
 const calls=[call(paidFactory,r.value,encodeFunctionData(r)),call(paidFactory,0n,encodeFunctionData(rightsCall(tx))),call(EVM_TREASURY,quote.amount,'0x')]
 return {address:router,abi,functionName:'aggregate3Value',account:owner,args:[calls],value:r.value+quote.amount}
}
export async function simulatePaid(client,tx,owner,quote,estimate=false){
 const request=paidRequest(tx,owner,client.chain,quote)
 const [,balance]=await Promise.all([checkRouter(client),client.getBalance({address:owner})])
 if(!estimate&&balance<request.value)throw Error('Balance changed. Review the launch again.')
 // Only the read-only budget estimate can assume a funded account.
 const opts=estimate&&balance<request.value?{...request,stateOverride:[{address:owner,balance:request.value+10n**21n}]}:request
 const [{result},gas,price]=await Promise.all([client.simulateContract(opts),estimate?client.estimateContractGas(opts):null,estimate?client.getGasPrice():null])
 if(result.length!==3||result.some(c=>!c.success))throw Error('Launch and fee simulation failed.')
 const [token,poolId]=decodeFunctionResult({...tx.request,data:result[0].returnData})
 const rights=decodeFunctionResult({...rightsCall(tx),data:result[1].returnData})
 if(!isAddressEqual(token,tx.expectedAddress)||rights.poolId!==poolId||rights.metadataEditable||
  ![rights.currentCreator,rights.originalCreator,rights.creatorFeeRecipient].every(a=>isAddressEqual(a,owner)))
  throw Error('Simulation could not confirm your token, creator rights and rewards. Launch stopped.')
 const fee=estimate?gas*price:null
 checkQuote(quote)
 return {balance,fee,transaction:{account:owner,chain:client.chain,to:router,value:request.value,data:encodeFunctionData(request)}}
}
