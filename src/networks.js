import {base,bsc,monad,robinhood,xLayer,arc,kinetiqElysium} from 'viem/chains'
export const networks = [
 ['base','Base','ETH','#3867ff',base],
 ['solana','Solana','SOL','#70efcd',null],
 ['bnb','BNB Chain','BNB','#f6bc32',bsc],
 ['monad','Monad','MON','#a37aff',monad],
 ['robinhood','Robinhood Chain','ETH','#b8ee48',robinhood],
 ['xlayer','X Layer','OKB','#e6ebf3',xLayer],
 ['arc','Arc','USDC','#61ceff',arc],
 ['elysium','Elysium','HYPE','#48d7ad',kinetiqElysium]
].map(([key,name,unit,color,chain])=>({key,name,unit,color,chain}))
const selected=new URLSearchParams(globalThis.location?.search).get('chain')||'base'
export const net=networks.find(n=>n.key===selected)||networks[0]
if(net.key!==selected)history.replaceState(null,'',location.pathname+'?chain=base#create')
export const {name,unit,chain,key}=net
