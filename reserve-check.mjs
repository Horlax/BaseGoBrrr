import assert from 'node:assert/strict'
import {project} from './src/reserve-math.js'
import {snapshot} from './src/reserve-read.js'
const plan={mode:'flat',reserve:100000,bonds:10000,weekly:5000,weeks:12}
assert.equal(project(plan).balance,30000n)
assert.equal(project({...plan,weeks:18}).covered,18)
assert.equal(project({...plan,weeks:19}).balance,-5000n)
assert.equal(project({...plan,bonds:plan.reserve}).covered,0)
const rebase={...plan,mode:'compound',stake:1000000,rate:'0.5',weeks:3}
assert.deepEqual(project(rebase).schedule.map(r=>r.due),[5000n,5025n,5051n])
for(const values of [{weeks:0},{weeks:105},{weekly:'2e6'},{reserve:-1},{bonds:100001},{mode:'bad'},{...rebase,rate:10.01},{...rebase,rate:0}]){
 assert.throws(()=>project({...plan,...values}))
}
for(let n=1;n<=104;n++){
 const p=project({...rebase,weeks:n})
 assert.equal(p.balance+p.rewards+p.bonds,p.reserve)
 assert.equal(p.schedule.filter(s=>s.balance>=0n).length,p.covered)
}
const a='0x'+'1'.repeat(40),b='0x'+'2'.repeat(40)
const mock={getChainId:async()=>8453,getBlockNumber:async()=>27n,readContract:async r=>{
 assert.equal(r.address,a)
 assert.equal(r.blockNumber,27n)
 if(r.functionName==='balanceOf')assert.deepEqual(r.args,[b])
 return {decimals:6,balanceOf:123999999n,totalSupply:1000000000n}[r.functionName]
}}
assert.deepEqual(await snapshot(a,b,mock),{balance:123n,supply:1000n,blockNumber:27n})
await assert.rejects(snapshot(a,'invalid',mock),/address/)
await assert.rejects(snapshot(a,b,{...mock,getChainId:async()=>1}),/network/)
console.log('Reserve math, funding boundaries and read-only RPC checks passed')
