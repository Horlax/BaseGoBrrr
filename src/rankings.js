import {roomKey} from './board-message.js'
export const levels=[
 ['Spark',0,'Under $10K'],['Boost',10000,'$10K+'],['Turbo',30000,'$30K+'],['Brrr',69000,'$69K+'],['Orbit',1000000,'$1M+']
]
const valid=x=>x!=null&&x!==''&&Number.isFinite(+x)&&+x>0
export function level(cap){return valid(cap)?levels.findLastIndex(([,min])=>+cap>=min):-1}
export function standings(rows,target,metric='cap'){
 const best=new Map()
 for(const c of rows){
 const id=roomKey(c),old=best.get(id)
 if(!old||Number(c.vol||0)>Number(old.vol||0))best.set(id,c)
 }
 const data=Array.from(best.values())
 const racers=data.filter(c=>valid(c[metric])).sort((a,b)=>b[metric]-a[metric])
 return {count:data.length,leader:data.filter(c=>valid(c.vol)).sort((a,b)=>b.vol-a.vol)[0],
 near:racers.filter(c=>c[metric]<target).slice(0,5),above:racers.filter(c=>c[metric]>=target).reverse().slice(0,3)}
}
