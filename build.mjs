import {build} from 'esbuild'
import {cp,readFile,rm,writeFile} from 'node:fs/promises'

process.loadEnvFile && (await import('node:fs')).existsSync('.env.local') && process.loadEnvFile('.env.local')
const url=(process.env.SUPABASE_URL||'').trim().replace(/\/$/,'')
const key=(process.env.SUPABASE_PUBLISHABLE_KEY||'').trim()
if(url||key){
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||!/^sb_publishable_[\w-]+$/.test(key))
    throw Error('Use the HTTPS Supabase project URL and the sb_publishable_ key together. Never enter a secret or service key.')
}else console.warn('Guest-only build. Add both Supabase variables for accounts.')
await rm('dist',{recursive:true,force:true})
await cp('public','dist',{recursive:true})
// Contact details live in Vercel, so they stay out of the public repository.
const safe=text=>(text||'').trim().replace(/[&<>"]/g,c=>'&#'+c.charCodeAt()+';')
const operator=safe(process.env.OPERATOR_NAME), contact=safe(process.env.CONTACT_EMAIL)
if(!contact)console.warn('Add CONTACT_EMAIL so people can reach you from the privacy policy.')
const policy=await readFile('dist/privacy.html','utf8')
await writeFile('dist/privacy.html',policy
  .replace('<!--OPERATOR-->',()=>operator?' run by '+operator:'')
  .replace('<!--CONTACT-->',()=>contact?` For questions or requests about your information, email <a href="mailto:${contact}">${contact}</a>.`:''))
await build({entryPoints:['client.mjs'],bundle:true,format:'iife',minify:true,legalComments:'external',
  outfile:'dist/client.js',target:'es2022',define:{PROJECT_URL:JSON.stringify(url),PUBLISHABLE_KEY:JSON.stringify(key)}})
