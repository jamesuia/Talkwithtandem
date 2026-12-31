// Calendar markers never contain the notes themselves.
const notedMonths=new Set()
function previousMonth(){
  const prior=new Date(now.getFullYear(),now.getMonth()-1,1)
  const key=monthKey(prior.getFullYear(),prior.getMonth())
  return savedMonths.has(key)?key:null
}
const calendarIcon=icon('M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 15l3 2.5 5-5',20)
const doneIcon=icon('M5 12l4 4 10-10',18)
const monthKey=(y,i)=>y+'-'+String(i+1).padStart(2,'0')
let currentMonth=monthKey(now.getFullYear(),now.getMonth())
const labelFor=key=>new Date(+key.slice(0,4),+key.slice(5)-1,1).toLocaleDateString('en-US',{month:'long',year:'numeric'})
const savedMonths=new Set()
let syncId=0, savingMonth=false, historyReady=false
function refreshBadge(){
  refreshReviewContext()
  const done=savedMonths.has(currentMonth)
  el('monthStatus').innerHTML=monthLabel+(done?`<span>${doneIcon} Complete</span>`:'')+down
  el('monthStatus').setAttribute('aria-label',monthLabel+(done?', complete':'')+', view check-in history')
}
async function loadHistory(){
  const n=++syncId
  try{
    const response=await Account.request('list')
    if(!response.ok)throw Error()
    const data=await response.json()
    if(n!==syncId||!Array.isArray(data.months))return false
    notedMonths.clear()
    data.withNotes?.forEach(m=>notedMonths.add(m))
    savedMonths.clear()
    data.months.forEach(m=>savedMonths.add(m))
    historyReady=true
    refreshBadge()
    return true
  }catch{
    if(n===syncId)historyReady=false
    return false
  }
}
async function openHistory(){
  if(savingMonth)return
  dialog('Check-in history','<p id="calendarLoad" role="status">Loading your months…</p>')
  const loader=el('calendarLoad')
  const ready=await loadHistory()
  if(!modal.open||!loader.isConnected)return
  if(ready)showYear(now.getFullYear())
  else dialog('Check-in history','<p role="alert">We couldn’t load your history. Check your connection and sign-in, then try again.</p><button class="secondary wide" onclick="openHistory()">Retry</button>')
}
function showYear(year,focusKey){
  const months=Array.from({length:12},(_,i)=>monthKey(year,i))
  const count=months.filter(k=>savedMonths.has(k)).length
  dialog(Account.label()+' history',`<p class="scopeHelp">${Account.guest()?'Guest history clears when this page reloads or closes.':Account.shared()?'Changes are visible to both partners.':'Only your account sees these check-ins.'}</p><div class="yearHead">
    <label class="select"><span class="sr">Year</span><select onchange="showYear(Number(this.value),'year')" id="yearSelect">
    ${Array.from({length:now.getFullYear()-1999},(_,i)=>now.getFullYear()-i).map(y=>`<option ${y===year?'selected':''}>${y}</option>`).join('')}</select>${down}</label>
    <span>${count} ${count===1?'month':'months'} complete</span></div>
    <div class="calendarGrid">${months.map(k=>{
      const future=k>currentMonth,done=savedMonths.has(k)
      return `<button id="m-${k}" aria-label="${labelFor(k)}, ${future?'upcoming':notedMonths.has(k)?'complete with notes':done?'complete':'not marked'}" ${future?'disabled':''}
        ${k===currentMonth?'aria-current="date"':''} class="${done?'completed':''}${notedMonths.has(k)?' hasNotes':''}" onclick="editMonth('${k}')">
        <span>${done?Keepsake.thumb(k):''}</span>${labelFor(k).slice(0,3)}</button>`
    }).join('')}</div>
    <p>Select a month to update your history.${months.some(k=>notedMonths.has(k))?' A dot marks months with saved notes.':''}</p>
    <button class="primary wide" onclick="Keepsake.year(${year})">See your ${year} picture</button>
    <button class="wide" onclick="modal.close()">Done</button>`)
  Keepsake.paint(modal)
  if(focusKey)el(focusKey==='year'?'yearSelect':'m-'+focusKey)?.focus({preventScroll:true})
}
function editMonth(k){
  if(k>currentMonth)return
  if(notedMonths.has(k))return Notes.history(k)
  const done=savedMonths.has(k)
  dialog(labelFor(k),`${done?Keepsake.button(k):''}<p>${done?'You marked this check-in complete. You can undo it if it was a mistake.':'Did you have your check-in for this month?'}</p>
    <p role="alert" id="saveMessage" hidden></p>
    <button class="primary wide" id="saveBtn" onclick="saveMonth('${k}',${!done},false)">${done?'Undo completion':'Mark complete'}</button>
    <button class="wide" onclick="showYear(${+k.slice(0,4)},'${k}')">Back to history</button>`)
  Keepsake.paint(modal)
}
function finish(){
  if(Notes.enabled())return Notes.edit(true)
  closingScreen(false,false)
}
async function saveMonth(month,completed,finishing,update={}){
  if(savingMonth)return
  savingMonth=true
  ++syncId
  const btn=el('saveBtn'),message=el('saveMessage')
  const original=btn.textContent
  btn.textContent='Saving…'
  message.hidden=true
  modal.querySelectorAll('button,textarea').forEach(b=>b.disabled=true)
  const controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),12000)
  let ok=false, conflict=false, result
  try{
    const r=await Account.request('save',{month,completed,...update},controller.signal)
    conflict=r.status===409
    if(!r.ok)throw Error()
    result=await r.json()
    ok=result.month===month&&result.completed===completed
  }catch{}finally{
    clearTimeout(timeout)
    savingMonth=false
    modal.querySelectorAll('button,textarea').forEach(b=>b.disabled=false)
  }
  if(!ok){
    message.hidden=false
    message.textContent=conflict?'This month has changed. Reopen History and review the saved notes first.':'Couldn’t confirm the update. Check your connection and try again.'
    btn.textContent=original
    message.scrollIntoView({block:"nearest"})
    btn.focus({preventScroll:true})
    return
  }
  if(result.withNotes)notedMonths.add(month)
  else if(!completed||result.withNotes===false)notedMonths.delete(month)
  if(completed)savedMonths.add(month)
  else savedMonths.delete(month)
  historyReady=true
  refreshBadge()
  if(!btn.isConnected||!modal.open)return
  if(finishing)clearSession(false,true)
  else showYear(+month.slice(0,4),month)
}
document.getElementById('modal').addEventListener('cancel',e=>{if(savingMonth)e.preventDefault()})

