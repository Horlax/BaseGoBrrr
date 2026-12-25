import {sheet,button} from './chooser.js'
import {project} from './reserve-math.js'
import {icon} from './icons.js'

const fmt=n=>n.toLocaleString('en-US')
const drafts=new Map()
export function planner(token='',symbol=''){
 const dialog=sheet('Reserve planner','Model staking rewards paid from existing tokens on Base. This calculator cannot mint, reserve or move tokens.')
 dialog.classList.add('reserveSheet')
 const body=document.createElement('div')
 body.className='reserveBody'
 body.innerHTML=`
 <div class="rsHero" aria-live="polite">
  <div class="rsTag">EXAMPLE · BASE</div>
  <strong class="rsHeadline"></strong>
  <div class="rsBar"><i></i><i></i></div>
  <div class="rsCaption"></div>
 </div>
 <div class="rsTabs" role="group" aria-label="Staking reward model">
 <button type="button" data-mode="flat">Fixed payout</button>
 <button type="button" data-mode="compound">Weekly rebase</button></div>
 <div class="rsGrid">
 <label>Reserve tokens<input data-k="reserve" value="100000" inputmode="numeric" maxlength="24"></label>
 <label>For bond payouts<input data-k="bonds" value="10000" inputmode="numeric" maxlength="24"></label>
 <label>Weeks<input data-k="weeks" value="12" inputmode="numeric" maxlength="3"></label>
 <label data-only="flat">Tokens per week<input data-k="weekly" value="5000" inputmode="numeric" maxlength="24"></label>
 <label data-only="compound">Weekly rate (%)<input data-k="rate" value="0.5" inputmode="decimal" maxlength="5"></label>
 <label data-only="compound" class="rsWide">Tokens staked at the start<input data-k="stake" value="1000000" inputmode="numeric" maxlength="24"></label>
 </div>
 <p class="rsExplain"></p>
 <details class="rsSchedule"><summary>Weekly breakdown</summary>
 <div class="rsScroll"><table><thead><tr><th>Week</th><th>Payout</th><th>Left / short (−)</th></tr></thead><tbody></tbody></table></div></details>
 <details class="rsRead"><summary>Check a Base balance</summary>
 <p>Compare your budget with the tokens an address holds at one block. Both public addresses go to a Base RPC provider. A balance cannot prove funds are locked or available for rewards.</p>
 <label>Token contract<input autocomplete="off" placeholder="0x…" maxlength="42" class="rsToken"></label>
 <label>Reserve wallet or contract<input autocomplete="off" placeholder="0x…" maxlength="42" class="rsOwner"></label>
 <button type="button" class="rsCheck">Read balance</button><p class="rsBalance" role="status"></p></details>
 <div class="rsActions"></div>`
 dialog.append(body)
 const $=s=>body.querySelector(s),all=s=>[...body.querySelectorAll(s)]
 const key=token.toLowerCase()||'create',prior=drafts.get(key)||{}
 let mode=prior.mode||'flat',current,snap,rev=0,edited=!!prior.mode
 const label=symbol?'$'+symbol.slice(0,16):'Base'
 $('.rsToken').value=token
 $('.rsToken').readOnly=!!token
 for(const input of all('[data-k]'))input.value=prior[input.dataset.k]??input.value
 function compare(){
  if(!snap)return
  const diff=current?snap.balance-current.reserve:null
  $('.rsBalance').textContent='Block '+fmt(snap.blockNumber)+' · '+fmt(snap.balance)+' whole tokens held out of '+fmt(snap.supply)+' total. '+(diff===null?'':diff<0n?fmt(-diff)+' below your reserve budget.':'Balance covers the entered reserve budget.')
 }
 function draw(){
  const compound=mode==='compound'
  for(const b of all('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
  for(const l of all('[data-only]'))l.hidden=l.dataset.only!==mode
  $('.rsExplain').textContent='Bond payouts come out first. '+(compound?'Rewards are added to the stake each week and rounded up to whole tokens. Assumes no new stakes or withdrawals.':'The weekly payout is shared across all stakers.')+' Launching a coin does not fund this plan.'
  const plan={mode}
  for(const input of all('[data-k]'))plan[input.dataset.k]=input.value
  $('.rsTag').textContent=(edited?'Scenario':'Example')+'  /  '+label
  $('tbody').replaceChildren()
  try{
   current=project(plan)
   if(edited)drafts.set(key,plan)
   const {covered,weeks,bonds,rewards,reserve,balance,schedule}=current
   $('.rsHeadline').textContent=covered+' of '+weeks+' weeks covered'
   $('.rsCaption').textContent=fmt(bonds)+' for bonds · '+fmt(rewards)+' for staking. '+(balance<0n?'Short by '+fmt(-balance)+' tokens. First gap in week '+(covered+1)+'.':fmt(balance)+' tokens left.')
   const width=n=>Number(n*10000n/reserve)/100+'%'
   $('.rsBar i').style.width=width(bonds)
   $('.rsBar i+i').style.width=width(balance<0n?reserve-bonds:rewards)
   for(const row of schedule){
    const tr=document.createElement('tr')
    for(const n of [row.week,row.due,row.balance]){
     const td=document.createElement('td');td.textContent=fmt(n);tr.append(td)
    }
    if(row.balance<0n)tr.className='rsGap'
    $('tbody').append(tr)
   }
  }catch(e){
   current=null
   $('.rsHeadline').textContent='Check your inputs'
   $('.rsCaption').textContent=e.message
  }
  $('.rsHero').classList.toggle('rsGap',!current||current.balance<0n)
  $('.rsBar').hidden=$('.rsSchedule').hidden=download.disabled=!current
  compare()
 }
 function invalidate(){
  rev++;snap=null;$('.rsBalance').textContent='';$('.rsCheck').disabled=false
 }
 for(const input of all('.rsRead input'))input.oninput=invalidate
 $('.rsCheck').onclick=async()=>{
  invalidate()
  const id=rev
  $('.rsCheck').disabled=true
  $('.rsBalance').textContent='Reading Base…'
  try{
   const {snapshot}=await import('./reserve-read.js')
   const result=await snapshot($('.rsToken').value.trim(),$('.rsOwner').value.trim())
   if(id!==rev)return
   snap=result;compare()
  }catch(e){
   if(id===rev)$('.rsBalance').textContent=e.message==='address'?'Enter two valid nonzero Base addresses.':'Could not read this token on Base. Check the contract and try again.'
  }finally{if(id===rev)$('.rsCheck').disabled=false}
 }
 const download=button('Export CSV','',()=>{
  if(!current)return
  const header='Week,Planned payout,Projected remaining after bonds and payouts'
  const csv=[header,...current.schedule.map(r=>[r.week,r.due,r.balance].join(','))].join('\r\n')
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}))
  link.download='base-reserve-scenario.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
 })
 download.prepend(icon('chart-no-axes-column'))
 $('.rsActions').append(download,button('Done','primary',()=>dialog.close()))
 for(const b of all('[data-mode]'))b.onclick=()=>{mode=b.dataset.mode;draw()}
 for(const input of all('[data-k]'))input.oninput=()=>{edited=true;draw()}
 draw();dialog.showModal()
 return dialog
}
