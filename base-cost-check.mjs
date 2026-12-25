import {strict as assert} from 'node:assert'
import {budget,baseCost,eth} from './src/base-cost.js'
assert.equal(budget(0n,0n,10n,2n,1n).shortfall,13n)
assert.equal(budget(13n,0n,10n,2n,1n).shortfall,0n)
assert.equal(budget(50n,42n,10n,2n,1n).shortfall,5n)
assert.equal(budget(90n,42n,10n,2n,1n).network,13n)
assert.equal(budget(9n,0n,10n,null,0n).partial,true)
assert.equal(budget(9n,0n,10n,0n,null).shortfall,1n)
assert.equal(eth(1n),'0.000000000000000001 ETH')
assert.equal(eth(0n),'0 ETH')
console.log('PASS: zero balance, exact balance, first buy, fee breakdown, unavailable data and wei precision')
if(process.argv.includes('--simulate')){
 const {rpc,prepare}=await import('./src/protocol.js')
 const t=await prepare({name:'Brrr Test',symbol:'BRRTEST',pair:'ETH',tax:1,protection:'on'},'0x0000000000000000000000000000000000000001')
 const c=await baseCost(rpc,t.request)
 console.log({factory:eth(t.p.fee),execution:eth(c.execution),data:eth(c.data),operator:eth(c.operator),total:eth(c.total)})
 assert(!c.partial)
}
