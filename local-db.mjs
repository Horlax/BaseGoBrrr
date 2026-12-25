import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync} from 'node:fs'
export function localDB(){
 const db=new DatabaseSync(':memory:')
 for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync('drizzle/'+f,'utf8'))
 return {prepare(sql){
 const stmt=db.prepare(sql)
 return {bind(...args){return {
 async first(){return stmt.get(...args)},
 async all(){return {results:stmt.all(...args)}},
 async run(){return {meta:stmt.run(...args)}}
 }}}
 }}
}
export function localBucket(){
 const memory=new Map()
 return {async get(key){return memory.get(key)},async put(key,body){memory.set(key,{body,size:body.byteLength})}}
}