// A laptop can wake up with last month's review still open.
function checkCalendar(){
  const today=new Date()
  const key=monthKey(today.getFullYear(),today.getMonth())
  if(document.hidden||modal.open||Notes.enabled()||key===currentMonth)return
  currentMonth=key
  now=today
  monthLabel=dateTitle(now)
  topics.surprise.question=monthlyPick(now)
  el('q-surprise').querySelector('.guidedText').textContent=topics.surprise.question
  el('q-surprise').querySelector('.openGuided').innerHTML=topics.surprise.question+' '+playIcon
  refreshBadge()
  loadHistory()
}
window.addEventListener('focus',checkCalendar)
document.addEventListener('visibilitychange',checkCalendar)
document.getElementById('modal').addEventListener('close',checkCalendar)

// Reminders for the next check-in. The event holds a neutral title, never notes or names.
const pad2=n=>String(n).padStart(2,'0')
const dayValue=d=>d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate())
function nextMonthDay(from){
  const last=new Date(from.getFullYear(),from.getMonth()+2,0).getDate()
  return new Date(from.getFullYear(),from.getMonth()+1,Math.min(from.getDate(),last))
}
// Repeat by weekday, such as the last Sunday, so short months are never skipped.
function monthlyRule(day){
  const d=new Date(day+'T12:00'), last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate()
  const nth=d.getDate()+7>last?-1:Math.ceil(d.getDate()/7)
  return {rule:'FREQ=MONTHLY;BYDAY='+nth+['SU','MO','TU','WE','TH','FR','SA'][d.getDay()],
    label:(nth<0?'last':['first','second','third','fourth'][nth-1])+' '+d.toLocaleDateString('en-US',{weekday:'long'})}
}
function checkInEvent(day,time,repeat,site,id,stamp){
  const start=new Date(day+'T'+time), end=new Date(start.getTime()+30*60000)
  const local=d=>dayValue(d).replaceAll('-','')+'T'+pad2(d.getHours())+pad2(d.getMinutes())+'00'
  const title='Tandem check-in', rule=repeat?'RRULE:'+monthlyRule(day).rule:''
  // Times have no zone, so the event lands at this hour wherever it is opened.
  const file=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Tandem//Check-in//EN','METHOD:PUBLISH','BEGIN:VEVENT','UID:'+id+'@talkwithtandem.com',
    'DTSTAMP:'+stamp.toISOString().replace(/[-:]|\.\d+/g,''),'DTSTART:'+local(start),'DTEND:'+local(end),rule,'SUMMARY:'+title,'DESCRIPTION:Make time for the two of you. '+site,'URL:'+site,
    'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+title,'TRIGGER:-P1D','END:VALARM','END:VEVENT','END:VCALENDAR',''].filter((l,i,a)=>l||i===a.length-1).join('\r\n')
  const google='https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:title,dates:local(start)+'/'+local(end),details:'Make time for the two of you. '+site,...(rule?{recur:rule}:{})})
  return {file,google}
}
function planner(button){
  const host=el('nextCheckIn')
  host.hidden=!host.hidden
  button.setAttribute('aria-expanded',String(!host.hidden))
  if(host.hidden)return
  if(!host.firstElementChild){
    const today=new Date()
    host.innerHTML=`<div class="when">
        <label>Date<input type="date" id="nextDay" min="${dayValue(today)}" value="${dayValue(nextMonthDay(today))}"></label>
        <label>Time<input type="time" id="nextTime" value="19:00"></label>
      </div>
      <label class="agree"><input type="checkbox" id="nextRepeat" checked><span id="repeatText"></span></label>
      <div class="calendarLinks"><button class="secondary" id="calendarFile">Apple or Outlook</button><a class="secondary" id="googleLink" target="_blank" rel="noreferrer">Google Calendar</a></div>
      <p class="finePrint" id="calendarHint" role="status">To put it on both calendars, send your partner the downloaded file, or add them as a guest in Google.</p>`
    const day=el('nextDay'), time=el('nextTime'), repeat=el('nextRepeat'), link=el('googleLink'), file=el('calendarFile')
    const id=crypto.randomUUID()
    const event=()=>checkInEvent(day.value,time.value,repeat.checked,location.origin,id,new Date())
    const refresh=()=>{
      const ready=!!(day.value&&time.value)
      file.disabled=!ready
      if(ready){
        link.href=event().google
        el('repeatText').textContent='Repeat on the '+monthlyRule(day.value).label+' of every month'
      }else link.removeAttribute('href')
    }
    day.oninput=time.oninput=repeat.onchange=refresh
    file.onclick=()=>{
      const url=URL.createObjectURL(new Blob([event().file],{type:'text/calendar;charset=utf-8'}))
      const a=document.createElement('a')
      a.href=url
      a.download='tandem-check-in.ics'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(url),30000)
      el('calendarHint').textContent='Open the downloaded file to add it to your calendar, then send the same file to your partner.'
    }
    refresh()
  }
  host.scrollIntoView({block:'nearest',behavior:pauseMotion?'auto':'smooth'})
}
