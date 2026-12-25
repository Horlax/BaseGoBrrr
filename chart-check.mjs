import assert from 'node:assert/strict'
import {usdSpot,spotReader} from './src/spot.js'
import {mergeBars} from './src/pools.js'
const addr='coin',token='0x1111111111111111111111111111111111111111'
const fill=(ts,p,vol)=>({attributes:{to_token_address:addr,price_to_in_usd:p,block_timestamp:new Date(ts*1000).toISOString(),volume_in_usd:vol}})
const rows=[fill(120,5,1),fill(119,4,7),fill(60,2,3)]
const history=[[60,2,3,1,3,8]]
const expected=[[60,2,4,1,4,10],[120,5,5,5,5,1]]
const merge=(bars,rows)=>mergeBars(bars,rows,'1m',addr,true)
assert.deepEqual(merge(history,rows),expected)
assert.deepEqual(merge(expected,rows),expected)
assert.deepEqual(merge(history,[rows[2]]),history)
assert.deepEqual(merge([],rows).map(b=>b[0]),[60,120])
assert.deepEqual(mergeBars(history,rows,'1m','COIN',true),history)
assert.deepEqual(history,[[60,2,3,1,3,8]])
assert.equal(usdSpot(1e-12,true,18,6,1),1)
assert.equal(usdSpot(1e12,false,18,6,1),1)
assert.equal(usdSpot(0.25,true,18,18,4),1)
assert.throws(()=>usdSpot(0,false,18,18,1))
assert.equal(spotReader({addr:token},{chain:{}},new AbortController().signal),null)
console.log('PASS: live candle boundaries, overlapping snapshots, partial trades, pair orientation and precision')
