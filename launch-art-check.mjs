import assert from 'node:assert/strict'
import {decodeFunctionData,encodeAbiParameters} from 'viem'
import {TaxLaunchToken_abi as abi} from 'clanker-sdk/v5'
import {safeArt,launchArt} from './src/launch-art.js'
const token='0x7b148728D417d021ABA079A12C915ad93b16cccc'
const host='https://liftoff-base-horlax.icylapis16.chatgpt.site'
const url=host+'/media/41d5dc2af43dd4dc2ee95c8386483373cdb23c1f668f5db1117b469c0a905765.jpg'
assert.equal(safeArt(url),url)
for(const value of [null,'',url+'?ref=123',url.replace(host,host+'.invalid'),url.replace('https://','https://user@'),url.replace('jpg','svg'),'javascript:alert(0)','https://assets.coingecko.com/missing.png']){
 assert.equal(safeArt(value),'')
}
assert.equal(safeArt('https://assets.coingecko.com/foo.jpg'),'https://assets.coingecko.com/foo.jpg')
if(process.argv.includes('--live')){
 assert.equal(await launchArt('base',token),url)
 const logo=await fetch(url)
 assert.equal(logo.status,200)
 assert.equal(logo.headers.get('content-type'),'image/jpeg')
 const data=await logo.arrayBuffer()
 assert.equal(Buffer.from(await crypto.subtle.digest('SHA-256',data)).toString('hex'),url.split('/').pop().split('.')[0])
 console.log('BRRTEST verified on Base with matching JPEG digest')
}else{
 let count=0
 globalThis.fetch=async(_,options)=>{
 count++
 const {method,params}=JSON.parse(options.body)
 assert.equal(method,'eth_call')
 assert.equal(params[0].to,token)
 const {functionName,args}=decodeFunctionData({abi,data:params[0].data})
 assert.equal(functionName,'extraMetadata')
 assert.deepEqual(args,['image'])
 return Response.json({result:encodeAbiParameters([{type:'string'}],[url])})
 }
 assert.equal(await launchArt('solana',token),'')
 assert.equal(await launchArt('base','bad token'),'')
 assert.deepEqual(await Promise.all([launchArt('base',token),launchArt('base',token.toLowerCase())]),[url,url])
 assert.equal(count,1)
 console.log('Launch art reads, cache and source checks passed')
}
