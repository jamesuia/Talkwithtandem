// This module never obtains a media stream, records a file or sends speech to an API.
// On-device recognition is the default. Safari has no on-device guarantee, so its
// service (which may send audio to Apple) only runs after the couple accepts it.
const VoiceEngine=(()=>{
  const language={langs:['en-US'],processLocally:true}
  const Speech=()=>[window.SpeechRecognition,window.webkitSpeechRecognition].find(s=>typeof s?.available==='function')
  let appleAccepted=false
  const usesApple=()=>!Speech()&&typeof window.webkitSpeechRecognition==='function'&&/Apple/.test(window.navigator?.vendor||'')
  function configure(engine){
    engine.lang=language.langs[0]
    engine.continuous=true
    engine.interimResults=true
    return engine
  }
  function recognizer(){
    if(appleAccepted&&usesApple()&&window.isSecureContext)return configure(new window.webkitSpeechRecognition())
    const Engine=Speech()
    if(!Engine||!window.isSecureContext)throw Error()
    const engine=new Engine()
    if(!('processLocally' in engine))throw Error()
    engine.processLocally=true
    if(engine.processLocally!==true)throw Error()
    return configure(engine)
  }
  async function availability(){
    try{
      const policy=document.permissionsPolicy||document.featurePolicy
      if(policy?.allowsFeature && !policy.allowsFeature('microphone'))return 'blocked'
      if(usesApple())return window.isSecureContext?'apple':'unavailable'
      recognizer()
      const status=await Speech().available(language)
      if(status==='downloadable'&&typeof Speech().install!=='function')return 'unavailable'
      return status
    }catch{return 'unavailable'}
  }
  const install=()=>Speech().install(language)

  // Each engine owns one immutable question. Wait for its final result on
  // navigation. On an explicit pause, stop immediately and keep the last interim.
  function session(accept,report){
    let target=null, active=null, retry, stalls=0
    function retire(segment,keep){
      if(segment!==active)return
      active=null
      clearTimeout(segment.deadline)
      const r=segment.engine
      r.onresult=r.onerror=r.onend=r.onstart=null
      try{r.abort()}catch{}
      if(keep&&segment.partial)accept(segment.id,segment.partial)
    }
    function pause(keep=true,error=''){
      target=null
      clearTimeout(retry)
      if(active)retire(active,keep)
      stalls=0
      report('paused',error)
    }
    function open(){
      if(!target||active)return
      if(document.hidden||document.querySelector('dialog[open]'))return pause()
      let engine
      try{engine=recognizer()}catch{return pause(true,'unavailable')}
      const segment=active={engine,id:target,partial:'',finals:0,since:Date.now(),closing:false}
      report('starting')
      engine.onstart=()=>{
        if(segment===active&&!segment.closing)report('listening')
      }
      engine.onresult=event=>{
        if(active!==segment)return
        const interim=[]
        for(let i=segment.finals;i<event.results.length;i++){
          const result=event.results[i], text=result[0]?.transcript?.trim()
          if(result.isFinal){
            segment.finals=i+1
            if(text)accept(segment.id,text)
          }else if(text)interim.push(text)
        }
        segment.partial=interim.join(' ')
        if(!segment.closing)report('listening')
      }
      engine.onerror=e=>{
        if(segment!==active||segment.closing||e.error==='no-speech')return
        pause(true,e.error||'interrupted')
      }
      engine.onend=()=>{
        if(active!==segment)return
        retire(segment,true)
        if(!target)return
        if(segment.closing)return open()
        stalls=Date.now()-segment.since<1800?stalls+1:0
        if(stalls>=3)return pause(true,'interrupted')
        report('starting')
        retry=setTimeout(open,260)
      }
      try{engine.start()}catch{pause(true,'interrupted')}
    }
    function follow(id){
      if(target===id)return
      clearTimeout(retry)
      target=id
      if(!active)return open()
      if(active.closing)return
      const previous=active
      previous.closing=true
      report('starting')
      previous.deadline=setTimeout(()=>{
        if(active!==previous)return
        retire(previous,true)
        open()
      },950)
      try{previous.engine.stop()}catch{retire(previous,true);open()}
    }
    return {follow,pause}
  }

  // A short extractive fallback retains the speakers' words and never invents
  // agreements, assigns speakers, or treats a question as a decision.
  function highlights(lines){
    const seen=new Set()
    const parts=lines.flatMap(line=>line.split(/(?<=[.!?])\s+/)).flatMap(sentence=>{
      const words=sentence.trim().split(/\s+/)
      const chunks=[]
      for(let i=0;i<words.length;i+=35)chunks.push((i?'… ':'')+words.slice(i,i+35).join(' ')+(words.length>i+35?' …':''))
      return chunks
    }).filter(text=>{
      const key=text.toLowerCase().replace(/[.!?…]/g,'').trim()
      if(!key||/^(uh|um|hmm|so|well|yeah|yes|no|okay|ok|right|thanks|sure|mm hmm|uh huh)$/.test(key)||seen.has(key))return false
      seen.add(key)
      return true
    })
    const ranked=parts.map((text,i)=>{
      let score=Math.min(1,text.split(/\s+/).length/9)+i/parts.length
      if(/\b(agreed?|plan|let['’]s|will|book|decide[d]?|try|next|start|stop|sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b|['’]ll\b|\d/i.test(text))score+=2
      if(/\b(love[d]?|mean[t]?|thank|appreciate[d]?|worry|worried|feel|felt|wish|want|need|help|hurt|enjoy|miss|hope)\b/i.test(text))score+=1.8
      return {i,text,score}
    })
    return ranked.sort((a,b)=>b.score-a.score).slice(0,3).sort((a,b)=>a.i-b.i)
      .map(p=>'• '+p.text.slice(0,400)).join('\n')
  }
  return {availability,install,session,highlights,usesApple,acceptApple:on=>{appleAccepted=on}}
})()
