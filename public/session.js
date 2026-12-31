// Preferences belong to this browser. Everything else here lasts one conversation.
const formatKey='tandem.format'
function preferredGuide(){
  try{return localStorage.getItem(formatKey)!=='list'}catch{return true}
}
function rememberFormat(){
  try{localStorage.setItem(formatKey,guided?'guided':'list')}catch{}
}
const covered=new Set()
const playIcon=icon('M12 2.5a9.5 9.5 0 1 0 .01 0M10 8l6 4-6 4z',19)
const focusIcon=icon('M3 9V5q0-2 2-2h4M15 3h4q2 0 2 2v4M3 15v4q0 2 2 2h4M15 21h4q2 0 2-2v-4M12 9a3 3 0 1 0 .01 0',20)
const fullIcon=icon('M3 9V3h6M15 3h6v6M3 15v6h6M15 21h6v-6',19)
const shrinkIcon=icon('M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6',19)
const breakIcon=icon('M4 9h13v6q0 5-5 5H9q-5 0-5-5zM17 10h1.5a3 3 0 1 1 0 6H17M7 3v2M11 3v2M15 3v2',19)

const labels={
  talk:['Opening up','Small things','Hurt','Patterns','Requests','Listening'],
  romance:['Love languages','Flirting','Quality time','Effort','Gestures'],
  intimacy:['Affection','Desire','Initiation','Pleasure','Exploration','Afterwards'],
  personal:['Energy','People','Interests','Wellbeing','Meaning','Time'],
  work:['Daily life','Progress','Ambition','Trade-offs','Coming up','Support'],
  home:['Our space','Chores','Mental load','Routines','Next month'],
  money:['Peace of mind','Cash flow','Value','Goals','Fairness','Coming up'],
  fun:['Plans','Ideas','Something new','Booking','Backup plan']
}
function promptPicker(id){
  const q=topics[id]
  if(!q.prompts)return ''
  const keys=labels[id]||['Prompt']
  return `<div class="picker">
    ${q.promptTitle?`<p class="ways">${q.promptTitle}</p>`:''}
    <div role="group" aria-label="Prompts for ${q.name}" class="keys">
    ${keys.map((name,i)=>`<button type="button" aria-pressed="false" aria-controls="answer-${id}" onclick="pickPrompt('${id}',${i},this)">${name}</button>`).join('')}
    ${id==='next'?'<button class="previousPlan" hidden aria-pressed="false" aria-controls="answer-next" onclick="pickPrompt(\'next\',1,this)">Last month’s plan</button>':''}
    </div>
    <p class="selectedPrompt" id="answer-${id}" aria-live="polite" aria-atomic="true"></p>
  </div>`
}
function pickPrompt(id,i,button){
  const expand=button.getAttribute('aria-pressed')!=='true'
  button.closest('.keys').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===button&&expand)))
  const item=topics[id].prompts[i]
  const out=el('answer-'+id)
  out.textContent=expand?(Array.isArray(item)?item[1]:item||document.querySelector('.lastPlan').textContent):''
  if(expand&&button.classList.contains('previousPlan')&&previousMonth()){
    const key=previousMonth()
    Account.request('read',{month:key}).then(r=>r.json()).then(data=>{
      if(out.isConnected&&button.getAttribute('aria-pressed')==='true'&&data.notes?.plan){
        out.textContent=data.notes.plan+'\n\nWhich of these should we keep, change or let go?'
        showBelow(out)
      }
    }).catch(()=>{})
  }
  if(expand){
    reveal(out)
    requestAnimationFrame(()=>showBelow(out))
  }else if(innerWidth>900)document.querySelector('.questions').scrollTop=0
}
function showBelow(out){
  if(!guided||!out.isConnected)return
  const panel=document.querySelector('.questions'),rect=panel.getBoundingClientRect()
  const bottom=Math.min(innerHeight-document.querySelector('.stepFoot').offsetHeight,rect.bottom)
  const delta=out.getBoundingClientRect().bottom-bottom+14
  if(delta<=0)return
  const opts={top:delta,behavior:pauseMotion?'auto':'smooth'}
  if(panel.scrollHeight>panel.clientHeight+1)panel.scrollBy(opts)
  else window.scrollBy(opts)
}
function reveal(node,dy=6){
  if(pauseMotion)return
  node.animate([{opacity:0,transform:`translateY(${dy}px)`},{opacity:1,transform:'translateY(0)'}],
    {duration:360,easing:'cubic-bezier(.19,.9,.28,1)'})
}
let toastTimeout
function notifyUser(text,duration=1850){
  const status=el('announcer')
  status.textContent=text
  status.classList.add('present')
  clearTimeout(toastTimeout)
  toastTimeout=setTimeout(()=>status.classList.remove('present'),duration)
}
function syncCoverage(){
  const on=covered.has(current)
  el('covered').innerHTML=doneIcon+'<span>'+(on?'Undo covered':'Already covered')+'</span>'
  el('covered').setAttribute('aria-pressed',String(on))
  available().forEach((id,i)=>{
    const skip=covered.has(id)
    const bar=el('track').children[i]
    bar.classList.toggle('covered',skip)
    bar.setAttribute('aria-label',(i+1)+'. '+topics[id].name+(skip?', covered':''))
    bar.querySelector('span').textContent=topics[id].name+(skip?' · Covered':'')
    el(id).classList.toggle('isCovered',skip)
    el('undo-'+id).hidden=!skip
  })
}
function toggleCovered(id){
  const undo=covered.has(id)
  if(undo)covered.delete(id)
  else covered.add(id)
  syncCoverage()
  if(!undo&&id===current&&current!==available().at(-1))step(1)
  notifyUser(undo?'Back on the list':topics[id].name+' · Already covered')
  if(undo&&!guided)el('q-'+id).querySelector('button').focus({preventScroll:true})
}
function ringPosition(){
  const seq=available()
  const index=seq.indexOf(guided?current:listPosition())
  app.style.setProperty('--merge',(Math.max(0,index)/(seq.length-1)*15).toFixed(2)+'%')
}
let focusMode=false,idleTimer
function refreshFocus(){
  document.body.classList.toggle('focusMode',focusMode)
  const btn=el('focusMode')
  btn.hidden=!guided
  btn.setAttribute('aria-pressed',String(focusMode))
  btn.innerHTML=focusMode?closeIcon:focusIcon
  btn.title=focusMode?'Exit focus (F)':'Focus mode (F)'
  btn.setAttribute('aria-label',focusMode?'Exit focus':'Focus mode')
}
function toggleFocus(){
  if(modal.open)modal.close()
  if(!guided)setFormat(true)
  focusMode=!focusMode
  refreshFocus()
  positionStage()
  document.querySelector('.questions').scrollTop=0
  reveal(document.querySelector('.reading'),10)
  wakeControls()
}
function wakeControls(){
  document.body.classList.remove('quiet')
  clearTimeout(idleTimer)
  if(guided&&!modal.open)idleTimer=setTimeout(()=>document.body.classList.add('quiet'),4200)
}
function fullAvailable(){
  return !!(document.fullscreenEnabled||document.webkitFullscreenEnabled)
}
function syncFullscreen(){
  const active=document.fullscreenElement||document.webkitFullscreenElement
  const btn=el('full')
  btn.hidden=!fullAvailable()
  btn.title=active?'Exit full screen':'Full screen'
  btn.setAttribute('aria-label',btn.title)
  btn.innerHTML=active?shrinkIcon:fullIcon
}
async function toggleFull(){
  if(modal.open)modal.close()
  const root=document.documentElement
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else if(document.webkitFullscreenElement)await document.webkitExitFullscreen()
    else if(document.fullscreenEnabled)await root.requestFullscreen()
    else if(document.webkitFullscreenEnabled)await root.webkitRequestFullscreen()
    else throw Error()
  }catch{
    if(!document.fullscreenElement&&!document.webkitFullscreenElement&&!focusMode)toggleFocus()
    notifyUser('Use your browser’s View menu for full screen.',4500)
  }
  syncFullscreen()
}
let elapsed=0,since=0,breakUntil=0,ticker=0,resumeClock=false
function toggleTime(){
  if(breakUntil||modal.open)return
  if(since){
    elapsed+=Date.now()-since
    since=0
    clearInterval(ticker)
    ticker=0
  }else{
    since=Date.now()
    ticker=setInterval(tickClock,1000)
  }
  const label=since?'Pause timer':'Resume timer'
  el('runClock').title=label
  el('runClock').setAttribute('aria-label',label)
  el('clockGlyph').innerHTML=since?icon('M12 2.5a9.5 9.5 0 1 0 .01 0M10 9v6M14 9v6',19):playIcon
  el('time').hidden=true
  el('elapsed').hidden=false
  tickClock()
}
function tickClock(){
  const total=Math.max(0,elapsed+(since?Date.now()-since:0))
  const seconds=Math.floor(total/1000)
  const readout=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
  if(el('elapsed'))el('elapsed').textContent=readout
  if(breakUntil&&el('breathing')){
    const ratio=Math.max(0,Math.min(1,1-(breakUntil-Date.now())/300000))
    el('breathing').style.setProperty('--rest',ratio*360+'deg')
    if(ratio>=1&&!el('breathing').classList.contains('rested')){
      el('breathing').classList.add('rested')
      el('restText').textContent='Five minutes have passed. Come back when you’re both ready.'
      el('resume').textContent='Resume check-in'
    }
  }
}
function takeBreak(){
  if(breakUntil)return
  if(modal.open)modal.close()
  resumeClock=!!since
  if(resumeClock)toggleTime()
  breakUntil=Date.now()+300000
  if(!ticker)ticker=setInterval(tickClock,1000)
  dialog('A moment to pause',`<div class="rest">
    <div id="breathing" aria-hidden="true">${breakIcon}</div>
    <p id="restText" role="status">Take five minutes. Your question will be here when you’re ready.</p>
    <button class="primary" id="resume" onclick="modal.close()">Resume anytime</button>
  </div>`)
  tickClock()
}
function resetSessionTools(){
  clearInterval(ticker)
  resumeClock=false
  elapsed=since=breakUntil=ticker=0
  covered.clear()
  focusMode=false
  el('announcer').classList.remove('present')
  clearTimeout(toastTimeout)
}
function setupSession(){
  syncFullscreen()
  document.addEventListener('fullscreenchange',syncFullscreen)
  document.addEventListener('webkitfullscreenchange',syncFullscreen)
  for(const ev of ['pointermove','keydown','pointerdown','focusin'])document.addEventListener(ev,wakeControls,{passive:true})
  modal.addEventListener('close',()=>{
    if(modal.open)return
    if(breakUntil){breakUntil=0;clearInterval(ticker);ticker=0;if(resumeClock)toggleTime();resumeClock=false}
    wakeControls()
  })
  document.addEventListener('keydown',e=>{
    if(modal.open||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('input,select,textarea,[contenteditable]'))return
    if(e.key==='Escape'&&focusMode){toggleFocus();return}
    const key=e.key.toLowerCase()
    if(key==='f'&&e.shiftKey)toggleFull()
    else if(key==='f')toggleFocus()
    else if(key==='b'&&!e.shiftKey)takeBreak()
  })
  wakeControls()
}

