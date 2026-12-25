// Managed local preview. Production uses the Worker and its managed D1 binding.
import {createServer} from 'node:http'
import {localDB,localBucket} from './local-db.mjs'
import app from './dist/server/index.js'
const args=process.argv.slice(2),DB=localDB(),BUCKET=localBucket()
const port=Number(args.includes('--port')?args[args.indexOf('--port')+1]:'8787')
createServer(async(req,res)=>{
 try{
 const {method,headers}=req
 const request=new Request('http://'+headers.host+req.url,{method,headers,body:['GET','HEAD'].includes(method)?undefined:req,duplex:'half'})
 const r=await app.fetch(request,{DB,BUCKET})
 res.writeHead(r.status,Object.fromEntries(r.headers))
 res.end(Buffer.from(await r.arrayBuffer()))
 }catch(e){console.error(e.message);res.writeHead(500);res.end()}
}).listen(port,'127.0.0.1')
