import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const source=readFileSync('public/account.js','utf8')
function start(db,selection){
  const events={}
  const window={tandemDB:db,addEventListener(event,callback){events[event]=callback}}
  const sessionStorage={getItem:()=>selection}
  const account=runInNewContext(source+'\nAccount',{window,Response,AbortSignal,structuredClone,crypto,sessionStorage})
  return {account,events}
}

test('guest profile, plan and completion exist only for the current page',async()=>{
  const {account,events}=start(null)
  await account.ready
  const month='2025-01'
  await account.request('profile',{profile:{first:'A',second:'B'}})
  await account.request('save',{month,completed:true,notes:{plan:'Walk'},revision:null})
  assert.deepEqual((await (await account.request('list')).json()).withNotes,[month])
  assert.equal((await account.request('save',{month,completed:false})).status,409)
  events.pagehide()
  assert.deepEqual(await (await account.request('export')).json(),[])
  assert.equal((await (await account.request('profile')).json()).profile,null)
})
test('an account defaults to personal until explicitly switched and never writes to stale shared IDs',async()=>{
  for(const [selection,expected] of [[null,'one'],['two','two'],['revoked','one']]){
    const db={
      auth:{getSession:async()=>({data:{session:{user:{email:'test@example.com'}}}})},
      rpc(name,{action,payload}){
        assert.equal(name,'tandem')
        if(action==='account')return {abortSignal:async()=>({data:{personal:'one',shared:'two'}})}
        assert.equal(payload.space,expected)
        return {abortSignal:async()=>({data:{conflict:true}})}
      }
    }
    const {account}=start(db,selection)
    await account.ready
    assert.equal(account.shared(),expected==='two')
    assert.equal((await account.request('save',{space:'untrusted'})).status,409)
  }
})
test('database errors cannot silently save to guest history',async()=>{
  const {account}=start({auth:{getSession:async()=>({error:Error()})}})
  await assert.rejects(account.request('save',{completed:true}),/unavailable/)
})
