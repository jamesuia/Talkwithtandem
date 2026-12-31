import {test} from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {runInNewContext} from "node:vm"

const source=readFileSync(new URL("../public/listening.js",import.meta.url),"utf8")
function harness(){
  const engines=[], accepted=[], reports=[]
  class FakeSpeech{
    processLocally=false
    static available(opts){return opts.processLocally&&opts.langs[0]==='en-US'?'available':'unavailable'}
    start(){assert.equal(this.processLocally,true);engines.push(this);this.onstart()}
    stop(){this.stopped=true}
    abort(){this.aborted=true}
    results(...pieces){
      const results=pieces.map(([transcript,isFinal])=>Object.assign([{transcript}],{isFinal}))
      this.onresult?.({results})
    }
  }
  const document={hidden:false,querySelector:()=>null}
  const window={SpeechRecognition:FakeSpeech,isSecureContext:true}
  const api=runInNewContext(source+'\nVoiceEngine',{window,document,setTimeout,clearTimeout})
  const session=api.session((...args)=>accepted.push(args),(...args)=>reports.push(args))
  return {api,session,engines,accepted,reports,window,document}
}
test('local speech availability never starts capture and fails closed',async()=>{
  const {api,engines,window,document}=harness()
  assert.equal(await api.availability(),'available')
  assert.equal(engines.length,0)
  document.featurePolicy={allowsFeature:()=>false}
  assert.equal(await api.availability(),'blocked')
  delete document.featurePolicy
  window.SpeechRecognition=class {static available(){return 'available'}}
  assert.equal(await api.availability(),'unavailable')
  assert.equal(engines.length,0)
})
test('late recognition stays on its original question, even after rapid navigation',()=>{
  const {session,engines,accepted}=harness()
  session.follow('money')
  const first=engines[0]
  first.results(['the next trip',false])
  session.follow('work')
  session.follow('fun')
  assert.equal(first.stopped,true)
  first.results(['the next trip will cost less',true])
  first.onend()
  const second=engines[1]
  second.results(['let us book Friday',true],['or',false])
  second.results(['let us book Friday',true],['or Saturday',false])
  session.pause()
  assert.equal(second.aborted,true)
  second.results(['after pausing',true])
  assert.deepEqual(accepted,[['money','the next trip will cost less'],['fun','let us book Friday'],['fun','or Saturday']])
})
test('denial and discard stop speech without retaining a discarded interim',()=>{
  const {session,engines,accepted,reports}=harness()
  session.follow('home')
  engines[0].onerror({error:'not-allowed'})
  assert.deepEqual(reports.at(-1),['paused','not-allowed'])
  session.follow('home')
  engines[1].results(['sample draft',false])
  session.pause(false)
  assert.equal(engines[1].aborted,true)
  assert.deepEqual(accepted,[])
})
test('hidden tabs cannot restart listening',async()=>{
  const {session,document,engines}=harness()
  session.follow('fun')
  engines[0].onend()
  document.hidden=true
  await new Promise(resolve=>setTimeout(resolve,300))
  assert.equal(engines.length,1)
})
test('short excerpts remove filler, deduplicate and favour plans',()=>{
  const {api}=harness()
  assert.equal(api.highlights(['Okay','um']),'')
  const draft=api.highlights(['Yes','I appreciated the help.','I appreciated the help.','A walk is nice.','We’ll try Friday.','The park is near.'])
  assert.equal(draft.split('\n').length,3)
  assert.match(draft,/Friday/)
  assert.equal(draft.match(/appreciated/g).length,1)
})

test('consent gates a guided session and saving includes only edited drafts',async()=>{
  const {engines,document,window}=harness()
  const elements=new Map()
  const el=id=>{
    if(id==="monthPlan")return null
    if(!elements.has(id))elements.set(id,{
      dataset:{},classList:{toggle(){},add(){},remove(){}},isConnected:true,
      addEventListener(){},setAttribute(){},style:{},focus(){},scrollHeight:55
    })
    return elements.get(id)
  }
  const modal=el('modal')
  modal.close=()=>{modal.open=false}
  document.getElementById=el
  document.addEventListener=window.addEventListener=()=>{}
  document.querySelector=()=>modal.open?modal:null
  const writes=[]
  const context={Account:{destination:()=>'test history'},window,document,el,modal,icon:()=>'',setTimeout,clearTimeout,
    dialog(){modal.open=true},beginTime(){},current:'appreciate',guided:true,
    currentMonth:'2026-12',notedMonths:new Set(),savingMonth:false,
    topics:{appreciate:{name:'Appreciation'},fun:{name:'Fun'}},allTopics:['appreciate','fun'],
    available:()=>['appreciate','fun'],labelFor:()=>'',saveMonth(...args){writes.push(args)}}
  const ui=readFileSync(new URL('../public/notes.js',import.meta.url),'utf8')
  const together=readFileSync(new URL('../public/together.js',import.meta.url),'utf8')
  const notes=runInNewContext(source+'\n'+together+'\n'+ui+'\nNotes',context)
  notes.toggle()
  await new Promise(resolve=>setImmediate(resolve))
  el('startListening').onclick()
  assert.equal(engines.length,0)
  el('bothAgree').checked=true
  el('bothAgree').onchange()
  el('startListening').onclick()
  assert.equal(engines.length,1)
  engines[0].results(['I appreciated the walk',true])
  context.current='fun'
  notes.onQuestion()
  engines[0].onend()
  engines[1].results(['Book a picnic for Sunday',true])
  notes.edit(true)
  assert.equal(engines[1].aborted,true)
  assert.match(el('draft-appreciate').value,/appreciated the walk/)
  assert.match(el('draft-fun').value,/picnic/)
  assert.equal(writes.length,0)
  el('clear-appreciate').onclick()
  el('draft-fun').value='Sunday picnic'
  el('draft-fun').oninput()
  await el('saveBtn').onclick()
  assert.deepEqual(JSON.parse(JSON.stringify(writes)),[['2026-12',true,true,{notes:{fun:'Sunday picnic'},revision:null}]])
  notes.reset()
  assert.equal(notes.enabled(),false)
})

test('the month ahead keeps proposals unassigned and ignores questions and incomplete excerpts',()=>{
  const code=readFileSync(new URL('../public/together.js',import.meta.url),'utf8')
  const {planIdeas,monthPlan}=runInNewContext(code+'\n;({planIdeas,monthPlan})',{})
  const ideas=planIdeas({fun:'• Book a Saturday picnic.\n• Book a Saturday picnic.',next:'Could we take a trip?\n• … next week',work:'I will protect Friday evenings.'})
  assert.deepEqual([...ideas],['Book a Saturday picnic.','I will protect Friday evenings.'])
  assert.equal(monthPlan().text(),'')
})
