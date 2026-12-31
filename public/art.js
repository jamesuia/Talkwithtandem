const icon=(d,w=21)=>`<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`
const bookmark=icon('M5 5Q5 3 7 3H17Q19 3 19 5V21L12 16.6L5 21Z',22)
const closeIcon=icon('M6 6l12 12M18 6L6 18',22)
const lock=icon('M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2',16)
const star=icon('M12 1Q13 11 22 12Q13 13 12 23Q11 13 2 12Q11 11 12 1Z',22)
const down=icon('M6 9l6 6 6-6',17)
const clock=icon('M12 2a10 10 0 1 0 .01 0 M12 6v6l4 2',16)
const menuIcon=icon('M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1')
const art=`<div class="art" aria-hidden="true"><div class="pair"><div class="halo violet"></div><div class="halo gold"></div><i class="light"></i></div></div>`

/* The glows travel with each halo. Paint light falloff and grain once per page,
   then animate just the composited layers, without a frame-by-frame script. */
function paintHalo(warm){
  const n=840,r=n/3.5
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=n
  const ctx=canvas.getContext('2d')
  if(!ctx)return canvas
  const img=ctx.createImageData(n,n)
  const pixels=img.data
  const tint=warm?[255,169,131]:[163,128,255]
  const edge=warm?[255,211,173]:[212,190,255]
  const colorn=warm?[245,166,172]:[172,167,255]
  const sq=x=>x*x
  let rand=warm?103:701
  for(let j=0;j<n;j++){
    const y=(j-n/2)/r
    for(let i=0;i<n;i++){
      const x=(warm?-1:1)*(i-n/2)/r
      const radius=Math.sqrt(x*x+y*y)
      if(radius>1.75)continue
      const p=(j*n+i)*4
      const d=radius-1
      const t=Math.abs(d)
      const a=x/(radius+.001),b=y/(radius+.001)
      const dir=Math.max(0,(1+.98*a-.18*b)*.5)
      const up=Math.exp(-sq((a-.55)/.48))*Math.max(0,-b)
      const low=Math.exp(-sq((a-.47)/.39))*Math.max(0,b)
      const hot=Math.pow(dir,4)
      const strength=.12+.8*hot+.70*up+.42*low+.14*Math.max(-b,0)
      const broad=Math.exp(-sq(t/.34))*(.066+.17*strength)
      const mist=(d<0?.08+.06*(x+.4):0)*Math.min(1,t*19)
      const flare=Math.exp(-t/.09)*(.032+.155*strength)
      const inner=d<0?Math.exp(-t/.24)*(.034+.14*strength):0
      const rim=(.19+.55*strength)*(.7*Math.exp(-sq(d/.007))+.3*Math.exp(-t/.022))
      rand=(Math.imul(1664525,rand)+1013904223)>>>0
      const grain=(rand/4294967296-.5)*(4+12*(broad+mist+inner+flare))
      const fade=Math.min(1,(1.75-radius)*4)
      for(let k=0;k<3;k++){
        pixels[p+k]=fade*((broad+flare)*tint[k]+(inner+mist)*colorn[k]+rim*edge[k]+grain)
      }
      const strength8=Math.max(pixels[p],pixels[p+1],pixels[p+2])
      if(strength8){
        pixels[p+3]=strength8
        for(let k=0;k<3;k++)pixels[p+k]*=255/strength8
      }
    }
  }
  ctx.putImageData(img,0,0)
  return canvas
}
let violetCanvas,goldCanvas
function mountArt(){
  violetCanvas??=paintHalo(false)
  goldCanvas??=paintHalo(true)
  document.querySelector('.violet').append(violetCanvas)
  document.querySelector('.gold').append(goldCanvas)
}
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
let pauseMotion=reduced.matches
function syncMotion(){
  const button=document.getElementById('motion')
  document.documentElement.classList.toggle('still',pauseMotion)
  button.title=pauseMotion?'Play animation':'Pause animation'
  button.setAttribute('aria-label',button.title)
  button.innerHTML=pauseMotion?icon('M7 4l13 8-13 8Z',19):icon('M8 5v14M16 5v14',20)
}
function switchMotion(){pauseMotion=!pauseMotion;syncMotion()}
reduced.addEventListener('change',e=>{pauseMotion=e.matches;syncMotion()})
syncMotion()
document.getElementById('book').innerHTML=bookmark
