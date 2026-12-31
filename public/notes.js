// Drafts, temporary recognition results and consent last for this page only.
const Notes=(()=>{
  const mic=icon('M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 10v1a7 7 0 0 0 14 0v-1M12 18v4M9 22h6',19)
  const pencil=icon('M15 5l4 4M4 20l4-1L21 6l-3-3L5 16z',19)
  const sound='<span class="sound" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>'
  const fields=new Map()
  const plan=monthPlan()
  let refreshIdeas
  let enabled=false, agreed=false, state='paused', problem='', generation=0
  let summaryJob, heardTimeout, agreedSteps=[]
  let docked=false, small=false, typedAt=0
  function entry(id){
    if(!fields.has(id))fields.set(id,{text:'',lines:[],source:'',heard:[],base:''})
    return fields.get(id)
  }
  const live=()=>state!=='paused'
  const count=()=>[...fields.values()].filter(f=>f.text.trim()||f.lines.length).length
  function paint(){
    const bar=el('noteBar'), voice=el('voiceControl'), notes=el('noteControl')
    const recording=live(), ready=agreed&&guided
    const action=recording?'Pause':problem?'Mic help':ready?'Resume':'Voice notes'
    const display=state==='starting'?'Starting':recording?'Listening':ready&&!problem?'Paused':''
    const status=display?display+' · '+action:action
    const label=status+' '+count()+' '+enabled+' '+docked+' '+agreed
    if(bar.dataset.label===label)return
    bar.dataset.label=label
    bar.dataset.state=state
    bar.classList.toggle('enabled',enabled)
    voice.title=recording?'Pause listening':problem?'Check microphone setup':ready?'Resume listening':'Voice notes'
    voice.setAttribute('aria-label',display?display+' · '+voice.title:voice.title)
    voice.innerHTML=recording?sound:mic
    bar.classList.toggle('paused',ready&&!recording)
    notes.title=docked?'Hide notes':agreed?'Review notes':'Notes'
    notes.setAttribute('aria-label','Notes'+(count()?', '+count()+' questions with notes':''))
    notes.setAttribute('aria-expanded',String(docked))
    notes.innerHTML=pencil+(count()?'<b>'+count()+'</b>':'')
  }
  const errors={
    'not-allowed':'Microphone access was denied. Check the site’s microphone permission and your laptop’s privacy settings, then try again.',
    'service-not-allowed':'This browser blocked on-device speech. Check the English language pack and your site permissions.',
    'audio-capture':'No microphone was available. Check your laptop’s input settings.',
    'language-not-supported':'English speech recognition isn’t installed. Check your language pack or try a different browser.',
    'interrupted':'Listening stopped. Check your microphone and try again.',
    'blocked':'This window blocks microphone access. Open Tandem directly in a desktop browser.',
    'unavailable':'This browser can’t use on-device speech here. Try opening Tandem directly in the latest desktop Chrome, or type notes instead.',
    'apple-off':'Safari couldn’t start speech recognition. Turn on Siri or Dictation in your device settings, allow the microphone for this site, then try again.'
  }
  const listener=VoiceEngine.session((id,line)=>{
    const f=entry(id)
    f.lines.push(line)
    f.heard.push(line)
    paint()
    if(id===current&&live()){
      const bar=el('noteBar')
      bar.classList.add('heard')
      clearTimeout(heardTimeout)
      heardTimeout=setTimeout(()=>bar.classList.remove('heard'),1800)
    }
  },(next,error)=>{
    state=next
    if(next==='paused')el('noteBar').classList.remove('heard')
    if(error){
      problem=error==='service-not-allowed'&&VoiceEngine.usesApple()?errors['apple-off']:errors[error]||errors.interrupted
      agreed=false
      if(!document.hidden&&!modal.open)setup()
    }
    paint()
  })
  function pause(){
    if(live())listener.pause()
  }
  function reset(){
    showDock(false)
    VoiceEngine.acceptApple(false)
    enabled=agreed=false
    problem=''
    stopSummaries()
    listener.pause(false)
    fields.clear()
    agreedSteps=[]
    plan.reset()
    refreshIdeas=null
    paint()
  }
  function onQuestion(){
    if(live()){
      if(!guided){pause();notifyUser('Listening paused in List')}
      else listener.follow(current)
    }
    // Keep typing in place when a question changes from the keyboard or a button.
    if(docked){
      const box=el('dockText'), typing=document.activeElement===box||Date.now()-typedAt<600
      syncDock()
      if(typing)setTimeout(()=>{if(docked&&!modal.open)box.focus({preventScroll:true})},0)
    }
    paint()
  }

  // A small notes window beside the conversation. It edits the same drafts.
  const dockTopic=()=>guided?current:listPosition()
  let dockId=''
  function syncDock(){
    if(!docked)return
    dockId=dockTopic()
    const box=el('dockText'), text=entry(dockId).text
    el('dockTopic').textContent=topics[dockId].name
    if(box.value!==text)box.value=text
  }
  function shrink(on){
    small=on
    const button=el('dockMini')
    el('noteDock').classList.toggle('mini',on)
    document.body.classList.toggle('noting',docked&&!on)
    button.title=on?'Open notes':'Minimize notes'
    button.setAttribute('aria-label',button.title)
    button.setAttribute('aria-expanded',String(!on))
  }
  function minimize(on=!small){
    shrink(on)
    el(on?'dockMini':'dockText').focus({preventScroll:true})
  }
  function showDock(show){
    if(docked===show)return
    docked=show
    el('noteDock').hidden=!show
    shrink(false)
    if(show){
      if(!live())materialize()
      syncDock()
      if(guided)positionStage()
      else if(innerWidth<=900)el(dockId).scrollIntoView({block:'start'})
      el('dockText').focus({preventScroll:true})
    }
    paint()
  }
  // Typing is the alternative to listening. With voice notes on, the pencil reviews drafts.
  function toggleDock(){
    if(docked&&small)return minimize(false)
    if(agreed&&!docked)return edit()
    showDock(!docked)
    if(!docked)el('noteControl').focus({preventScroll:true})
  }
  function setupDock(){
    const box=el('dockText')
    box.oninput=()=>{
      const f=entry(dockId)
      f.text=box.value
      f.prefix=f.pending=f.source=''
      if(f.text.trim())enabled=true
      paint()
    }
    box.onblur=()=>{typedAt=Date.now()}
    el('noteDock').addEventListener('keydown',e=>{
      if(e.key!=='Escape')return
      e.stopPropagation()
      if(!small)minimize(true)
    })
    el('noteDock').addEventListener('click',e=>{
      if(small&&!e.target.closest('button'))minimize(false)
    })
    // In List, follow the question being read, but never swap a note mid-sentence.
    window.addEventListener('scroll',()=>{
      if(docked&&!guided&&document.activeElement!==box)syncDock()
    },{passive:true})
    // Lift the window above an on-screen keyboard.
    const view=window.visualViewport
    const lift=()=>el('noteDock').style.setProperty('--keyboard',Math.max(0,innerHeight-view.height-view.offsetTop)+'px')
    view?.addEventListener('resize',lift)
    view?.addEventListener('scroll',lift)
  }
  function start(){
    if(document.hidden)return
    if(modal.open)modal.close()
    showDock(false)
    if(!guided)setFormat(true)
    enabled=agreed=true
    problem=''
    listener.follow(current)
  }
  function toggle(){
    if(live()){pause();notifyUser('Listening paused');return}
    if(agreed&&guided&&!problem)return start()
    setup()
  }
  // Everyone else can ask to join the beta, or type instead.
  async function invitation(){
    await Account.betaChecked
    if(Account.beta())return setup()
    dialog('AI notes are in beta',`<p>AI transcription and summary are only available to beta users for now. Leave your email to ask for access.</p>
      <form id="betaForm"><label>Your email<input id="betaEmail" type="email" autocomplete="email" required maxlength="254" placeholder="you@example.com"></label>
      <button class="wide primary">Request access</button></form>
      <p id="betaStatus" role="status" hidden></p>
      <p class="finePrint">We’ll only use it to manage beta access. If you’re approved, sign in to Tandem with this email. Already approved? Make sure you’re signed in.</p>
      <button class="wide" id="typeInstead">Type notes instead</button>`)
    modal.className='accountDialog'
    el('typeInstead').onclick=()=>{modal.close();showDock(true)}
    const form=el('betaForm'), field=el('betaEmail'), status=el('betaStatus'), send=form.querySelector('button')
    field.value=Account.email()
    form.onsubmit=async event=>{
      event.preventDefault()
      send.disabled=true
      status.hidden=false
      status.textContent='Sending…'
      try{
        await Account.requestBeta(field.value.trim())
        form.hidden=true
        status.textContent='Thank you. Your request is in, and we’ll review it.'
      }catch{
        send.disabled=false
        status.textContent='We couldn’t send your request. Check your email address and try again.'
      }
    }
  }
  function setup(){
    if(!Account.beta())return invitation()
    const apple=VoiceEngine.usesApple()
    dialog('Voice notes',`<p>In Guided, talk as you normally would. Tandem drafts key excerpts under the question on screen. Select Pause for anything you’d like to keep off the page.</p>
      <div class="voiceCheck"><div id="voiceStatus" role="status">${apple?'Checking Safari speech recognition…':'Checking on-device English speech…'}</div>
      <button id="installSpeech" class="secondary wide" hidden></button></div>
      <p class="finePrint">${apple?'Safari uses Apple’s speech recognition. Your audio may be sent to Apple to turn it into text.':'Speech is processed on this device.'} Tandem keeps no audio file. Leaving clears your drafts. Only notes you approve go to ${Account.destination()}.</p>
      <div id="consent" hidden>
        <label class="agree"><input type="checkbox" id="bothAgree">${apple?'We both agree to listening for this check-in, and to Apple processing our speech.':'We both agree to listening for this check-in.'}</label>
        <button class="primary wide" id="startListening" disabled>${guided?'Start listening':'Open Guided & start listening'}</button>
      </div>
      <button class="wide" id="typeInstead">Type notes instead</button>`)
    modal.className='voiceDialog'
    const status=el('voiceStatus'), install=el('installSpeech'), consent=el('consent')
    const begin=el('startListening'), both=el('bothAgree')
    el('typeInstead').onclick=()=>{agreed=false;modal.close();showDock(true)}
    both.onchange=()=>{begin.disabled=!both.checked}
    begin.onclick=()=>{
      if(!both.checked||consent.hidden||!modal.open||!begin.isConnected)return
      VoiceEngine.acceptApple(apple)
      start()
    }
    function show(statusKey){
      if(!status.isConnected||!modal.open)return
      install.hidden=consent.hidden=true
      if(statusKey==='available'){
        status.textContent=problem||'English speech is ready on this device.'
        consent.hidden=false
      }else if(statusKey==='apple'){
        status.textContent=problem||'Safari can take voice notes. It will ask to use your microphone and speech recognition.'
        consent.hidden=false
      }else if(statusKey==='downloadable'||statusKey==='downloading'){
        status.textContent=statusKey==='downloadable'?'Set up the browser’s English speech pack once. This may require a download.':'Your browser is preparing the English speech pack.'
        install.hidden=false
        install.disabled=false
        install.textContent=statusKey==='downloadable'?'Set up English speech':'Check again'
        install.onclick=async()=>{
          install.disabled=true
          status.textContent='Preparing on-device speech…'
          try{
            if(statusKey==='downloadable'&&!await VoiceEngine.install())throw Error()
            show(await VoiceEngine.availability())
          }catch{
            status.textContent='Setup didn’t finish. Check your connection and browser settings, then retry.'
            install.disabled=false
          }
        }
      }else status.textContent=errors[statusKey]||errors.unavailable
    }
    VoiceEngine.availability().then(show)
  }

  // Turn new speech into editable excerpts. Existing edits are kept on revisits.
  function materialize(){
    for(const f of fields.values()){
      if(!f.lines.length)continue
      const selected=VoiceEngine.highlights(f.lines)
      if(selected){
        if(!f.source)f.base=f.text.trim()
        f.prefix=f.text.trim()
        f.pending=f.lines.join(' ').slice(-11500)
        f.text=[f.prefix,selected].filter(Boolean).join('\n')
        f.source='Key excerpts'
      }
      f.lines=[]
    }
    paint()
  }
  function askDiscard(finishing){
    dialog('Discard these drafts?',`<p>This clears this check-in’s voice and typed drafts from the page. Any notes already in History will stay there.</p>
      <button class="primary wide" id="confirmDiscard">Discard drafts${finishing?' & continue':''}</button>
      <button class="wide" id="cancelDiscard">Keep drafts</button>`)
    el('cancelDiscard').onclick=()=>edit(finishing)
    el('confirmDiscard').onclick=()=>{
      reset()
      if(finishing)closingScreen(false,false)
      else modal.close()
    }
  }
  function row(id,key){
    const title=id==='plan'?'The month ahead':topics[id].name
    const question=id==='plan'?'Our shared priorities and individual steps':id==='surprise'?monthlyPick(new Date(+key.slice(0,4),+key.slice(5)-1,1)):topics[id].question
    return `<div class="noteRow">
      <label for="draft-${id}">${title}</label>
      <span class="origin" id="source-${id}"></span>
      <div class="rowPrompt" id="prompt-${id}">${question}</div>
      <textarea id="draft-${id}" aria-describedby="prompt-${id}" spellcheck="false" autocomplete="off" autocorrect="off" maxlength="4000" rows="2" placeholder="Add a note or leave blank"></textarea>
      <button class="emptyNote" id="clear-${id}" aria-label="Clear ${title} note" hidden>Clear</button>
    </div>`
  }
  function fill(id,f){
    const field=el('draft-'+id), source=el('source-'+id), clear=el('clear-'+id)
    function resize(){
      field.style.height='auto'
      field.style.height=Math.min(260,Math.max(66,field.scrollHeight+3))+'px'
    }
    function sync(){
      source.textContent=f.source||''
      clear.hidden=!f.text
      resize()
    }
    field.value=f.text
    field.oninput=()=>{
      f.text=field.value
      f.prefix=f.pending=f.source=''
      refreshIdeas?.()
      sync()
      paint()
    }
    clear.onclick=()=>{
      field.value=''
      field.oninput()
      field.focus({preventScroll:true})
    }
    sync()
  }
  function clean(ids,source){
    const notes={}
    for(const id of ids){
      const text=source.get(id).text.trim()
      if(text)notes[id]=text
    }
    return notes
  }
  function alertUser(text){
    const message=el('saveMessage')
    message.textContent=text
    message.hidden=false
    message.scrollIntoView({block:'nearest'})
  }
  const promptError='<p id="saveMessage" role="alert" hidden></p>'
  async function read(key){
    const res=await Account.request('read',{month:key})
    if(!res.ok)throw Error()
    const data=await res.json()
    if(data.month!==key||!data.notes)throw Error()
    return data
  }
  function edit(finishing=false,planOnly=false){
    pause()
    enabled=true
    materialize()
    const key=currentMonth
    const ids=allTopics.filter(id=>available().includes(id)||fields.get(id)?.text)
    const active=guided?current:listPosition()
    if(!finishing&&ids.includes(active))ids.unshift(...ids.splice(ids.indexOf(active),1))
    const existing=notedMonths.has(key)
    const compact=finishing&&(planOnly||!!plan.text()||ids.some(id=>entry(id).text.trim()))
    const shown=ids.filter(id=>!compact||entry(id).text.trim())
    const blank=ids.filter(id=>!shown.includes(id))
    const info=finishing?'Check the wording together. Clear anything you don’t want to keep. Saving marks '+labelFor(key)+' complete and adds these notes to '+Account.destination()+'.':'These drafts stay on this page until you finish. Leaving or reloading clears them.'
    dialog(finishing?'Review your notes':'Our drafts',`<p>${info}</p>
      ${!finishing?'<button class="secondary wide" id="enableVoice"></button>':''}
      ${existing&&finishing?'<p class="finePrint">This month already has notes. New notes will be added below the earlier ones.</p>':''}
      ${finishing?'<div id="aiSummary"></div>':''}
      <div id="summaryStatus" class="finePrint" role="status"></div>
      <div class="noteRows">${shown.map(id=>row(id,key)).join('')}</div>
      ${blank.length?`<details class="moreNotes"><summary>Add notes for ${blank.length} more ${blank.length===1?'question':'questions'}</summary>${blank.map(id=>row(id,key)).join('')}</details>`:''}
      ${finishing?'<section id="monthPlan"></section>':''}
      ${promptError}
      <div class="noteActions">${finishing?
        '<button class="primary wide" id="saveBtn">Save notes &amp; finish</button>':
        '<button class="primary wide" id="keepDraft">Back to conversation</button>'}
        <button id="discardDraft" class="wide">${finishing?'Finish without these notes':'Turn off notes & discard drafts'}</button>
      </div>`)
    modal.className='noteEditor'
    for(const id of ids)fill(id,entry(id))
    refreshIdeas=finishing?plan.mount(()=>clean(ids,fields),()=>agreedSteps):null
    if(finishing&&!compact&&agreed){
      const warning=document.createElement('p')
      warning.className='finePrint'
      warning.textContent='No clear speech was captured. You can type anything you want to remember, or finish without notes.'
      el('summaryStatus').before(warning)
    }
    if(!finishing){
      const btn=el('enableVoice')
      btn.innerHTML=mic+(agreed&&guided?' Resume listening':' Set up voice notes')
      btn.onclick=toggle
      el('keepDraft').onclick=()=>modal.close()
    }else{
      const save=el('saveBtn')
      save.onclick=async()=>{
        if(save.disabled||savingMonth)return
        const notes=clean(ids,fields)
        if(plan.text())notes.plan=plan.text()
        if(!Object.keys(notes).length)return alertUser('There are no notes to save. Add one or discard the drafts to finish without notes.')
        stopSummaries()
        let revision=null
        if(existing){
          save.textContent='Checking earlier notes…'
          modal.querySelectorAll('button,textarea').forEach(b=>b.disabled=true)
          try{
            const previous=await read(key)
            if(!save.isConnected||!modal.open)return
            revision=previous.revision
            for(const [id,text] of Object.entries(previous.notes)){
              // A retry after a lost response should not duplicate a saved draft.
              const added=notes[id]
              notes[id]=!added||text===added||text.endsWith('\n\n'+added)?text:text+'\n\n'+added
            }
          }catch{
            if(save.isConnected)alertUser('Unable to check earlier notes. Your drafts are here. Please try again.')
            return
          }finally{
            if(save.isConnected){
              save.textContent='Save notes & finish'
              modal.querySelectorAll('button,textarea').forEach(b=>b.disabled=false)
            }
          }
        }
        if(Object.values(notes).some(t=>t.length>4000))return alertUser('A topic exceeds 4,000 characters for the month. Shorten it before saving.')
        saveMonth(key,true,true,{notes,revision})
      }
    }
    el('discardDraft').onclick=()=>askDiscard(finishing)
    if(finishing&&Account.summaries?.()&&ids.some(id=>entry(id).heard.length))offerAI(ids)
    else offerSummaries(ids)
  }

  // Summaries require a separate action. Keep the excerpts when the model is
  // missing, fails, or the couple starts editing while it is working.
  function stopSummaries(){
    generation++
    summaryJob?.abort()
    summaryJob=null
  }
  // Beta. Sends recognised text, never audio or typed notes, after both agree.
  function offerAI(ids){
    stopSummaries()
    const ticket=generation, host=el('aiSummary')
    const active=()=>generation===ticket&&modal.open&&host.isConnected
    host.innerHTML=`<h3>Summarize with AI <span>Beta</span></h3>
      <p class="finePrint">Get a short draft for each question instead of excerpts. This sends the text of what Tandem heard to Anthropic, which makes the Claude AI. Your audio and typed notes aren’t sent. Anthropic normally deletes the text within 30 days, with exceptions for policy or legal reasons, and doesn’t train on it by default.</p>
      <button class="secondary wide" id="aiButton">We both agree · Summarize</button>
      <p id="aiStatus" class="finePrint" role="status" hidden></p>`
    const button=el('aiButton'), status=el('aiStatus')
    const say=text=>{status.hidden=false;status.textContent=text}
    button.onclick=async()=>{
      if(!active()||savingMonth)return
      const topicsHeard=Object.fromEntries(ids.filter(id=>entry(id).heard.length).map(id=>[id,entry(id).heard.join(' ')]))
      const controller=summaryJob=new AbortController()
      const timer=setTimeout(()=>controller.abort(),95000)
      button.disabled=true
      say('Writing your summary. This can take up to a minute.')
      try{
        const result=await Account.summarize(topicsHeard,controller.signal)
        if(!active())return
        for(const id of ids){
          const summary=result.notes[id]
          if(!summary)continue
          const f=entry(id)
          // Replace untouched drafts. Anything typed or edited stays, with the summary below it.
          const kept=f.source?f.base:f.text.trim()
          f.text=[kept,summary].filter(Boolean).join('\n').slice(0,4000)
          f.base=kept
          f.prefix=f.pending=''
          f.source='AI draft'
          fill(id,f)
          const more=el('draft-'+id).closest('details')
          if(more)more.open=true
        }
        agreedSteps=result.plan||[]
        refreshIdeas?.()
        paint()
        button.hidden=true
        say(Object.keys(result.notes).length?'Your drafts are below. Check them together. AI can miss things or get them wrong, and it doesn’t know who said what.':'There wasn’t enough to summarize. Your notes are unchanged.')
      }catch{
        if(active()){
          button.disabled=false
          say('The summary didn’t work. Your notes are unchanged. You can try again or save them as they are.')
        }
      }finally{clearTimeout(timer)}
    }
  }

  async function offerSummaries(ids){
    stopSummaries()
    const ticket=generation, status=el('summaryStatus')
    const active=()=>generation===ticket&&modal.open&&status.isConnected
    const pending=ids.filter(id=>entry(id).pending)
    if(!pending.length)return
    status.textContent='Key excerpts are short selections of what the microphone heard. Check them for mistakes.'
    const model=window.Summarizer
    const eligible=pending.filter(id=>entry(id).pending.split(/\s+/).length>=35)
    if(!model||!eligible.length)return
    const options={type:'key-points',format:'plain-text',length:'short',expectedInputLanguages:['en'],expectedContextLanguages:['en'],outputLanguage:'en'}
    let availability
    try{availability=await model.availability(options)}catch{return}
    if(!active()||!['available','downloadable','downloading'].includes(availability))return
    const button=document.createElement('button')
    button.className='wide secondary'
    button.textContent=availability==='available'?'Summarize longer answers on device':'Download local AI model & summarize'
    status.append(button)
    button.onclick=async()=>{
      if(!active()||savingMonth)return
      const controller=summaryJob=new AbortController()
      const {signal}=controller
      const timer=setTimeout(()=>controller.abort(),availability==='available'?45000:240000)
      let instance, changed=0
      status.textContent='Preparing on-device summaries…'
      try{
        instance=await model.create({...options,signal,monitor(m){
          m.addEventListener('downloadprogress',e=>{
            if(active())status.textContent='Downloading local model · '+Math.round(e.loaded*100)+'%'
          })
        }})
        for(const id of eligible){
          if(!active()||signal.aborted)break
          const f=entry(id), pending=f.pending
          if(!pending)continue
          status.textContent='Summarizing '+topics[id].name+'…'
          try{
            const result=await instance.summarize(pending,{signal,context:'Two people discussing '+topics[id].name+'. Preserve uncertainty. Only include explicit plans. Avoid assigning names.'})
            if(!result.trim()||!active()||signal.aborted||pending!==f.pending)continue
            f.text=[f.prefix,result.trim()].filter(Boolean).join('\n')
            f.source='AI draft'
            f.pending=''
            fill(id,f)
            refreshIdeas?.()
            changed++
          }catch{}
        }
      }catch{}finally{
        clearTimeout(timer)
        instance?.destroy()
        if(active())status.textContent=changed?'Review AI drafts together. They can miss details or misinterpret a plan.':'Summaries were unavailable. Your excerpts are still here.'
      }
    }
  }

  async function history(key){
    dialog(labelFor(key),'<p role="status" id="loadingNotes">Loading notes…</p>')
    const marker=el('loadingNotes')
    let data
    try{data=await read(key)}catch{
      if(marker.isConnected&&modal.open){
        dialog('Notes unavailable','<p>Check your connection and sign-in, then try again.</p><button class="wide secondary" onclick="openHistory()">Back to history</button>')
      }
      return
    }
    if(!marker.isConnected||!modal.open)return
    if(!data.revision){notedMonths.delete(key);return editMonth(key)}
    const ids=['plan',...allTopics].filter(id=>data.notes[id])
    const saved=new Map(ids.map(id=>[id,{text:data.notes[id]}]))
    const back=()=>showYear(+key.slice(0,4),key)
    function render(){
      dialog(labelFor(key),`${Keepsake.button(key)}<p>${Account.label()} notes · Edit any entry or clear it to remove it. To undo the check-in, delete its notes first.</p>
        <div class="noteRows">${ids.map(id=>row(id,key)).join('')}</div>
        ${promptError}
        <div class="noteActions"><button class="primary wide" id="saveBtn">Save changes</button>
        <button class="wide" id="backHistory">Back to history</button>
        <button class="wide danger" id="deleteNotes">Delete notes</button></div>`)
      modal.className='noteEditor'
      Keepsake.paint(modal)
      ids.forEach(id=>fill(id,saved.get(id)))
      el('backHistory').onclick=back
      el('deleteNotes').onclick=confirmDelete
      el('saveBtn').onclick=()=>{
        const notes=clean(ids,saved)
        if(!Object.keys(notes).length)return confirmDelete()
        saveMonth(key,true,false,{notes,revision:data.revision})
      }
    }
    function confirmDelete(){
      dialog('Delete these notes?',`<p>All notes for ${labelFor(key)} will be removed from ${Account.shared()?'shared History for both partners':'this history'}. The month will stay marked complete.</p>${promptError}
        <button class="wide primary" id="saveBtn">Delete all notes for ${labelFor(key)}</button>
        <button class="wide" id="keepNotes">Cancel</button>`)
      el('keepNotes').onclick=render
      el('saveBtn').onclick=()=>saveMonth(key,true,false,{notes:{},revision:data.revision})
    }
    render()
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  document.getElementById('modal').addEventListener('close',()=>{
    if(modal.open)return
    stopSummaries()
    refreshIdeas=null
    syncDock()
    if(modal.classList.contains('noteEditor'))modal.replaceChildren()
  })
  window.addEventListener('beforeunload',event=>{
    if(enabled&&(count()||plan.text())){
      event.preventDefault()
      event.returnValue=true
    }
  })
  return {mic,reset,edit,toggleDock,minimize:()=>minimize(),setupDock,history,toggle,pause,onQuestion,menu:()=>enabled?edit():setup(),enabled:()=>enabled}
})()
