const Couple=(()=>{
  let profile=null, state='loading', request=0
  function paint(){
    const pair=el('namePair')
    pair.textContent=profile?[profile.first,profile.second].join(' & '):
      state==='ready'?'Add your names':'Our profile'
    el('couple').title=profile?'Our profile':'Set up your Tandem profile'
  }
  async function load(){
    const n=++request
    state='loading'
    try{
      const response=await Account.request('profile')
      const data=response.ok?await response.json():null
      if(n!==request)return
      profile=data?.profile||null
      state=response.ok?'ready':'error'
    }catch{if(n!==request)return;state='error'}
    paint()
    if(modal.open&&el('awaitProfile'))open()
    else if(state==='ready')Account.welcome(!!profile)
  }
  function open(){
    if(state==='loading')return dialog('Our profile','<p id="awaitProfile" role="status">Opening your profile…</p>')
    if(state==='error')return dialog('Our profile','<p>We couldn’t load your profile.</p><button id="awaitProfile" class="wide secondary" onclick="Couple.load()">Try again</button>')
    dialog(profile?'Our profile':'Make Tandem yours',`<p>${Account.guest()?'Try a check-in together. Guest names and notes clear on reload.':Account.shared()?'These names appear for both of you in shared history.':'Choose the two names that appear on your screen. Invite your partner from Account to create a separate shared history.'}</p>
      <form id="profileForm">
        <label>First person’s name<input required maxlength="32" name="first" placeholder="First name" autocomplete="given-name"></label>
        <label>Second person’s name<input required maxlength="32" name="second" placeholder="First name" autocomplete="off"></label>
        <p id="profileError" role="alert" hidden></p>
        <button type="submit" class="primary wide">${profile?'Save changes':Account.guest()?'Use these names':'Create profile'}</button>
      </form>
      ${Account.guest()?'<button class="wide" onclick="Account.open()">Account options</button>':!Account.shared()&&!profile?'<button class="wide" onclick="Account.join()">Join with a code</button>':''}
      <button id="profileHistory"  class="wide" onclick="openHistory()">View check-in history</button>`)
    const form=el('profileForm'), error=el('profileError')
    const first=form.elements.namedItem('first'), second=form.elements.namedItem('second')
    first.value=profile?.first||''
    second.value=profile?.second||''
    if(!profile)first.focus()
    form.onsubmit=async event=>{
      event.preventDefault()
      const names={first:first.value.trim(),second:second.value.trim()}
      error.hidden=false
      if(!names.first||!names.second){error.textContent='Please enter both names.';return}
      error.textContent='Saving…'
      savingMonth=true
      const controls=modal.querySelectorAll('button,input')
      controls.forEach(c=>c.disabled=true)
      try{
        const r=await Account.request('profile',{profile:names})
        if(!r.ok)throw Error()
        profile=(await r.json()).profile
        paint()
        if(form.isConnected){modal.close();notifyUser(Account.guest()?'Names set for this tab':'Profile saved')}
      }catch{error.textContent='Unable to save your profile. Please try again.'}
      finally{savingMonth=false;controls.forEach(c=>c.disabled=false)}
    }
  }
  return {open,load,paint,names:()=>profile?[profile.first,profile.second]:['Partner 1','Partner 2']}
})()

// Surface proposals in the couple's own words. Never guess which speaker said "I".
function planIdeas(notes){
  const ideas=[]
  for(const [key,text] of Object.entries(notes)){
    for(let line of text.split(/\n|(?<=[.!?])\s+/)){
      line=line.replace(/^[\s•*-]+/,'').trim()
      if(line.length<7||line.length>235||line.includes('?')||line.includes('…')||ideas.includes(line))continue
      if(/\b(we agreed|let['’]s|we will|i will|plan to|going to|next month|next week|every (week|day)|book|schedule|set aside|make time|take turns|try to|commit to|by friday)\b|['’]ll\b/i.test(line)||['next','fun'].includes(key))ideas.push(line)
    }
  }
  return ideas.slice(0,4)
}

function monthPlan(){
  let values=['','',''], names=null
  const text=()=>values.map((v,i)=>v.trim()?(i?names[i-1]:'Together')+' — '+v.trim():'').filter(Boolean).join('\n')
  function mount(notes,agreed=()=>[]){
    const host=el('monthPlan')
    if(!host)return
    if(!names||!values.some(v=>v.trim()))names=Couple.names()
    host.innerHTML=`<div class="planTop"><h3>The month ahead</h3><span>Optional</span></div>
      <p>Choose one shared priority and one small step each. Keep only what you both agreed to.</p>
      <div id="suggestedSteps"></div>
      <div id="planFields"></div>`
    const fields=['Together',...names].map((name,i)=>{
      const label=document.createElement('label')
      label.textContent=name
      const input=document.createElement('textarea')
      input.rows=i?1:2
      input.maxLength=550
      input.spellcheck=false
      input.autocomplete='off'
      input.placeholder=i?'One thing I’ll do':'What we want to make time for'
      input.value=values[i]
      input.oninput=()=>{values[i]=input.value}
      label.append(input)
      el('planFields').append(label)
      return input
    })
    function suggest(){
      const list=el('suggestedSteps')
      if(!list||!host.isConnected)return
      list.replaceChildren()
      const ideas=[...new Set([...agreed(),...planIdeas(notes())])].slice(0,4)
      if(!ideas.length)return
      const title=document.createElement('p')
      title.textContent='Ideas from your notes · Tap a name to add'
      list.append(title)
      for(const idea of ideas){
        const line=document.createElement('div')
        line.textContent=idea
        const buttons=document.createElement('div')
        for(const [i,name] of ['Together',...names].entries()){
          const btn=document.createElement('button')
          btn.textContent=name
          btn.onclick=()=>{
            const field=fields[i]
            if(!field.value.includes(idea)&&field.value.length+idea.length+1<=551){
              field.value=[field.value.trim(),idea].filter(Boolean).join('\n')
              field.oninput()
            }
            field.focus()
          }
          buttons.append(btn)
        }
        line.append(buttons)
        list.append(line)
      }
    }
    suggest()
    return suggest
  }
  return {mount,text,reset(){values=['','',''];names=null}}
}