// One canvas pair is kept for the review. Copy its painted pixels for the ending.
function addClosingArt(){
  for(const [name,canvas] of [['violet',violetCanvas],['gold',goldCanvas]]){
    const copy=canvas.cloneNode()
    copy.getContext('2d')?.drawImage(canvas,0,0)
    modal.querySelector('.'+name).append(copy)
  }
}
function yearLights(year){
  return `<div class="lights" role="list" aria-label="Check-ins for ${year}">${Array.from({length:12},(_,i)=>{
    const key=monthKey(year,i),complete=savedMonths.has(key),label=labelFor(key)
    return `<div role="listitem" class="${complete?'lit':''}" ${key===currentMonth?'aria-current="date"':''} aria-label="${label}${complete?', complete':key>currentMonth?', upcoming':', unmarked'}">
      <i>${complete?doneIcon:''}</i><span>${label.slice(0,3)}</span></div>`
  }).join('')}</div>`
}
function closingScreen(finished,recorded){
  const done=savedMonths.has(currentMonth)
  const month=now.toLocaleDateString('en-US',{month:'long'})
  const title=finished?month+', together.':'Ready to finish?'
  const first=![...savedMonths].some(k=>k<currentMonth)
  const phrase=first?'You made time for each other.':'Another month of making time for each other.'
  const helper=done?'This month is already marked complete.':'Only the month will be added to '+Account.destination()+'.'
  const body=finished?`<p class="closingLine">${phrase}</p>
      <p class="recorded">${recorded?doneIcon+monthLabel+(notedMonths.has(currentMonth)?' · Notes in '+Account.label().toLowerCase()+' history':' check-in complete'):'Finished without changing your history'}</p>
      ${recorded&&notedMonths.has(currentMonth)?'<button class="viewRecap" onclick="Notes.history(currentMonth)">View this month’s recap</button>':''}
      ${historyReady?yearLights(now.getFullYear()):''}
      <div class="endActions">
        <button class="secondary" aria-expanded="false" aria-controls="closingDate" onclick="closingDate(this)">${star} Pick a date idea</button>
        <button class="secondary" aria-expanded="false" aria-controls="nextCheckIn" onclick="planner(this)">${calendarIcon} Add next check-in to calendar</button>
        <button class="primary" onclick="modal.close()">Done</button>
      </div>
      <div id="nextCheckIn" hidden></div>
      <div id="closingDate" hidden>${dateBox()}</div>`:
    `<p class="closingLine">${helper}</p>
      <button class="viewRecap" onclick="Notes.edit(true,true)">Make a plan for next month</button>
      ${marks.size?'<p class="recapNote">Your revisit list will clear when you finish.</p>':''}
      <p role="alert" id="saveMessage" hidden></p>
      <div class="endActions">
        <button class="secondary" onclick="modal.close()">Keep talking</button>
        <button class="primary" id="saveBtn" onclick="saveMonth('${currentMonth}',true,true)">${done?'Finish check-in':'Finish & mark complete'}</button>
      </div>
      ${done?'':'<button class="leave" onclick="clearSession(false,false)">Finish without recording</button>'}`
  modal.className='sunrise'+(finished?' finished':'')
  modal.innerHTML=`<div class="dawn" aria-hidden="true"><i></i></div>
    <div class="closingInner">${finished&&recorded?Keepsake.button(currentMonth,true):art}<h2 id="title" tabindex="-1">${title}</h2>${body}</div>`
  if(modal.querySelector('.pair'))addClosingArt()
  if(!modal.open)modal.showModal()
  Keepsake.paint(modal)
  modal.scrollTop=0
  el('title').focus({preventScroll:true})
}
function closingDate(button){
  const section=el('closingDate')
  section.hidden=!section.hidden
  button.setAttribute('aria-expanded',String(!section.hidden))
  button.innerHTML=star+(section.hidden?' Date ideas':' Hide date idea')
  if(section.hidden)return
  if(datePosition<0)drawDate()
  section.scrollIntoView({block:'nearest',behavior:pauseMotion?'auto':'smooth'})
}

