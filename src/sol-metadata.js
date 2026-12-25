// Keep this order identical to the media worker's canonical JSON. This lets a
// creator simulate the exact URI without uploading a draft during review.
export function hostedMetadata(uri,origin=globalThis.location?.origin){
 try{
  const u=new URL(uri)
  return (u.origin===origin||u.origin==='https://liftoff-base-horlax.icylapis16.chatgpt.site')&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/media\/[0-9a-f]{64}\.json$/.test(u.pathname)
 }catch{return false}
}
export async function planMetadata(fields,custom='',origin=location.origin){
 const {name,symbol,image,description,twitter,website,telegram}=fields
 const body=JSON.stringify({name,symbol,image,description,twitter,website,telegram,showName:true})
 if(!name.trim()||new TextEncoder().encode(name).length>32||!/^[A-Z0-9]{1,10}$/.test(symbol))throw Error('Use a name of up to 32 bytes and a ticker of 1–10 letters or digits.')
 if(custom.trim())return {uri:custom.trim(),body,auto:false}
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body))
 const id=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
 return {uri:origin+'/media/'+id+'.json',body,auto:true}
}
export async function publishPlan(plan,publish){
 if(!plan.auto)return
 const url=await publish('metadata',plan.body)
 if(url!==plan.uri)throw Error('The saved token details differ from the review. Review again before signing.')
}
