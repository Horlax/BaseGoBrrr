import {appearance} from './appearance.js'
import {logoStudio} from './logos.js'
import {launchChooser} from './chooser.js'
import {initMarket} from './market.js'
import {networks,net,name,unit,key} from './networks.js'
import {chainLogo,chainLabel} from './chain-ui.js'
const $=s=>document.querySelector(s)
const sol=key==='solana'
appearance()
initMarket()
document.documentElement.style.setProperty('--chain',net.color)
launchChooser()
$('#network-logo').replaceWith(chainLogo())
$('#networkName').textContent=name+' mainnet'
$('#create .title p').textContent=sol?'Launch a coin on Solana with a Pump.fun bonding curve.':'Set up your coin and its trading pool on '+name+'.'
$('#explore h1').firstChild.textContent=name+' launch feed'
$('#explore .title p').textContent='Recent '+(sol?'Pump.fun':'Clanker V5')+' launches on '+name+'. Verify the address before trading.'
$('footer span').textContent='BaseGoBrrr on '+name
document.title='BaseGoBrrr • '+name+' launchpad'
$('#form').onsubmit=e=>e.preventDefault()
try {
 await (sol?import('./solana.js'):import('./evm.js'))
 logoStudio()
 $('#wallet').disabled=false
 $('#how').disabled=false
 $('#review').disabled=false
 document.body.classList.remove('loading')
 $('#loading').remove()
}catch(e){
 console.error(e);document.body.classList.remove('loading')
 $('#loading').textContent='Unable to load '+name+'. Refresh this page to retry.'
}
