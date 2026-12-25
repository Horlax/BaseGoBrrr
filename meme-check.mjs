import assert from 'node:assert/strict'
import {mascots,designs,predict} from './src/meme-model.js'
import app from './dist/server/index.js'
import {readFileSync} from 'node:fs'
const expected=[['Moon Dog','Doge','Moon'],['RocketCat','Cat','Rocket'],['Frog King','Frog','Gold'],['Blue Whale','Whale'],['MoonDoge','Doge','Moon'],['Chill Ape','Ape','Ice'],['Frogg','Frog'],['🍌','Banana'],['RoboShark','Shark','Robot']]
for(const [name,...labels] of expected){
 assert.deepEqual(predict(name).map(id=>mascots[id]),labels)
 for(const option of designs(name))assert(labels.includes(mascots[option.id]))
}
for(const n of ['Horlax','🤖🚀','X','🐧','バナナ','币','Àyọ̀','<img onerror>','Moon Dog','ROCKETCAT',...mascots]){
 const first=designs(n)
 assert.deepEqual(first,designs(n))
 assert.notDeepEqual(first,designs(n,1))
 for(let i=0;i<20;i++){
 const batch=designs(n,i)
 assert.equal(batch.length,4)
 assert.equal(new Set(batch.map(t=>t.color)).size,4)
 assert.equal(new Set(batch.map(t=>t.style)).size,4)
 for(const item of batch){
 assert(mascots[item.id])
 if(item.motif!=null)assert(mascots[item.motif])
 }
 }
}
for(const [idx,name] of mascots.entries()){
 const path='/mascots/'+idx+'.webp'
 const r=await app.fetch(new Request('https://example.org'+path))
 assert.equal(r.status,200,name)
 assert.equal(r.headers.get('content-type'),'image/webp')
 const bytes=Buffer.from(await r.arrayBuffer())
 assert.equal(bytes.toString('ascii',8,12),'WEBP')
 assert(bytes.equals(readFileSync('public'+path)))
}
console.log('PASS: name matching, four distinct styles per set, repeatability, remixes and all 32 mascot assets')
