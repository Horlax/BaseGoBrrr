import assert from 'node:assert/strict'
import {config,prepare,policy} from './src/protocol.js'
import {rewards,keys} from './src/team.js'
const owner='0x0000000000000000000000000000000000000001'
const d={name:'Simulation',symbol:'CHECK',pair:'ETH',tax:3,protection:'on'}
for(const [i,[wallet,share]] of keys.entries()){d[wallet]='0x'+String(i+2).padStart(40,'0');d[share]='10.25'}
assert.equal(config(d,owner).rewards.recipients.length,7)
assert.equal(rewards(d,owner)[0].bps,3850)
assert.equal(config({...d,protection:'off'},owner).antiSnipeEnabled,false)
for(const change of [{partner:owner},{partner:d.partner1},{share:99},{share:'0.001'},{share:'-1'}])assert.throws(()=>config({...d,...change},owner))
console.log('Team validation passed')
if(process.argv.includes('--simulate')){
 console.log('Live opening policy',(await policy()).rules.antiSnipeConfiguration)
 const t=await prepare(d,owner)
 const args=t.request.args[0]
 assert.equal(args.metadataEditable,false)
 assert.equal(args.antiSnipeEnabled,true)
 const recipients=Object.values(args).find(value=>Array.isArray(value)&&value[0]?.relativeWeightBps!=null)
 assert.deepEqual(recipients.map(recipient=>Number(recipient.relativeWeightBps)),[3850,...Array(6).fill(1025)])
 console.log('Unsigned deployment simulation passed')
}
