import assert from 'node:assert/strict'
const owner='0x0000000000000000000000000000000000000001'
if(!process.argv[2]){
 const {networks}=await import("./src/networks.js")
 const {execFile}=await import('node:child_process')
 await Promise.all(networks.filter(n=>n.chain).map(n=>new Promise(resolve=>{
 execFile(process.execPath,[...process.execArgv,'multichain-check.mjs',n.key],{timeout:200000},(err,out,stderr)=>{console.log(n.key,out,err?stderr.slice(0,650):'');if(err)process.exitCode=1;resolve()})
 })))
}else{
 globalThis.location={search:'?chain='+process.argv[2]}
 assert.equal((await import("./src/networks.js")).key,process.argv[2])
 const {policy,prepare,quotes,config,rpc,factory,recent,decimals}=await import('./src/protocol.js')
 const d={name:'Read only check',symbol:'CHECK',pair:Object.keys(quotes)[0],tax:1}
 assert.equal(config(d,owner).chainId,rpc.chain.id)
 assert.throws(()=>config({...d,pair:'BAD'},owner))
 console.log('quotes',Object.keys(quotes).map(k=>k+decimals(k)))
 const p=await policy()
 console.log('policy',p.fee,p.supply)
 for(const pair of Object.keys(quotes)){
 const result=await prepare({...d,pair},owner)
 assert.equal(result.request.address,factory)
 console.log(pair,'simulated')
 }
 console.log('feed', (await recent()).logs.length)
}
