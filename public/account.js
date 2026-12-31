// Account sessions use Supabase Auth. Guest content never leaves this page.
const Account=(()=>{
  const db=window.tandemDB
  let loading=true
  let user=null, spaces=null, selected=null, failed=false, working=false
  let temporaryProfile=null
  const temporary=new Map()
  const guest=()=>!user
  const shared=()=>!!selected&&spaces?.shared===selected
  const label=()=>guest()?'Guest':shared()?'Shared':'Personal'
  const destination=()=>guest()?'this tab until you reload or leave':shared()?'your shared History, visible to both partners':'your personal History'
  const scopeKey='tandem.selected'
  async function rpc(action,details={},signal){
    if(!db||!user)throw Error('Sign in first')
    const payload={...details,space:selected}
    const {data,error}=await db.rpc('tandem',{action,payload}).abortSignal(signal||AbortSignal.timeout(15000))
    if(error)throw Error('Could not update this space')
    return data
  }
  async function boot(){
    if(!db)return
    try{
      const {data,error}=await db.auth.getSession()
      if(error)throw error
      user=data.session?.user||null
      if(!user)return
      spaces=await rpc('account')
      selected=spaces.shared&&sessionStorage.getItem(scopeKey)===spaces.shared?spaces.shared:spaces.personal
    }catch{failed=true}
  }
  const ready=boot().finally(()=>{loading=false})
  // Voice notes and AI summaries are a private beta. The server decides who has access.
  let beta=false, summaries=false
  async function summarize(topics,signal){
    const {data}=await db.auth.getSession()
    const token=data.session?.access_token
    if(!token)throw Error()
    const r=await fetch('/api/summarize',{method:topics?'POST':'GET',signal,cache:'no-store',
      headers:{Authorization:'Bearer '+token,...(topics?{'Content-Type':'application/json'}:{})},
      ...(topics?{body:JSON.stringify({topics})}:{})})
    if(!r.ok)throw Error()
    return r.json()
  }
  const betaChecked=ready.then(async()=>{
    if(!user||failed)return
    const access=await summarize(null,AbortSignal.timeout(20000))
    beta=access.beta===true
    summaries=access.summaries===true
  }).catch(()=>{})
  // Saved notes can be very personal, so ask once for clear agreement before storing any.
  let consent=true, waiting
  const consentChecked=ready.then(async()=>{
    if(!user||failed)return
    const {data,error}=await db.rpc('tandem_consent',{agree:false}).abortSignal(AbortSignal.timeout(15000))
    if(!error&&data===false){
      consent=false
      askConsent()
      el('modal').addEventListener('close',()=>{if(!consent&&!modal.open)askConsent()})
    }
  }).catch(()=>{})
  function askConsent(){
    screen('Before you begin',`<p>Tandem keeps the notes you choose to save, so you can look back on them. They can be very personal, so we ask first.</p>
      <p>You can download your notes or delete everything at any time. Read the <a href="privacy.html" target="_blank" rel="noreferrer">privacy policy</a>.</p>
      <form id="consentForm"><label class="agree"><input type="checkbox" required id="consentBox"><span>I’m 18 or over, and I agree to Tandem storing what I save, including anything about our sex life or health.</span></label>
      <button class="wide primary">Agree &amp; continue</button></form>
      <button class="wide" id="declineConsent">No thanks, sign me out</button>`)
    modal.classList.add('mustAnswer')
    el('consentForm').onsubmit=run(async()=>{
      const {data,error}=await db.rpc('tandem_consent',{agree:true}).abortSignal(AbortSignal.timeout(15000))
      if(error||data!==true)throw Error()
      consent=true
      modal.close()
      if(waiting)waiting()
    },'We couldn’t save your answer. Check your connection and try again.')
    el('declineConsent').onclick=run(async()=>{
      await db.auth.signOut({scope:'local'})
      consent=true
      resetPage(null)
    })
  }
  async function requestBeta(email){
    if(!db)throw Error()
    const {error}=await db.rpc('tandem_request_beta',{address:email}).abortSignal(AbortSignal.timeout(15000))
    if(error)throw Error()
  }
  window.addEventListener('pagehide',()=>{temporary.clear();temporaryProfile=null})
  window.addEventListener('pageshow',e=>{if(e.persisted&&db)location.reload()})
  function local(action,p){
    if(action==='profile'){
      if(p.profile)temporaryProfile=p.profile
      return {profile:temporaryProfile}
    }
    if(action==='list')return {months:[...temporary.keys()].sort(),withNotes:[...temporary.keys()].filter(k=>temporary.get(k).revision)}
    if(action==='export')return [...temporary.values()].map(({month,notes})=>({month,notes}))
    const old=temporary.get(p.month)||{month:p.month,notes:{},revision:null}
    if(action==='read')return structuredClone(old)
    if(action!=='save')throw Error()
    if(p.notes){
      if(p.revision!==old.revision)return {conflict:true}
      old.notes=structuredClone(p.notes)
      old.revision=Object.keys(p.notes).length?crypto.randomUUID():null
    }
    if(!p.completed&&old.revision)return {conflict:true}
    if(p.completed)temporary.set(p.month,old)
    else temporary.delete(p.month)
    return {month:p.month,completed:p.completed,withNotes:!!old.revision}
  }
  async function request(action,p={},signal){
    await ready
    if(failed)throw Error('Account unavailable')
    const data=guest()?local(action,p):await rpc(action,p,signal)
    return Response.json(data,{status:data.conflict?409:200})
  }
  function paint(){
    const b=el('accountButton')
    if(!b)return
    b.disabled=loading
    b.textContent=loading?'Opening Tandem…':failed?'Account help':guest()?(db?'Sign in or create account':'Guest · This tab only'):label()+' history'
    b.title=guest()?'Account options':'Manage account and partner access'
  }
  function screen(title,body){
    dialog(title,body+'<p id="accountError" role="status" hidden></p>')
    modal.className='accountDialog'
  }
  function run(job,fallback){
    return async e=>{
      e?.preventDefault()
      if(working)return
      working=true
      const slot=el('accountError')
      const controls=modal.querySelectorAll('button,input')
      controls.forEach(c=>c.disabled=true)
      if(slot){slot.hidden=false;slot.textContent='One moment…'}
      try{await job()}
      catch(error){
        if(slot&&slot.isConnected){
          slot.hidden=false
          slot.textContent=error?.friendly||fallback||'Unable to update. Check your sign-in and connection, then try again.'
        }
      }finally{
        working=false
        controls.forEach(c=>c.disabled=false)
        if(slot?.textContent==='One moment…')slot.hidden=true
      }
    }
  }
  function resetPage(id){
    if(id)sessionStorage.setItem(scopeKey,id)
    else sessionStorage.removeItem(scopeKey)
    Notes.reset()
    location.reload()
  }
  function unused(){
    if(!Notes.enabled())return true
    screen('Finish your drafts first','<p>Save or discard your drafts before changing accounts or histories. They belong to this check-in.</p><button class="wide primary" onclick="Notes.edit(true)">Review drafts</button>')
    return false
  }
  function privacy(){
    screen('Your conversation',`<p><b>Guest mode</b><br>Names and check-ins stay in page memory until you leave or reload. Your browser may remember display preferences.</p>
    <p><b>Voice notes (private beta)</b><br>Available to approved accounts. If you ask to join, we keep your email to manage access. Both partners must agree before listening starts. In browsers with on-device speech, such as desktop Chrome, your speech is processed locally. In Safari, audio may be sent to Apple to turn it into text. Optional summaries are always made on your device. We keep no audio file. Pause before discussing anything you want left out.</p>
    ${summaries?'<p><b>AI summaries (beta)</b><br>Only if you both choose it at the end, the text of what Tandem heard is sent through our server to Anthropic, which makes the Claude AI. Tandem doesn’t store it. Anthropic normally deletes it within 30 days, with exceptions for policy or legal reasons, and doesn’t train on it by default.</p>':''}
    <p><b>Saving</b><br>Account details, invitations, saved names and approved entries use Supabase. Personal history is limited to your account in the app. Shared history is visible and editable by both partners. Database administrators can access stored text. It is not end-to-end encrypted.</p>
    <p><b>Your controls</b><br>Clear individual notes in History. Use Account to export or erase the active history. Ending sharing deletes shared entries for both people. Downloaded copies remain with whoever saved them. Delete account removes everything, including your sign-in.</p>
    <p><a href="privacy.html" target="_blank" rel="noreferrer">Read the full privacy policy</a></p>
    <button class="wide primary" onclick="modal.close()">Done</button>`)
  }
  function signIn(){
    if(!unused())return
    if(!db){
      screen('Guest check-in','<p>Explore every question, try voice notes or make a plan together. Guest names and notes disappear on reload or when you leave.</p><p>Account sign-in is unavailable on this installation.</p><button class="wide primary" onclick="Couple.open()">Add or edit names</button><button class="wide" id="getExport">Download guest history</button>')
      bindExport()
      return
    }
    screen('Welcome to Tandem',`<p>Enter your email to sign in or create an account. You’ll receive a one-time code.</p>
      <form id="sendCode"><label>Your email<input type="email" autocomplete="email" required maxlength="254" id="email" placeholder="you@example.com"></label>
      <button class="wide primary">Send me a code</button></form>
      <p class="finePrint">Tandem is for adults. See how we look after your information in the <a href="privacy.html" target="_blank" rel="noreferrer">privacy policy</a>.</p>
      <p class="finePrint">Sign-in lasts in this tab. Signing in starts a fresh session. Guest history stays separate and clears when you sign in or leave.</p>
      ${temporary.size?'<button class="wide" id="getExport">Download guest history first</button>':''}
      <button class="wide" onclick="modal.close()">Continue as guest</button>`)
    bindExport()
    const explain=(message)=>Object.assign(Error(),{friendly:message})
    async function sendCode(email){
      const {error}=await db.auth.signInWithOtp({email,options:{shouldCreateUser:true}})
      if(error)throw error.status===429?explain('Please wait a minute before asking for another code.'):error
    }
    el('sendCode').onsubmit=run(async()=>{
      const email=el('email').value.trim()
      await sendCode(email)
      if(!modal.open)return
      screen('Check your email',`<p>Enter the code sent to <b id="codeAddress"></b>. Only the newest code for this address works. Check your spam folder if it hasn’t arrived.</p>
        <form id="confirmCode"><label>Email code<input id="emailToken" inputmode="numeric" autocomplete="one-time-code" maxlength="20" required></label>
        <button class="wide primary">Continue</button></form><button class="wide" id="another">Send a new code</button><button class="wide" id="otherEmail">Use a different email</button>`)
      el('codeAddress').textContent=email
      el('otherEmail').onclick=signIn
      el('another').onclick=run(async()=>{
        await sendCode(email)
        el('emailToken').value=''
        el('accountError').textContent='A new code is on its way to '+email+'. Earlier codes no longer work.'
      },'The email could not be sent. Try again in a minute.')
      el('emailToken').focus()
      el('confirmCode').onsubmit=run(async()=>{
        const token=el('emailToken').value.replace(/\D/g,'')
        if(token.length<6)throw explain('Enter all the digits from the email.')
        const {error,data}=await db.auth.verifyOtp({email,token,type:'email'})
        if(error?.status===429)throw explain('Too many tries. Wait a few minutes, then send a new code.')
        if(error&&(!error.status||error.status>=500))throw explain('We couldn’t reach the sign-in service. Check your connection and try the same code again.')
        if(error||!data.session)throw explain('That code is no longer valid, or it was sent to another address. Send a new code and use the newest email to '+email+'. (Reason: '+(error?.code||error?.status||'no session')+')')
        try{sessionStorage.setItem('tandem.welcome','yes')
          resetPage(null)
        }catch(problem){throw explain('Your code worked, but this page couldn’t open your account. Reload and sign in again. (Reason: '+(problem?.message||problem?.name)+')')}
      },'That code is no longer valid, or it was sent to another address. Send a new code and use the newest email to '+email+'.')
    },'The email could not be sent. Check your address and try again in a minute.')
  }
  function bindExport(){
    const btn=el('getExport')
    if(!btn)return
    btn.onclick=run(async()=>{
      const history=await (await request('export')).json()
      const profile=await (await request('profile')).json()
      const url=URL.createObjectURL(new Blob([JSON.stringify({space:label(),...profile,history},null,2)],{type:'application/json'}))
      const link=document.createElement('a')
      link.href=url
      link.download='tandem-'+label().toLowerCase()+'.json'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(url),30000)
    })
  }
  function invite(){
    if(!unused())return
    screen('Invite your partner',`<p>Start a new shared history with your two names. Both of you can read, change, export and delete shared entries. Personal notes stay separate.</p>
      <form id="inviteForm"><label>Partner’s sign-in email<input id="partnerEmail" type="email" required maxlength="254" autocomplete="off"></label>
      <button class="wide primary">Create invitation code</button></form>
      <p class="finePrint">Share the code yourself. Creating a new one cancels the previous code.</p>`)
    el('inviteForm').onsubmit=run(async()=>{
      const {code}=await rpc('invite',{email:el('partnerEmail').value.trim()})
      if(!modal.open)return
      screen('One invitation for two',`<p>Send this code privately to your partner. It works once for the email you entered and expires in 24 hours.</p>
        <label>Invitation code<input id="joinCode" readonly></label><button class="wide primary" id="copyInvite">Copy code</button>
        <p class="finePrint">Ask your partner to sign in and choose Join with a code under Account. Then reopen your account and switch to Shared history.</p>
        <button class="wide" onclick="Account.open()">Back to account</button>`)
      el('joinCode').value=code
      el('copyInvite').onclick=async()=>{
        try{await navigator.clipboard.writeText(code);el('copyInvite').textContent='Copied'}
        catch{el('joinCode').select();el('copyInvite').textContent='Select and copy the code'}
      }
    },'Save both names in your profile first. Enter a different, valid email and try again.')
  }
  function join(){
    if(!unused())return
    screen('Join with a code',`<p>Only accept an invitation from your partner. You’ll share a new history, including the ability to edit and delete each other’s shared notes. Existing personal history stays private.</p>
    <form id="joinForm"><label>Invitation code<input id="acceptCode" required maxlength="48" autocomplete="off" spellcheck="false"></label>
    <button class="wide primary">Join shared history</button></form>`)
    el('joinForm').onsubmit=run(async()=>{
      const data=await rpc('join',{code:el('acceptCode').value.trim()})
      resetPage(data.shared)
    },'This invitation is unavailable. Check the email, code and expiration with your partner.')
  }
  function erase(){
    if(!unused())return
    const both=shared(), phrase=both?'DELETE SHARED':'DELETE PERSONAL'
    screen(both?'End sharing?':'Clear personal data?',`<p>${both?'This permanently deletes the shared history and names for both of you and ends the connection. Personal histories will remain.':'This permanently removes your personal names, check-ins and pending invitation. Your sign-in and any shared history will remain.'}</p>
      <button class="wide secondary" id="getExport">Download a copy first</button>
      <form id="eraseForm"><label>Type ${phrase} to confirm<input required pattern="${phrase}" id="eraseConfirm" autocomplete="off"></label>
      <button class="wide danger">Permanently delete ${both?'shared':'personal'} data</button></form>
      <button class="wide" onclick="Account.open()">Cancel</button>`)
    bindExport()
    el('eraseForm').onsubmit=run(async()=>{
      await rpc(both?'disconnect':'erase',{confirm:el('eraseConfirm').value})
      resetPage(null)
    })
  }
  function deleteAccount(){
    if(!unused())return
    screen('Delete your account?',`<p>This permanently deletes your sign-in, names, personal history and any beta request.</p>
      ${spaces.shared?'<p>It also deletes the shared history for both of you. Your partner keeps their own account and personal history. You may want to tell them first.</p>':''}
      <button class="wide secondary" id="getExport">Download ${label().toLowerCase()} history first</button>
      <form id="deleteForm"><label>Type DELETE ACCOUNT to confirm<input required pattern="DELETE ACCOUNT" id="deleteConfirm" autocomplete="off"></label>
      <button class="wide danger">Permanently delete my account</button></form>
      <button class="wide" onclick="Account.open()">Cancel</button>`)
    bindExport()
    el('deleteForm').onsubmit=run(async()=>{
      const {error}=await db.rpc('tandem_delete_account',{confirm:el('deleteConfirm').value}).abortSignal(AbortSignal.timeout(15000))
      if(error)throw Error()
      // The account is gone, so clear this tab even if signing out reports an error.
      try{await db.auth.signOut({scope:'local'})}catch{}
      sessionStorage.clear()
      resetPage(null)
    },'Your account could not be deleted. Check your connection and try again.')
  }
  async function logout(){
    if(!unused())return
    const {error}=await db.auth.signOut({scope:'local'})
    if(error)throw error
    resetPage(null)
  }
  async function open(){
    await ready
    if(failed){
      screen('Connection needed','<p>Couldn’t open your account. Check your connection and database setup.</p><button class="wide secondary" onclick="location.reload()">Reload</button><button class="wide" id="logout">Sign out</button>')
      el('logout').onclick=run(logout)
      return
    }
    if(!user)return signIn()
    screen('Your account','<p id="accountLoading">Loading your settings…</p>')
    const target=el('accountLoading')
    try{
      const fresh=await rpc('account')
      if(!target.isConnected||!modal.open)return
      spaces=fresh
      if(![spaces.personal,spaces.shared].includes(selected))return screen('History unavailable','<p>This history is no longer available. Reload to return to your personal account.</p><button class="primary wide" onclick="location.reload()">Reload</button>')
    }catch{target.textContent='Could not refresh your settings. Check your connection.';return}
    screen('Your account',`<p class="emailLine" id="signedEmail"></p>
      <h3>${label()} history</h3><p>${shared()?'Both partners can view, edit, export and delete saved notes.':'Only your login can open personal check-ins in Tandem.'}</p>
      <button class="wide primary" onclick="Couple.open()">Names &amp; profile</button>
      <button class="wide" onclick="openHistory()">Open ${label().toLowerCase()} history</button>
      <section class="accountGroup">${spaces.shared?
        '<button class="wide secondary" id="switchSpace">Switch to '+(shared()?'personal':'shared')+' history</button><p class="finePrint">Switching starts a new check-in.</p>':
        `<button class="wide secondary" id="invite">Invite your partner</button>
        <button class="wide" id="join">Join with a code</button>
        ${spaces.pending?'<p class="emailLine" id="pendingEmail"></p><button class="wide" id="cancelInvite">Cancel invitation</button>':''}`}
      </section>
      <details><summary>Manage data</summary><p class="finePrint">Your download contains readable names and notes. Keep it somewhere private.</p>
        <button class="wide" id="getExport">Download ${label().toLowerCase()} history</button>
        <button class="wide danger" id="eraseData">${shared()?'End sharing & delete shared history':'Clear personal data'}</button>
        <button class="wide danger" id="deleteAccount">Delete my account</button></details>
      <button class="wide" id="logout">Sign out of this tab</button>`)
    el('signedEmail').textContent=user.email
    if(spaces.shared)el('switchSpace').onclick=()=>{if(unused())resetPage(shared()?spaces.personal:spaces.shared)}
    else{
      el('invite').onclick=invite
      el('join').onclick=join
      if(spaces.pending){
        el('pendingEmail').textContent='Invitation pending for '+spaces.pending
        el('cancelInvite').onclick=run(async()=>{await rpc('cancel');if(modal.open)await open()})
      }
    }
    el('logout').onclick=run(logout)
    el('eraseData').onclick=erase
    el('deleteAccount').onclick=deleteAccount
    bindExport()
  }
  async function welcome(hasNames){
    paint()
    await consentChecked
    if(!consent){waiting=()=>welcome(hasNames);return}
    if(user&&!failed&&sessionStorage.getItem('tandem.welcome')){
      sessionStorage.removeItem('tandem.welcome')
      if(!hasNames&&!modal.open)Couple.open()
    }
  }
  return {space:()=>selected,beta:()=>beta,summaries:()=>summaries,betaChecked,requestBeta,email:()=>user?.email||'',summarize,privacy,ready,guest,shared,label,destination,request,paint,open,welcome,join,invite,configured:!!db}
})()
