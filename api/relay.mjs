// Backup route to Supabase for browsers that block direct requests to it. The browser tries
// Supabase first and only comes here if that fails. Nothing is stored or logged.
export const config={maxDuration:30}
const ALLOWED=/^\/(?:auth\/v1\/(?:otp|verify|token|user|logout)|rest\/v1\/rpc\/tandem[a-z_]*)$/
const PASS=['authorization','content-type','accept','prefer','accept-profile','content-profile','x-client-info','x-supabase-api-version']
const refuse=status=>Response.json({message:'Request not allowed'},{status,headers:{'Cache-Control':'no-store'}})

async function relay(request){
  const base=(process.env.SUPABASE_URL||'').trim().replace(/\/$/,''), key=(process.env.SUPABASE_PUBLISHABLE_KEY||'').trim()
  if(!base||!key)return refuse(503)
  const here=new URL(request.url), origin=request.headers.get('origin')
  // Only Tandem's own pages may use this route.
  if(request.headers.get('apikey')!==key)return refuse(403)
  if(origin&&new URL(origin).host!==(request.headers.get('x-forwarded-host')||request.headers.get('host')||here.host))return refuse(403)
  let target
  try{target=new URL(here.searchParams.get('to')||'',base)}catch{return refuse(400)}
  if(target.origin!==new URL(base).origin||!ALLOWED.test(target.pathname))return refuse(404)
  const headers={apikey:key}
  for(const name of PASS){const value=request.headers.get(name);if(value)headers[name]=value}
  const body=request.method==='POST'?await request.text():undefined
  if(body?.length>350000)return refuse(413)
  try{
    const r=await fetch(target,{method:request.method,headers,body,redirect:'manual',signal:AbortSignal.timeout(25000)})
    const out=new Headers({'Cache-Control':'no-store'})
    for(const name of ['content-type','retry-after','x-supabase-api-version']){const value=r.headers.get(name);if(value)out.set(name,value)}
    return new Response(r.status===204?null:await r.arrayBuffer(),{status:r.status,headers:out})
  }catch{return refuse(502)}
}
export const GET=relay
export const POST=relay
