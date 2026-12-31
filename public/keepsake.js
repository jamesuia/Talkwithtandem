// One keepsake for every completed month. It is drawn from the month and the history it
// belongs to, so both partners see the same piece and nothing about it needs storing.
// It never reflects how a conversation went. There is no better or worse piece.
const Keepsake=(()=>{
  // Two hues for each month, moving through the year like seasons.
  const hues=[[262,200],[334,276],[158,268],[338,128],[88,24],[46,178],[12,186],[36,318],[214,26],[272,22],[318,44],[222,42]]
  const guest=crypto.randomUUID()
  function random(text){
    let h=2166136261
    for(const c of text)h=Math.imul(h^c.charCodeAt(0),16777619)
    return ()=>{
      h=h+0x6D2B79F5|0
      let t=Math.imul(h^h>>>15,1|h)
      t=t+Math.imul(t^t>>>7,61|t)^t
      return ((t^t>>>14)>>>0)/4294967296
    }
  }
  function design(key,space=Account.space()||guest){
    const r=random(space+'|'+key), between=(a,b)=>a+r()*(b-a)
    const pair=hues[+key.slice(5)-1]
    const lobes=[3+Math.floor(r()*4),0]
    lobes[1]=lobes[0]+1+Math.floor(r()*3)
    return {
      tilt:between(-.6,.6),apart:between(.4,.5),
      stars:Array.from({length:7},()=>[between(0,6.283),between(1.06,1.3),between(.5,1.3)]),
      rings:lobes.map((n,i)=>({n,hue:pair[i]+between(-9,9),spread:between(.24,.46),twist:between(1.2,4.4),phase:between(0,6.283),wave:between(.015,.05),waves:2+Math.floor(r()*3)}))
    }
  }
  const color=(h,l,a)=>`hsla(${h},88%,${l}%,${a})`
  function centers(x,y,R,d,tilt){
    const dx=Math.cos(tilt)*d.apart*R, dy=Math.sin(tilt)*d.apart*R
    return [[x-dx,y-dy],[x+dx,y+dy]]
  }
  function glow(c,x,y,R,d,tilt){
    c.globalCompositeOperation='lighter'
    const spots=centers(x,y,R,d,tilt).map(([a,b],i)=>[a,b,R*.95,color(d.rings[i].hue,58,.2)])
    spots.push([x,y,R*.5,color(32,82,.17)])
    for(const [a,b,size,tint] of spots){
      const g=c.createRadialGradient(a,b,0,a,b,size)
      g.addColorStop(0,tint)
      g.addColorStop(1,'transparent')
      c.fillStyle=g
      c.fillRect(a-size,b-size,size*2,size*2)
    }
  }
  // Each ring is a ribbon of fine closed lines. Drawing part of the range animates it.
  function lines(c,x,y,R,d,{tilt=d.tilt,count=40,from=0,to=count}={}){
    c.globalCompositeOperation='lighter'
    c.lineWidth=Math.max(.45,R*.0052)
    const steps=Math.max(90,Math.min(300,Math.round(R*1.6)))
    centers(x,y,R,d,tilt).forEach(([a,b],side)=>{
      const q=d.rings[side]
      for(let i=from;i<to;i++){
        const t=i/(count-1)-.5
        c.beginPath()
        for(let s=0;s<=steps;s++){
          const o=s/steps*Math.PI*2
          const r=R*.56*(1+t*q.spread*Math.sin(q.n*o+q.phase+t*q.twist)+t*.1+q.wave*Math.sin(q.waves*o+q.phase))
          c[s?'lineTo':'moveTo'](a+Math.cos(o+tilt)*r,b+Math.sin(o+tilt)*r)
        }
        c.closePath()
        c.strokeStyle=color(q.hue+t*34,74-Math.abs(t)*16,Math.min(.9,11/count+.05))
        c.stroke()
      }
    })
  }
  function stars(c,x,y,R,d){
    c.globalCompositeOperation='lighter'
    for(const [o,far,size] of d.stars){
      c.beginPath()
      c.arc(x+Math.cos(o)*R*far,y+Math.sin(o)*R*far*.86,R*.0085*size,0,7)
      c.fillStyle='#fff0dfb8'
      c.fill()
    }
  }
  function fit(canvas){
    const size=canvas.clientWidth||canvas.width, scale=Math.min(3,window.devicePixelRatio||1)
    canvas.width=canvas.height=Math.round(size*scale)
    const c=canvas.getContext('2d')
    c?.scale(scale,scale)
    return [c,size]
  }
  function draw(canvas,key,animate){
    const [c,size]=fit(canvas)
    if(!c)return
    const d=design(key), mid=size/2, R=size*.41, count=size<90?15:40
    glow(c,mid,mid,R,d,d.tilt)
    if(!animate||pauseMotion)
      {lines(c,mid,mid,R,d,{count});if(size>90)stars(c,mid,mid,R,d);return}
    let done=0
    const began=performance.now()
    const frame=now=>{
      if(!canvas.isConnected)return
      const to=Math.min(count,Math.ceil((1-Math.pow(1-Math.min(1,(now-began)/2300),2))*count))
      if(to>done)lines(c,mid,mid,R,d,{count,from:done,to})
      done=to
      if(done<count)requestAnimationFrame(frame)
      else stars(c,mid,mid,R,d)
    }
    requestAnimationFrame(frame)
  }
  // Twelve pieces link into one wreath. An open month is a quiet outline, never a loss.
  function wreath(c,size,year,months,x=size/2,y=size/2){
    for(let i=0;i<12;i++){
      const key=monthKey(year,i), o=i/12*Math.PI*2-Math.PI/2, tilt=o+Math.PI/2
      const a=x+Math.cos(o)*size*.345, b=y+Math.sin(o)*size*.345, R=size*.107, d=design(key)
      if(months.has(key)){
        glow(c,a,b,R*1.1,d,tilt)
        lines(c,a,b,R,d,{tilt,count:size>700?30:20})
      }else{
        c.globalCompositeOperation='source-over'
        c.strokeStyle='#e6dcff24'
        c.lineWidth=Math.max(.6,size*.0014)
        for(const [m,n] of centers(a,b,R,d,tilt)){c.beginPath();c.arc(m,n,R*.56,0,7);c.stroke()}
      }
    }
    c.globalCompositeOperation='source-over'
    c.fillStyle='#f7f3fa'
    c.textAlign='center'
    c.textBaseline='middle'
    c.font=`400 ${size*.095}px DM, sans-serif`
    c.fillText(year,x,y)
  }
  async function save(kind,button){
    const label=button.textContent
    button.disabled=true
    try{
      await document.fonts?.load('400 40px DM')
      const w=1600,h=2000,canvas=document.createElement('canvas')
      canvas.width=w;canvas.height=h
      const c=canvas.getContext('2d')
      c.fillStyle='#0c0b19'
      c.fillRect(0,0,w,h)
      for(const [x,y,r,tint] of [[200,200,1300,'#4a2f7a55'],[1500,1900,1300,'#a35a5038']]){
        const g=c.createRadialGradient(x,y,0,x,y,r)
        g.addColorStop(0,tint);g.addColorStop(1,'transparent')
        c.fillStyle=g;c.fillRect(0,0,w,h)
      }
      const single=kind.length>4
      if(single){
        const d=design(kind)
        glow(c,w/2,870,610,d,d.tilt);lines(c,w/2,870,610,d,{count:64});stars(c,w/2,870,610,d)
      }else wreath(c,1480,+kind,savedMonths,w/2,880)
      c.globalCompositeOperation='source-over'
      c.textAlign='center'
      c.fillStyle='#f7f3fa'
      c.font='400 76px DM, sans-serif'
      c.fillText(single?labelFor(kind):'Our year, together',w/2,1760)
      c.fillStyle='#afa8c2'
      c.font='400 36px DM, sans-serif'
      c.fillText('Tandem',w/2,1850)
      const blob=await new Promise(done=>canvas.toBlob(done,'image/png'))
      if(!blob)throw Error()
      const name='tandem-'+kind+'.png', file=new File([blob],name,{type:'image/png'})
      // Phones save pictures from the share sheet. Computers download them.
      if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[file]})){
        try{await navigator.share({files:[file]})}catch(e){if(e.name!=='AbortError')throw e}
      }else{
        const url=URL.createObjectURL(blob), a=document.createElement('a')
        a.href=url;a.download=name;a.click()
        setTimeout(()=>URL.revokeObjectURL(url),30000)
      }
      button.textContent=label
    }catch{button.textContent='Couldn’t save. Try again'}
    button.disabled=false
  }
  const monthName=key=>labelFor(key).split(' ')[0]
  function open(key){
    dialog(monthName(key)+' keepsake',`<canvas class="keepsakeLarge" id="keepsakeArt" role="img" aria-label="Two glowing rings, drawn for ${labelFor(key)}"></canvas>
      <p>This piece belongs to ${labelFor(key)}. ${Account.guest()?'Guest keepsakes disappear when you leave. Sign in before a check-in to keep them.':Account.shared()?'You both have the same one, and no other couple does.':'No one else has this one.'}</p>
      <button class="primary wide" id="saveKeepsake">Save as a picture</button>
      <button class="wide" onclick="Keepsake.year(${key.slice(0,4)})">See your ${key.slice(0,4)}</button>`)
    modal.className='keepsakeDialog'
    draw(el('keepsakeArt'),key,true)
    el('saveKeepsake').onclick=e=>save(key,e.currentTarget)
  }
  async function year(y){
    const count=[...savedMonths].filter(k=>k.startsWith(y+'-')).length
    dialog('Your year',`<canvas class="keepsakeLarge" id="keepsakeArt" role="img" aria-label="A ring of twelve links for ${y}. ${count} ${count===1?'is':'are'} filled in."></canvas>
      <p>${count===12?'Twelve months, twelve conversations. Your picture is complete.':'Each check-in adds its own link. Open months are part of the picture too.'}</p>
      ${count?'<button class="primary wide" id="saveKeepsake">Save as a picture</button>':''}
      <button class="wide" onclick="showYear(${y})">Back to history</button>`)
    modal.className='keepsakeDialog'
    if(count)el('saveKeepsake').onclick=e=>save(String(y),e.currentTarget)
    const canvas=el('keepsakeArt')
    try{await document.fonts?.load('400 40px DM')}catch{}
    if(!canvas.isConnected)return
    const [c,size]=fit(canvas)
    if(c)wreath(c,size,y,savedMonths)
  }
  // Fill in every small preview inside a container.
  function paint(host){host.querySelectorAll('canvas[data-keepsake]').forEach(c=>draw(c,c.dataset.keepsake,c.hasAttribute('data-reveal')))}
  const thumb=key=>`<canvas data-keepsake="${key}" aria-hidden="true"></canvas>`
  const button=(key,reveal)=>`<button class="keepsakeButton${reveal?' reveal':''}" onclick="Keepsake.open('${key}')" aria-haspopup="dialog" aria-label="Open your ${labelFor(key)} keepsake">
    <canvas data-keepsake="${key}" ${reveal?'data-reveal':''} aria-hidden="true"></canvas>${reveal?`<span>Your ${monthName(key)} keepsake</span>`:''}</button>`
  return {open,year,paint,thumb,button,design}
})()
