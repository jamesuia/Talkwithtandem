import {createClient} from '@supabase/supabase-js'
window.tandemDB=PROJECT_URL?createClient(PROJECT_URL,PUBLISHABLE_KEY,{
  auth:{persistSession:true,storage:window.sessionStorage,detectSessionInUrl:false,autoRefreshToken:true,flowType:'pkce'}
}):null
