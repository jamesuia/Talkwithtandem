import {build} from 'esbuild'
import {cp,rm} from 'node:fs/promises'

process.loadEnvFile && (await import('node:fs')).existsSync('.env.local') && process.loadEnvFile('.env.local')
const url=(process.env.SUPABASE_URL||'').trim().replace(/\/$/,'')
const key=(process.env.SUPABASE_PUBLISHABLE_KEY||'').trim()
if(url||key){
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||!/^sb_publishable_[\w-]+$/.test(key))
    throw Error('Use the HTTPS Supabase project URL and the sb_publishable_ key together. Never enter a secret or service key.')
}else console.warn('Guest-only build. Add both Supabase variables for accounts.')
await rm('dist',{recursive:true,force:true})
await cp('public','dist',{recursive:true})
await build({entryPoints:['client.mjs'],bundle:true,format:'iife',minify:true,legalComments:'external',
  outfile:'dist/client.js',target:'es2022',define:{PROJECT_URL:JSON.stringify(url),PUBLISHABLE_KEY:JSON.stringify(key)}})
