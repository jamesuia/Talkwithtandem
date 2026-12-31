import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
test('isolated personal and shared spaces, verified invitations, revision checks and deletion',async t=>{
  const db=new PGlite()
  t.after(()=>db.close())
  const ids=[1,2,3].map(i=>'00000000-0000-4000-8000-00000000000'+i)
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as 'select current_setting(''test.uid'')::uuid';`)
  for(const [i,id] of ids.entries())await db.query('insert into auth.users values ($1,$2,now())',[id,'user'+i+'@example.org'])
  await db.exec(await readFile('supabase/setup.sql','utf8'))
  await db.exec('set role anon')
  await assert.rejects(db.query("select public.tandem('account')"),/permission denied/)
  await db.exec('reset role; set role authenticated')
  await assert.rejects(db.query('select * from tandem_private.entries'),/permission denied/)
  async function call(i,action,payload={}){
    await db.query("select set_config('test.uid',$1,false)",[ids[i]])
    return (await db.query('select public.tandem($1,$2::jsonb) as data',[action,JSON.stringify(payload)])).rows[0].data
  }
  const {personal:space}=await call(0,'account')
  const b=(await call(1,'account')).personal, c=(await call(2,'account')).personal
  await call(0,'profile',{space,profile:{first:'Alex',second:'River'}})
  const month='2025-03', note={month,completed:true,notes:{plan:'Test'},revision:null}
  await call(0,'save',{space,...note})
  await assert.rejects(call(1,'read',{space,month}),/unavailable/)
  const invite=()=>call(0,'invite',{space,email:'user1@example.org'})
  const expired=await invite()
  await call(0,'cancel',{space})
  await assert.rejects(call(1,'join',{space:b,code:expired.code}),/unavailable/)
  const {code}=await invite()
  await assert.rejects(call(2,'join',{space:c,code}),/unavailable/)
  const shared=(await call(1,'join',{space:b,code})).shared
  await assert.rejects(call(1,'join',{space:b,code}),/unavailable/)
  assert.equal((await call(0,'account')).shared,shared)
  assert.equal((await call(1,'profile',{space:shared})).profile.first,'Alex')
  assert.deepEqual((await call(1,'list',{space:shared})).months,[])
  await call(0,'save',{space:shared,...note})
  assert.equal((await call(1,'save',{space:shared,...note})).conflict,true)
  assert.equal((await call(1,'save',{space:shared,month,completed:false})).conflict,true)
  await assert.rejects(call(2,'export',{space:shared}),/unavailable/)
  const entry=await call(1,'read',{month,space:shared})
  assert.equal(entry.notes.plan,'Test')
  await assert.rejects(call(0,'save',{space:shared,...note,notes:{audio:'test'}}),/Invalid note/)
  await call(1,'save',{space:shared,...note,revision:entry.revision,notes:{}})
  assert.deepEqual((await call(0,'list',{space:shared})).withNotes,[])
  await call(1,'disconnect',{space:shared,confirm:'DELETE SHARED'})
  await assert.rejects(call(0,'read',{month,space:shared}),/unavailable/)
  assert.equal((await call(0,'read',{month,space})).notes.plan,'Test')
  await call(0,'erase',{space,confirm:'DELETE PERSONAL'})
  assert.notEqual((await call(0,'account')).personal,space)
})
