const app=document.querySelector('main')
const modal=document.querySelector('dialog')
const el=id=>document.getElementById(id)
const marks=new Set()
const views=['quick','monthly','deep']
const allTopics=chapters.flatMap(c=>c.ids)
const available=()=>view==='quick'?quickIds:allTopics
const chapterIndex=id=>chapters.findIndex(c=>c.ids.includes(id))
let view='monthly',guided=preferredGuide(),current='appreciate'
el('calIcon').innerHTML=calendarIcon
el('listIcon').innerHTML=menuIcon
function chapterName(c){
  return savedMonths.size && c.returningName ? c.returningName : c.name
}
function refreshReviewContext(){
  const opening=chapterName(chapters[0])
  el('sectionName').textContent=chapterName(chapters[chapterIndex(current)])
  el('chapter-0').querySelector('.chapterTitle h2').textContent=opening
  const link=modal.querySelector('.toc.group0 > button')
  if(link)link.textContent=opening
  const noPlan=view==='quick'||!previousMonth()
  document.querySelector('.lastPlan').hidden=noPlan
  const previous=document.querySelector('.previousPlan')
  previous.hidden=noPlan
  if(noPlan&&previous.getAttribute('aria-pressed')==='true'){
    previous.setAttribute('aria-pressed','false')
    el('answer-next').textContent=''
  }
}
function init(){
  app.innerHTML=`<aside class="intro" aria-label="Our session"><div class="wrap">
    <button class="month" id="monthStatus" aria-haspopup="dialog" onclick="openHistory()"></button>
    <h1 id="sessionTitle"></h1>
    ${art}
    <button class="names" id="couple" aria-haspopup="dialog" onclick="Couple.open()"><span id="namePair">Our profile</span>${icon('M15 5l4 4M4 20l4-1L21 6l-3-3L5 16z',15)}</button>
    <button id="accountButton" onclick="Account.open()" aria-haspopup="dialog">Account</button>
    <div class="modes" role="group" aria-label="Length of conversation">
      ${views.map(id=>`<button id="mode-${id}" aria-pressed="${id===view}" onclick="changeMode('${id}')" aria-label="${modes[id].title}, ${modes[id].time}" title="${modes[id].time}">${modes[id].name}</button>`).join('')}
      <i aria-hidden="true"></i>
    </div>
    <div class="tools">
      <button id="runClock" onclick="toggleTime()" title="Start timer" aria-label="Start timer"><span id="clockGlyph">${playIcon}</span><span id="time"></span><span id="elapsed" role="timer" aria-label="Elapsed time" hidden>0:00</span></button>
      <button onclick="takeBreak()" title="Take a five-minute break" aria-keyshortcuts="B">${breakIcon} Take a break</button>
    </div>
    <p id="lead" class="sr" aria-live="polite"></p>
  </div></aside>
  <article class="reading" aria-label="Conversation">
    <div class="listHead"><button onclick="toggleHints()" id="allList">Show all prompts</button><span>Open any question in Guided</span></div>
    <div class="stepHead">
      <div class="stepInfo"><button onclick="contents()" aria-haspopup="dialog"><span id="sectionName"></span>${down}</button>
      <span id="position"></span></div>
      <nav aria-label="Jump to a question" id="track"></nav>
    </div>
    <div class="questions">
      ${chapters.map((c,idx)=>`<div class="chapter group${idx}" id="chapter-${idx}">
      <div class="chapterTitle"><button class="chapterLink" onclick="contents()" aria-haspopup="dialog" title="Chapter contents">Chapter ${['one','two','three','four'][idx]} ${down}</button><h2 tabindex="-1">${chapterName(c)}</h2></div>
      ${idx===2?'<p class="pickIntro">Pick the topics that matter this month. Skip anything you’ve already covered.</p>':''}
      ${idx===3?'<div id="recap" hidden></div>':''}
      ${c.ids.filter(id=>id!=='surprise').map(question).join('')}
      ${exercise(idx)}
      ${idx===3?question('surprise'):''}</div>`).join('')}
    </div>
    <nav class="stepFoot" aria-label="Question navigation">
      <button id="backStep" class="secondary" onclick="step(-1)">Back</button>
      <button id="covered" onclick="toggleCovered(current)" aria-pressed="false"></button>
      <button id="nextStep" class="primary" onclick="step(1)">Next question</button>
    </nav>
    <div class="keyHints" aria-label="Keyboard shortcuts">
      <span><kbd>←</kbd> <kbd>→</kbd> Navigate</span>
      <button onclick="toggleFocus()"><kbd>F</kbd> Focus</button>
      <button onclick="takeBreak()"><kbd>B</kbd> Break</button>
    </div>
    <div class="end">
      <button class="ideas" onclick="dateIdeas()">${star} Date ideas</button>
      <button onclick="finish()" class="secondary">Finish check-in</button>
      <p>${lock} Notes are optional. Review before saving.</p>
      <button onclick="guide(true)">Research &amp; sources</button>
    </div>
  </article>`
  document.querySelectorAll('.hints').forEach(h=>h.addEventListener('toggle',syncHints))
  Couple.paint()
  Account.paint()
  mountArt()
  selectMode(view)
  refreshBadge()
}
function exercise(i){
  const [title,body]=chapters[i].exercise
  return `<div class="exerciseGroup" hidden>
    <details class="exercise"><summary>Go deeper · ${title}</summary><p>${body}</p></details>
    <button class="exerciseLink" aria-haspopup="dialog" onclick="openExercise(${i})">${star} Go deeper · ${title}</button>
  </div>`
}
function openExercise(i){
  const [title,body]=chapters[i].exercise
  dialog(title,`<p class="practice">${body}</p><button class="secondary wide" onclick="modal.close()">Back to the question</button>`)
}
function question(id){
  const q=topics[id]
  const mark=`<button type="button" id="mark-${id}" class="mark" aria-pressed="false" aria-label="Discuss further, ${q.name}" title="Discuss further" onclick="markTopic('${id}')">${bookmark}</button>`
  const promptTitle=q.promptTitle||(q.prompts?.length===1?'Prompt':'Prompts')
  return `<section id="${id}" class="topic" aria-labelledby="q-${id}">
    <div class="topicTop"><span class="label">${q.name}</span>
      <button class="undoCovered" id="undo-${id}" onclick="toggleCovered('${id}')" title="Undo covered" hidden>${doneIcon} Covered · Undo</button>${mark}</div>
    <h3 id="q-${id}" tabindex="-1"><span class="guidedText">${q.question}</span><button class="openGuided" onclick="setFormat(true,'${id}')" title="Open in Guided">${q.question} ${playIcon}</button></h3>
    ${q.note?`<p class="note">${q.note}</p>`:''}
    ${q.prompts?`<div class="row"><details class="hints"><summary aria-label="${q.promptTitle||'Prompts for '+q.name}">${promptTitle}</summary>
    <ul>${q.prompts.map(item=>Array.isArray(item)?`<li><b>${item[0]}</b>${item[1]}</li>`:`<li>${item}</li>`).join('')}
    ${id==='next'?'<li class="lastPlan">If you made a plan last time, decide whether to keep it, change it or let it go.</li>':''}</ul></details></div>`:''}
    ${promptPicker(id)}
    ${id==='fun'?`<button class="ideas" onclick="dateIdeas()">${star} Date ideas</button>`:''}
  </section>`
}
function dateIdeas(){
  dialog('Date ideas',dateBox())
  if(datePosition>=0)showDate(datePosition)
}
function goHome(){
  listAnchor=null
  if(guided&&current!=='appreciate')showStep('appreciate',false)
  window.scrollTo(0,0)
}
function changeMode(id){
  if(view===id)return
  document.querySelector('.questions').scrollTop=0
  current='appreciate'
  listAnchor=null
  selectMode(id)
  goHome()
  animateStep(1)
}
function selectMode(id){
  view=id
  views.forEach(v=>el('mode-'+v).setAttribute('aria-pressed',String(id===v)))
  el('lead').textContent=modes[id].intro
  el('sessionTitle').textContent={monthly:'Monthly check-in',quick:'Quick check-in',deep:'Deep discussion'}[id]
  el('time').textContent=modes[id].time
  app.style.setProperty('--tab',views.indexOf(id))
  app.classList.toggle('quick',id==='quick')
  el('track').innerHTML=available().map((t,i)=>`<button onclick="showStep('${t}')" aria-label="${i+1}. ${topics[t].name}"><i></i><span aria-hidden="true">${topics[t].name}</span></button>`).join('')
  renderView()
}
function renderView(){
  const order=available(),index=order.indexOf(current),part=chapterIndex(current)
  app.classList.toggle('guided',guided)
  el('guided').setAttribute('aria-pressed',String(guided))
  el('list').setAttribute('aria-pressed',String(!guided))
  refreshReviewContext()
  refreshFocus()
  syncCoverage()
  el('position').textContent=(index+1)+' of '+order.length
  ;[...el('track').children].forEach((b,i)=>{
    b.classList.toggle('passed',i<index)
    if(i===index)b.setAttribute('aria-current','step')
    else b.removeAttribute('aria-current')
  })
  const last=index===order.length-1
  el('backStep').disabled=index===0
  el('nextStep').textContent=last?'Finish check-in':'Next question'
  el('nextStep').title=last?'Finish check-in':topics[order[index+1]].name
  allTopics.forEach(t=>el(t).hidden=guided?t!==current:!order.includes(t))
  document.querySelectorAll('.chapter').forEach((c,i)=>{
    c.hidden=guided?i!==part:!chapters[i].ids.some(t=>order.includes(t))
    c.querySelector('.chapterTitle').hidden=guided||view==='quick'
    c.querySelector('.exerciseGroup').hidden=view!=='deep'||(guided&&current!==['talk','intimacy','fun','next'][i])
  })
  updateRecap()
  syncHints()
  refreshHue()
  Notes.onQuestion()
}
// A short final topic cannot scroll all the way to the top. Keep the
// selected question until the reader deliberately scrolls to another.
let listAnchor=null
function listPosition(){
  if(listAnchor&&available().includes(listAnchor.id)&&Math.abs(scrollY-listAnchor.y)<4)
    return listAnchor.id
  const at=innerHeight*.34
  return available().find(id=>el(id).getBoundingClientRect().bottom>at)||available().at(-1)
}
function setFormat(useGuide,topic){
  if(guided===useGuide)return
  if(useGuide)current=topic||listPosition()
  if(!useGuide)focusMode=false
  guided=useGuide
  rememberFormat()
  renderView()
  wakeControls()
  if(guided){
    positionStage()
    animateStep(1)
  }else if(current==='appreciate')window.scrollTo(0,0)
  else jump(current)
  if(!guided){
    listAnchor={id:current,y:scrollY}
    reveal(document.querySelector('.questions'),-10)
    refreshHue()
  }
  if(topic)el('q-'+topic).focus({preventScroll:true})
}
function positionStage(){
  document.querySelector('.questions').scrollTop=0
  if(focusMode)return window.scrollTo(0,0)
  if(matchMedia('(max-width:900px),(max-height:560px)').matches)
    document.querySelector('.reading').scrollIntoView({block:'start'})
  else window.scrollTo(0,0)
}
function animateStep(direction){
  if(pauseMotion||!guided)return
  const stage=el('chapter-'+chapterIndex(current))
  stage.getAnimations().forEach(a=>a.cancel())
  stage.animate([
    {opacity:0,transform:`translate3d(${direction*34}px,8px,0) scale(.984)`,filter:'blur(5px)'},
    {opacity:1,transform:'translate3d(0,0,0) scale(1)',filter:'blur(0)'}
  ],{duration:490,easing:'cubic-bezier(.18,.8,.24,1)'})
  const art=document.querySelector('.art')
  art.getAnimations().forEach(a=>a.cancel())
  art.animate([{transform:'scale(1)'},{transform:'scale(1.044)',filter:'brightness(1.32)',offset:.36},{transform:'scale(1)'}],{duration:850,easing:'ease-out'})
}
function showStep(id,focus=true){
  const order=available(),direction=order.indexOf(id)<order.indexOf(current)?-1:1
  if(!order.includes(id))return
  current=id
  renderView()
  positionStage()
  if(focus)el('q-'+id).focus({preventScroll:true})
  animateStep(direction)
}
function step(by){
  const order=available(),i=order.indexOf(current)+by
  if(i===order.length)finish()
  else if(order[i])showStep(order[i])
}
document.addEventListener('keydown',e=>{
  if(!guided||modal.open||e.metaKey||e.altKey||e.ctrlKey||e.shiftKey||e.target.closest('input,textarea,select,[contenteditable]'))return
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return
  e.preventDefault()
  if(!e.repeat)step(e.key==='ArrowLeft'?-1:1)
})
function hints(){return [...document.querySelectorAll('.topic:not([hidden]) .hints')]}
function syncHints(){
  const expanded=hints().every(h=>h.open)
  el('allList').textContent=expanded?'Hide all prompts':'Show all prompts'
  if(el('all')){
    el('all').parentElement.hidden=guided||!hints().length
    el('all').textContent=(expanded?'Hide ':'Show ')+(guided?'prompts':'all prompts')
  }
}
function refreshHue(){
  ringPosition()
  if(guided){
    document.body.dataset.chapter='chapter-'+chapterIndex(current)
    return
  }
  const chapters=[...document.querySelectorAll('.chapter:not([hidden])')]
  const activeChapter=chapters.filter(c=>c.getBoundingClientRect().top<innerHeight*.43).at(-1)||chapters[0]
  if(activeChapter&&document.body.dataset.chapter!==activeChapter.id)document.body.dataset.chapter=activeChapter.id
}
let raf=0
window.addEventListener('scroll',()=>{
  if(!raf)raf=requestAnimationFrame(()=>{raf=0;refreshHue()})
},{passive:true})
function toggleHints(){
  if(modal.open)modal.close()
  const visible=hints()
  if(guided){
    if(visible[0])visible[0].open=!visible[0].open
    positionStage()
    return
  }
  const expand=!visible.every(h=>h.open)
  const bar=document.querySelector('.toolbar').getBoundingClientRect()
  const anchor=[...document.querySelectorAll('.topic:not([hidden]),.exerciseGroup:not([hidden]),#recap:not([hidden]),#date,.end')]
    .find(a=>a.getBoundingClientRect().bottom>bar.bottom+60)
  const before=anchor?.getBoundingClientRect().top
  visible.forEach(h=>h.open=expand)
  if(anchor){
    const restore=()=>{
      const y=anchor.getBoundingClientRect()
      const top=before+y.height<=bar.bottom+60?bar.bottom:before
      if(Math.abs(y.top-top)>1)window.scrollBy(0,y.top-top)
    }
    restore()
    requestAnimationFrame(restore)
  }
  syncHints()
}
function jump(id){
  if(modal.open)modal.close()
  if(id==='date')return dateIdeas()
  if(id.startsWith('chapter-')&&guided)id=chapters[Number(id.slice(8))].ids[0]
  if(view==='quick'&&!quickIds.includes(id))selectMode('monthly')
  if(guided)return showStep(id)
  const target=el(id)
  const focusTarget=target.querySelector('h2,h3')||target
  focusTarget.tabIndex=-1
  focusTarget.focus({preventScroll:true})
  target.scrollIntoView({block:'start'})
  listAnchor={id:allTopics.includes(id)?id:chapters[Number(id.slice(8))].ids[0],y:scrollY}
}
function dialog(title,html){
  Notes.pause()
  modal.className=''
  modal.innerHTML=`<div class="dialoghead"><h2 id="title">${title}</h2><button class="close" aria-label="Close" onclick="modal.close()">${closeIcon}</button></div>${html}`
  if(!modal.open)modal.showModal()
  else modal.querySelector('.close').focus({preventScroll:true})
  modal.scrollTop=0
}
modal.addEventListener('click',e=>{
  if(e.target!==modal||savingMonth)return
  const r=modal.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()
})
function openMenu(){
  dialog('Menu',`<nav class="options" aria-label="Session menu">
    <button onclick="Account.open()">${icon('M5 21v-2a7 7 0 0 1 14 0v2M12 3a4 4 0 1 0 .01 0')}Account &amp; partner</button>
    <button onclick="Account.privacy()">${lock}Privacy &amp; data</button>

    <button onclick="contents()">${menuIcon}Contents</button>
    <button class="formatShortcut" onclick="modal.close();setFormat(!guided)">${guided?menuIcon:playIcon}Switch to ${guided?'List':'Guided'}</button>
    <button onclick="Notes.menu()">${Notes.mic}Voice notes &amp; drafts</button>
    <button onclick="toggleFocus()">${focusIcon}Focus mode<kbd>F</kbd></button>
    ${fullAvailable()?`<button onclick="toggleFull()">${fullIcon}${el('full').title}<kbd>Shift + F</kbd></button>`:''}
    <button onclick="takeBreak()">${breakIcon}Five-minute break<kbd>B</kbd></button>
    <button onclick="openHistory()">${calendarIcon}Check-in history</button>
    <button onclick="switchMotion();openMenu()">${icon('M8 5v14M16 5v14')}${pauseMotion?'Play animation':'Pause animation'}</button>
    <button onclick="reviewMarks()">${bookmark}Revisit (${marks.size})</button>
    <button onclick="toggleHints()">${icon('M4 6h16M4 12h10M4 18h7M19 12v8M15 16h8')}<span id="all">Show all prompts</span></button>
    <button onclick="jump('date')">${star}Date ideas</button>
    <button onclick="guide()">${icon('M12 2a10 10 0 1 0 .01 0M12 11v6M12 7v.4')}How it works</button>
    <button onclick="finish()">${icon('M4 12l5 5L20 6')}Finish check-in</button>
  </nav><p class="menuNote">${lock} Listening is off by default. You choose what to save.</p>`)
  syncHints()
}
function contents(){
  const links=view==='quick'?quickIds.map(id=>`<button onclick="jump('${id}')">${topics[id].name}</button>`).join(''):
    chapters.map((c,i)=>`<div class="toc group${i}"><button onclick="jump('chapter-${i}')">${chapterName(c)}</button>
      <div class="sublinks">${c.ids.map(id=>`<button onclick="jump('${id}')">${topics[id].name}</button>`).join('')}</div></div>`).join('')
  dialog('Contents',`<nav class="tocList" aria-label="Jump to a topic">${links}
    <button onclick="reviewMarks()">${bookmark}Revisit (${marks.size})</button>
    <button onclick="jump('date')">${star}Date ideas</button>
    <button onclick="modal.close();if(focusMode)toggleFocus();window.scrollTo(0,0);el('mode-'+view).focus({preventScroll:true})">Choose session length</button>
    </nav>`)
}
function markTopic(id){
  const adding=!marks.has(id)
  if(adding)marks.add(id)
  else marks.delete(id)
  const btn=el('mark-'+id)
  btn.setAttribute('aria-pressed',String(adding))
  btn.title=adding?'Remove from Revisit':'Discuss further'
  if(!pauseMotion)btn.querySelector('svg').animate([{transform:'scale(1)'},{transform:'scale(1.3) rotate(-7deg)'},{transform:'scale(1)'}],{duration:370})
  if(!modal.open)notifyUser(adding?'Saved for this check-in':'Removed from Revisit')
  updateRecap()
}
function markedList(inDialog,ids=[...marks]){
  return ids.map(id=>`<div class="markedItem">
    <button class="jump" onclick="jump('${id}')"><b>${topics[id].name}</b>
    <span>${topics[id].question}</span>${!available().includes(id)?'<small>Opens in Monthly</small>':''}</button>
    <button class="close" aria-label="Remove ${topics[id].name} from revisit list" onclick="removeMark('${id}',${inDialog})">${closeIcon}</button>
  </div>`).join('')
}
function updateRecap(){
  const page=el('recap')
  const otherMarks=[...marks].filter(id=>id!=='next'&&id!=='surprise')
  page.hidden=!otherMarks.length||(guided&&current!=='next')
  page.innerHTML=otherMarks.length&&guided?`<button class="recapBtn" onclick="reviewMarks()">${bookmark} Revisit ${otherMarks.length} earlier ${otherMarks.length===1?'topic':'topics'}</button>`:otherMarks.length?`<h3 tabindex="-1">Worth coming back to</h3><p>Return to a topic only if you still need to.</p>${markedList(false,otherMarks)}`:''
  document.querySelector('.count').textContent=marks.size
  document.querySelector('.count').hidden=!marks.size
  el('revisit').classList.toggle('active',marks.size>0)
  el('revisit').setAttribute('aria-label',marks.size?'Revisit ('+marks.size+')':'Revisit')
}
function removeMark(id,inDialog){
  const list=inDialog?modal:el('recap')
  const next=[...list.querySelectorAll('.markedItem .close')].findIndex(b=>b.getAttribute('aria-label')==='Remove '+topics[id].name+' from revisit list')
  const scroll=modal.scrollTop
  markTopic(id)
  if(inDialog){reviewMarks();modal.scrollTop=scroll}
  const items=list.querySelectorAll('.markedItem .close')
  const fallback=inDialog?modal.querySelector('.close'):el('q-next')
  ;(items[Math.min(next,items.length-1)]||fallback).focus({preventScroll:true})
}
function reviewMarks(){
  dialog('Revisit',marks.size?`<p>Pick a question to return to it. Earlier topics appear again before the final question.</p>${markedList(true)}<button class="secondary wide" onclick="modal.close()">Keep talking</button>`:
    '<p>Select the bookmark beside any question to revisit it later in this conversation.</p><p>The list clears when you finish, refresh or leave this page.</p><button class="primary wide" onclick="modal.close()">Back to our conversation</button>')
}
function clearSession(silent=false,recorded=false){
  if(modal.open)modal.close()
  modal.innerHTML=''
  Notes.reset()
  resetSessionTools()
  marks.clear()
  listAnchor=null
  resetDates()
  dateFilter='Any'
  view='monthly'
  current='appreciate'
  init()
  el('announcer').textContent=''
  if(!silent){
    window.scrollTo(0,0)
    closingScreen(true,recorded)
  }
}
function guide(sources=false){
  const how=`<p><b>${modes[view].title} · ${modes[view].time}</b><br>${modes[view].intro}</p><p>Answer for yourself, then switch. Open a prompt only if you get stuck. It’s fine to remember the same month differently.</p>
  <p>When you hear something surprising, try “What was that like for you?” Ask whether your partner wants to be heard or would like help.</p>
  <p>Take one concern at a time. If things get tense, agree when to come back and take a break.</p>
  <p>The bookmark beside a question adds it to <b>Revisit</b>. Switching lengths keeps your list. Finishing, refreshing or leaving the page clears it.</p>
  <p>In <b>Guided</b>, use Next question, Back or the left and right keys. Select a section name to jump. Switch to <b>List</b> for the whole conversation. Click a question there to open it in Guided. This browser remembers your view.</p>
  <p>Pick a prompt topic to reveal a single suggestion. <b>Already covered</b> moves on and marks the topic for this session. Select it again to undo.</p>
  <p>Press <b>F</b> to focus or <b>B</b> for a five-minute break. Select play beside the estimated time to start the optional timer. Pause it anytime. Breaks exclude time automatically.</p><p>Finishing lets you record the month in <b>History</b>. You can mark an earlier month or undo a check-in there. Each month you complete adds a one-of-a-kind keepsake to your picture of the year. Bookmarks clear when you finish.</p><p>For optional notes, use the pencil or microphone. The pencil opens a small notes window. The microphone is for AI transcription and summary, which are in private beta. Select it to ask for access. Pause for anything you’d like to keep off the page. Only approved notes go to ${Account.destination()}. Guest history clears on reload. Drafts disappear if you reload or leave.</p>`
  dialog(sources?'Research & sources':'A conversation for two',sources?references:how+'<details><summary>Research & sources</summary>'+references+'</details>')
  modal.querySelectorAll('a').forEach(a=>{a.target='_blank';a.rel='noreferrer'})
}
window.addEventListener('pagehide',()=>clearSession(true))
window.addEventListener('pageshow',e=>{if(e.persisted){clearSession(true);Couple.load();loadHistory();window.scrollTo(0,0)}})
init()
Notes.setupDock()
setupSession()
Account.ready.then(()=>{Account.paint();Couple.load();loadHistory()})
