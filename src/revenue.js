import {EVM_TREASURY} from './fees.js'
import {isAddressEqual,zeroAddress} from 'viem'
import {split} from './team.js'

export const basePercent=10
export function platformShare(id){
 return id===8453?basePercent:0
}
export function tradeSplit(rate,rules,share){
 const {protocol,creator:gross}=split(rate,rules)
 const platform=+(gross*share/100).toFixed(8)
 return {protocol,creator:+(gross-platform).toFixed(8),platform}
}
export function validateAllocation(launch,id,draft){
 const tax=launch.taxConfiguration
 const percent=platformShare(id)
 const rate=Number(draft.tax)*1e6
 if(!isAddressEqual(launch.integratorFeeRecipient,percent?EVM_TREASURY:zeroAddress)||
    tax.buyTaxRate!==rate||tax.sellTaxRate!==rate||
    tax.integratorAllocationShare!==percent*1e6||tax.creatorAllocationShare!==(100-percent)*1e6||
    tax.burnAllocationShare!==0||tax.dividendAllocationShare!==0)
  throw Error('Trading reward allocation differs from the review. Launch stopped.')
}
