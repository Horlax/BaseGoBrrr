// Budgets use whole tokens. Round each compounded payout up for conservative estimates.
export function project(plan){
 function read(key,min,max){
  const s=String(plan[key]).trim()
  if(!/^\d{1,24}$/.test(s)||BigInt(s)<min||BigInt(s)>max)throw Error('Use whole tokens and a duration of 1 to 104 weeks.')
  return BigInt(s)
 }
 const limit=10n**24n-1n,reserve=read('reserve',1n,limit),bonds=read('bonds',0n,limit)
 const weeks=Number(read('weeks',1n,104n)),compound=plan.mode==='compound'
 if(!compound&&plan.mode!=='flat')throw Error('Choose a reward model.')
 if(bonds>reserve)throw Error('Bond commitments exceed the reserve by '+(bonds-reserve).toLocaleString('en-US')+' tokens.')
 const base=read(compound?'stake':'weekly',1n,limit)
 let rate=0n
 if(compound){
  const s=String(plan.rate).trim()
  if(!/^\d{1,2}(\.\d{1,2})?$/.test(s)||Number(s)<=0||Number(s)>10)throw Error('Use a weekly rate from 0.01% to 10%.')
  rate=BigInt(Math.round(Number(s)*100))
 }
 let rewards=0n,covered=0
 const schedule=[]
 for(let week=1;week<=weeks;week++){
  const due=compound?((base+rewards)*rate+9999n)/10000n:base
  rewards+=due
  const balance=reserve-bonds-rewards
  if(balance>=0n)covered++
  schedule.push({week,due,balance})
 }
 return {reserve,bonds,rewards,covered,weeks,schedule,balance:reserve-bonds-rewards}
}
