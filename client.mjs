import {createClient} from '@supabase/supabase-js'
// Some browser settings block direct requests to Supabase. If one can't be sent, retry it
// through Tandem's own address. Replies that arrive, including errors, are never retried.
async function reach(input,init){
  try{return await fetch(input,init)}
  catch(error){
    const url=String(input)
    if(init?.signal?.aborted||!navigator.onLine||!url.startsWith(PROJECT_URL+'/'))throw error
    return fetch('/api/relay?to='+encodeURIComponent(url.slice(PROJECT_URL.length)),init)
  }
}
window.tandemDB=PROJECT_URL?createClient(PROJECT_URL,PUBLISHABLE_KEY,{
  global:{fetch:reach},
  auth:{persistSession:true,storage:window.sessionStorage,detectSessionInUrl:false,autoRefreshToken:true,flowType:'pkce'}
}):null
