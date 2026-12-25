import {media} from './media.js'
import {pools} from './pools.js'
import {community} from './community.js'
import files from 'site-assets'
export default {
 async fetch(request,env){
 const path=new URL(request.url).pathname
 if(path.startsWith('/media/'))return media(request,env)
 if(path.startsWith('/markets/'))return pools(request)
 if(path==='/api/board'||path==='/api/hidden')return community(request,env.DB)
 if(!['HEAD','GET'].includes(request.method))return new Response(null,{status:405})
 const key=path==='/'?'index.html':path.slice(1)
 if(!Object.hasOwn(files,key))return new Response('Page unavailable',{status:404})
 const [type,encoded]=files[key]
 const bin=atob(encoded),bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i)
 return new Response(request.method==='HEAD'?null:bytes,{headers:{'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':key.startsWith('modules/')?'public,max-age=31536000,immutable':'no-cache','Referrer-Policy':'no-referrer'}})
 }
}
