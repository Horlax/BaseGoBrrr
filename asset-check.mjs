import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {assets} from './src/asset-ui.js'
import worker from './dist/server/index.js'

const key=process.argv[2]
if(key){
 globalThis.location={search:'?chain='+key}
 const {quotes}=await import('./src/protocol.js')
 console.log(JSON.stringify(Object.keys(quotes)))
}else{
 const {networks}=await import('./src/networks.js')
 const symbols=new Set()
 for(const n of networks){
 const pairs=n.chain?JSON.parse(execFileSync(process.execPath,['asset-check.mjs',n.key],{encoding:'utf8'})):['SOL']
 assert(pairs.includes(n.unit))
 for(const s of pairs)symbols.add(s)
 console.log(n.name,pairs.join(' '))
 }
 assert.deepEqual([...symbols].sort(),Object.keys(assets).sort())
 const files=new Set()
 for(const s of symbols){
 const [,file]=assets[s]
 assert(!files.has(file));files.add(file)
 const path='/tokens/'+file
 const res=await worker.fetch(new Request('https://example.com'+path))
 assert.equal(res.status,200)
 const bytes=Buffer.from(await res.arrayBuffer())
 const type=bytes.readUInt32BE()===0x89504e47?'image/png':bytes.readUInt16BE()===0xffd8?'image/jpeg':bytes.toString('ascii',8,12)==='WEBP'?'image/webp':null
 assert(type)
 assert.equal(res.headers.get('Content-Type'),type)
 assert(bytes.equals(readFileSync('public'+path)))
 }
 console.log('Verified all',files.size,'token images in the built site')
}

if(!process.argv[2]){
 const {rewardState}=await import('./src/reward-ui.js')
 assert.deepEqual(rewardState(0n,18),{amount:'0',ready:false})
 assert.deepEqual(rewardState(1n,18),{amount:'0.000000000000000001',ready:true})
 assert.deepEqual(rewardState(1230000n,6),{amount:'1.23',ready:true})
 assert.deepEqual(rewardState(1230000n,9),{amount:'0.00123',ready:true})
 for(const v of [-1n,undefined,null,NaN])assert.throws(()=>rewardState(v,18))
 console.log('PASS: claimability, empty and unavailable balances, EVM and SOL precision')
}
