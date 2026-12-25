import assert from 'node:assert/strict'
import app from './dist/server/index.js'
import {localDB,localBucket} from './local-db.mjs'
const env={DB:localDB(),BUCKET:localBucket()},origin='https://test.invalid'
const call=(path,init={})=>app.fetch(new Request(new URL(path,origin),init),env)
const payload={name:'Example',symbol:'TEST',description:'Test metadata',website:'',image:'https://example.org/icon.jpg',twitter:'',telegram:''}
const publish=(path,body,headers={})=>call('/media/'+path,{method:'POST',body,headers:{origin,'x-confirm-public':'yes','content-type':path==='logo'?'image/jpeg':'application/json',...headers}})
assert.equal((await publish('logo','not an image')).status,400)
assert.equal((await publish('logo',new Uint8Array(1048577))).status,413)
assert.equal((await publish('logo',new Uint8Array(1048577),{'content-length':'1048577'})).status,413)
assert.equal((await publish('metadata',JSON.stringify(payload),{origin:'https://other.invalid'})).status,403)
assert.equal((await publish('metadata',JSON.stringify(payload),{'x-confirm-public':'no'})).status,403)
assert.equal((await publish('metadata',JSON.stringify({...payload,image:'javascript:alert(1)'}))).status,400)
const res=await publish('metadata',JSON.stringify({...payload,ignored:'drop'}))
assert.equal(res.status,200)
const {url}=await res.json()
assert.match(url,/\/media\/[a-f0-9]{64}\.json$/)
const file=await call(url)
assert.equal(file.headers.get('Access-Control-Allow-Origin'),'*')
assert.deepEqual(await file.json(),{...payload,showName:true})
assert.equal((await call(url,{method:'HEAD'})).status,200)
assert.equal((await call('/api/stock/UNKNOWN')).status,404)
assert.equal((await call('/api/stock/TSLA')).status,404)
console.log('Media, origin controls, public download and retired issuer route checks passed')
