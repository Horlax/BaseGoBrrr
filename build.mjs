import {build} from 'esbuild'
import {rm,mkdir,readFile,writeFile,readdir} from 'node:fs/promises'
import {extname} from 'node:path'
const manifest=await readFile('.openai/hosting.json','utf8')
const assets={}
const types={'.html':'text/html; charset=UTF-8','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.txt':'text/plain','.js':'application/javascript; charset=UTF-8','.css':'text/css; charset=UTF-8','.woff2':'font/woff2'}
for(const key of await readdir('public',{recursive:true})){
 const type=types[extname(key)]
 if(type)assets[key]=[type,(await readFile('public/'+key)).toString('base64')]
}
const bundle=await build({entryPoints:['src/main.js'],bundle:true,minify:true,splitting:true,format:'esm',target:'es2022',chunkNames:'modules/[name]-[hash]',outdir:'web',write:false,inject:['./src/poly.js'],define:{'process.env.NODE_ENV':'"production"'}})
for(const file of bundle.outputFiles)assets[file.path.split('/web/').pop()]=[types['.js'],Buffer.from(file.contents).toString('base64')]
const server=await build({entryPoints:['worker/index.js'],bundle:true,minify:true,format:'esm',target:'es2022',write:false,plugins:[{name:'embed',setup(b){
 b.onResolve({filter:/^site-assets$/},()=>({path:'assets',namespace:'files'}))
 b.onLoad({filter:/.*/,namespace:'files'},()=>({contents:'export default '+JSON.stringify(assets)}))
}}]})
await rm('dist',{recursive:true,force:true});await mkdir('dist/server',{recursive:true});await mkdir('dist/.openai',{recursive:true})
await writeFile('dist/server/index.js',server.outputFiles[0].contents)
await writeFile('dist/.openai/hosting.json',manifest)
await writeFile('dist/server/wrangler.json',JSON.stringify({name:'basegobrrr',main:'index.js',compatibility_date:'2026-04-01',r2_buckets:[{binding:'BUCKET',bucket_name:'basegobrrr-media'}],d1_databases:[{binding:'DB',database_name:'site-creator-d1',database_id:'00000000-0000-4000-8000-000000000000'}]}))
console.log('Worker built with',Object.keys(assets).length,'files')
