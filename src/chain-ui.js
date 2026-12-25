import {net} from './networks.js'
export function chainLogo(n=net){
 const img=document.createElement('img')
 img.className='chain-logo chain-'+n.key
 img.src='chains/'+n.key+(['monad','solana'].includes(n.key)?'.png':'.svg')
 img.alt=n.name+' logo';img.width=24;img.height=24
 return img
}
export function chainLabel(text,tag='div',n=net){
 const node=document.createElement(tag);node.className='chain-label'
 node.append(chainLogo(n),document.createTextNode(text));return node
}
