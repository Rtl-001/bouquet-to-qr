import {music} from './piano.js'
import {createFilm} from './film.js'
import {Florist} from './render.js'
import {palettes,smooth,span} from './arrange.js'
import {mix} from './geometry.js'
import {daylight} from './daylight.js'
import {flowers,cssColor,photograph,read,screenCopy} from './paper.js'
import {defaults,wishes,fitMessage,parsePayload,linkFor} from './codec.js'

const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)]
const root=$('#studio'),stage=$('#stage'),canvas=$('#bouquet'),input=$('#message')
const saved=$('#saved'),readout=$('#readout'),boot=window.Boot
delete window.Boot
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const pocket=matchMedia('(max-width:760px) and (orientation:portrait),(max-width:610px)')
const state={...defaults}
const gift=parsePayload(location.hash),receiver=!!gift
if(gift)Object.assign(state,gift)
const audio=Object.fromEntries(['tap','paper','flutter','chime'].map(name=>{
  const sound=new Audio('audio/'+name+'.mp3')
  sound.preload='auto'
  return [name,sound]
}))
let sound=true,toastTimer,photoUrl,scene,started=false
let progress=0,goal=0,previousTime=0,dirty=true,spin=0,rotation=0
let typing=false,rearrange=1,lastLink='',choice=0,turn=0,dragging=false
let gatherAt=null
let startColors,blend=1,sprout=1
let width,height,codeShift
const camera={zoom:1,tilt:0,x:0,z:0},aim={...camera}
const pointers=new Map()
let grip,journey,snapshot,front=false
function play(name,volume=.43){
  if(!sound)return
  const s=audio[name]
  s.volume=volume;s.currentTime=name==='flutter'?.11:0
  s.play().catch(e=>{if(e.name!=='AbortError')console.warn('音效未播放',name,e.name)})
}
function toast(message){
  const bar=$('#toast');bar.textContent=message;bar.hidden=false
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>bar.hidden=true,message.length>21?5200:2420)
}
function labels(){
  const set=(k,attr)=>all('[data-'+k+']').forEach(el=>el.setAttribute('aria-pressed',String(+el.dataset[k]===attr)))
  set('flower',state.flower);set('tone',state.tone);set('wrap',state.wrap)
  const c=palettes[state.tone].colors
  root.style.setProperty('--paper',cssColor(c,9))
  root.style.setProperty('--ink',cssColor(c,8))
  root.style.setProperty('--wish-color',cssColor(c,1))
}
function buildButtons(){
  $('.species').innerHTML=flowers.map((name,i)=>'<button type="button" data-flower="'+i+'"><div><img src="buds/'+i+'.webp" alt=""></div>'+name+'</button>').join('')
  for(const [i,{colors,name}] of palettes.entries()){
    const btn=document.createElement('button')
    btn.type='button';btn.dataset.tone=i;btn.title=name;btn.setAttribute('aria-label',name)
    btn.innerHTML='<i></i><span>'+name+'</span>'
    btn.style.setProperty('--mid',cssColor(colors,0));btn.style.setProperty('--pale',cssColor(colors,2))
    btn.style.setProperty('--deep',cssColor(colors,1))
    $('.palette').appendChild(btn)
  }
  input.value=state.text
  labels()
}
function status(){
  const magnified=aim.zoom>1.01
  const valid=!!state.text.trim()
  stage.classList.toggle('empty',!!goal&&!valid)
  stage.setAttribute('aria-pressed',String(!!goal))
  stage.setAttribute('aria-label',goal?'收回花束，拖动查看花码':'轻点花束变成花码，左右拖动转一转')
  $('#zoom').hidden=$('#scan').hidden=!goal||!valid
  $('#hint span').textContent=goal?'再点一下，收回花束':'轻点花束，变成花码'
  $('#zoom').setAttribute('aria-pressed',String(magnified))
  $('#zoom span').textContent=magnified?'看全貌':'放大看'
  $('#save').disabled=$('#film').disabled=!valid||saving
  root.classList.toggle('preview-code',!!goal&&valid&&!magnified)
  root.classList.toggle('closeup',magnified)
  dirty=true
}
function hideReading(){
  if(readout.hidden)return
  readout.hidden=true
  $('.compose').hidden=false
  fitLines()
}
function fitLines(){
  input.style.height='1.3em'
  input.style.height=input.scrollHeight+'px'
}
function updateMessage(){
  const fitted=fitMessage(input.value)
  if(fitted.text!==input.value)input.value=fitted.text
  if(fitted.cut)toast('已经写满啦，表情会多占一点位置。')
  $('#count').textContent=fitted.used===72||fitted.count===24?'写满啦':fitted.used>fitted.count*3?'还能写约 '+Math.floor((72-fitted.used)/3)+' 个汉字':fitted.count+' / 24'
  state.text=fitted.text
  fitLines()
  syncCode(true)
  status()
}
function syncCode(animate=false){
  if(!state.text.trim())return
  const link=linkFor(state)
  if(link===lastLink)return
  scene.garden.plant(link)
  lastLink=link
  rearrange=animate&&goal&&!reduce.matches?0:1
  scene.garden.update(rearrange)
  front=false
  dirty=true
}
function select(key,value){
  returnToEditor()
  if(state[key]===value)return
  hideReading()
  state[key]=value
  syncCode()
  if(key==='tone'){
    startColors=scene.tints.slice()
    blend=reduce.matches?1:0
    if(blend===1)scene.tints=palettes[value].colors.slice()
  }else if(key==='flower')sprout=reduce.matches?1:0
  labels()
  play(key==='wrap'?'paper':'tap',key==='wrap'?.38:.58)
  dirty=true
}
function resetCamera(){
  journey=null
  Object.assign(aim,{zoom:1,tilt:0,x:0,z:0})
  turn=0
}
function flip(){
  if(!started||job)return
  if(file){
    if(player.paused)player.play().catch(()=>toast('可以下载视频后播放。'))
    else player.pause()
    return
  }
  if(!goal&&!state.text.trim()){input.focus();toast('先写一句想说的话吧。');return}
  hideReading()
  resetCamera()
  if(!progress)spin=Math.atan2(Math.sin(spin),Math.cos(spin))
  goal=1-goal
  stage.setAttribute('aria-busy','true')
  play('tap',.32);play('flutter',.55)
  status()
}
function zoomTo(z,fx=0,fz=0,animate=false){
  journey=animate&&!reduce.matches?{...camera,start:performance.now()}:null
  const next=Math.max(1,Math.min(5,z))
  if(next<1.02){Object.assign(aim,{zoom:1,tilt:0,x:0,z:0});turn=0}
  else Object.assign(aim,{zoom:next,tilt:smooth(1,3.35,next)*.54,x:fx,z:fz})
  status()
}
function resize(){
  if(job)return
  const rect=stage.getBoundingClientRect()
  width=Math.max(1,Math.round(rect.width));height=Math.max(1,Math.round(rect.height))
  const radius=Math.min(width,height)*codeScale()*span/21.44
  const drop=Math.min(24,height*.05)
  codeShift=receiver?(height-stage.parentElement.clientHeight)/2+drop:drop
  const center=receiver?stage.parentElement.clientHeight/2+drop:rect.top+height/2+drop
  root.style.setProperty('--prompt-top',Math.max(0,center-radius-50)+'px')
  const d=Math.min(2.5,devicePixelRatio,2400/Math.max(width,height))
  canvas.width=Math.round(width*d);canvas.height=Math.round(height*d)
  daylight($('#shade'),root.clientWidth,root.clientHeight)
  fitLines()
  if(receiver&&started&&gatherAt===null)paint(0)
  dirty=true
}
function codeScale(){
  const extra=pocket.matches?Math.min(1.106,height/width):1
  return Math.max(1,extra)
}
function paint(time){
  const scale=codeScale()
  const view=smooth(.045,.824,progress)
  const gathered=smooth(0,1,1-progress)
  const offset=codeShift*(1-gathered)*(receiver?1:1-smooth(1,1.5,camera.zoom))
  canvas.style.transform=`translateY(${offset}px)`
  const k=2*Math.min(width,height)*scale*camera.zoom/10.72
  scene.render({...state,time:reduce.matches?0:time*.001,progress,scale,sprout,spin:spin*(1-view)+rotation*view,
    zoom:camera.zoom,tilt:camera.tilt,panX:k*camera.x/width,panY:k*camera.z/height-(receiver?0:.08*gathered)})
  front=progress===1&&camera.zoom===1&&!camera.tilt&&!rotation&&blend===1&&rearrange===1&&sprout===1
  if(front&&!receiver)snapshot=screenCopy(scene,state,snapshot)
}
function tick(t){
  if(job||file){
    previousTime=t
    requestAnimationFrame(tick)
    return
  }
  const dt=Math.max(0,Math.min(.095,(t-previousTime)*.001));previousTime=t
  if(receiver&&gatherAt!==null){
    const next=reduce.matches?0:Math.max(0,1-Math.max(0,t-gatherAt)/1450)
    if(next!==progress){progress=next;dirty=true}
  }else if(!receiver&&goal!==progress){
    const amount=reduce.matches?1:dt/.56
    progress=goal?Math.min(1,progress+amount):Math.max(0,progress-amount)
    dirty=true
  }
  if(goal===progress&&stage.getAttribute('aria-busy')==='true'){
    stage.setAttribute('aria-busy','false')
    play('chime',.25)
    if(receiver)$('#wish').classList.add('shown')
  }
  if(rearrange<1){
    rearrange=Math.min(1,rearrange+dt/.32)
    scene.garden.update(rearrange);dirty=true
  }
  if(blend<1){
    blend=Math.min(1,blend+dt/.211)
    const q=smooth(0,1,blend)
    const target=palettes[state.tone].colors
    for(let i=0;i<target.length;i++)scene.tints[i]=mix(startColors[i],target[i],q)
    dirty=true
  }
  if(sprout<1){sprout=Math.min(1,sprout+dt/.273);dirty=true}
  const ease=reduce.matches?1:1-Math.exp(-dt*(dragging?31:goal?17:22))
  if(journey){
    const q=smooth(0,427,t-journey.start)
    const zoom=mix(journey.zoom,aim.zoom,q)
    camera.x=mix(journey.x*journey.zoom,aim.x*aim.zoom,q)/zoom
    camera.z=mix(journey.z*journey.zoom,aim.z*aim.zoom,q)/zoom
    camera.tilt=mix(journey.tilt,aim.tilt,q)
    camera.zoom=zoom
    if(q===1)journey=null
    dirty=true
  }else for(const key of ['zoom','tilt','x','z'])if(camera[key]!==aim[key]){
    camera[key]=Math.abs(aim[key]-camera[key])<.001?aim[key]:mix(camera[key],aim[key],ease)
    dirty=true
  }
  if(rotation!==turn){
    rotation=Math.abs(rotation-turn)<.001?turn:mix(rotation,turn,ease)
    dirty=true
  }
  if(dirty||(!reduce.matches&&progress<1&&!saved.open)){
    paint(t);dirty=false
  }
  requestAnimationFrame(tick)
}

function gestures(){
  const pt=e=>({x:e.clientX,y:e.clientY})
  function pinch(){
    const [a,b]=pointers.values()
    return Math.hypot(a.x-b.x,a.y-b.y)
  }
  const limit=(f,m=3.28)=>Math.max(-m,Math.min(m,f))
  function down(e){
    if(e.button!==0||!started)return
    stage.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,pt(e))
    if(pointers.size===1){
      grip={...pt(e),spin,turn,tilt:aim.tilt,panX:aim.x,panZ:aim.z}
      dragging=false
    }else if(pointers.size===2){
      grip.dist=pinch();grip.zoom=aim.zoom;dragging=true
    }
  }
  function move(e){
    if(file||!pointers.has(e.pointerId))return
    pointers.set(e.pointerId,pt(e))
    const dx=e.clientX-grip.x,dy=e.clientY-grip.y
    if(!dragging&&dx*dx+dy*dy<25)return
    journey=null;dragging=true
    stage.classList.add('moving')
    if(pointers.size>1){
      if(goal&&grip.dist>0)zoomTo(grip.zoom*pinch()/grip.dist,aim.x,aim.z)
      return
    }
    if(grip.dist)return
    if(!goal)spin=grip.spin+dx*8/Math.min(width,height)
    else if(aim.zoom>1.01){
      const k=10.72/Math.min(width,height)/aim.zoom
      aim.x=limit(grip.panX+dx*k);aim.z=limit(grip.panZ-dy*k)
    }else{
      aim.tilt=Math.min(.79,Math.abs(grip.tilt+dy*.006))
      turn=limit(grip.turn+dx*.003,.47)
    }
    dirty=true
  }
  function up(e){
    if(!pointers.delete(e.pointerId))return
    if(pointers.size)return
    if(!dragging&&e.type==='pointerup')flip()
    else if(aim.zoom<1.02)resetCamera()
    stage.classList.remove('moving')
    dragging=false
  }
  stage.addEventListener('pointerdown',down)
  stage.addEventListener('pointermove',move)
  for(const event of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(event,up)
  stage.addEventListener('click',e=>{if(e.detail===0&&!e.pointerType)flip()})
  stage.addEventListener('keydown',e=>{
    if(e.key===' '||e.key==='Enter'){
      e.preventDefault();if(!e.repeat)flip()
    }else if(e.key==='Escape'){resetCamera();status()}
  })
  stage.addEventListener('wheel',e=>{
    if(!goal||file)return
    e.preventDefault()
    const k=10.72/Math.min(width,height)/aim.zoom
    const next=Math.max(1,Math.min(5,aim.zoom*Math.exp(-e.deltaY*(e.deltaMode===1?.052:.00229))))
    const r=stage.getBoundingClientRect(),delta=1-aim.zoom/next
    const x=aim.x-(e.clientX-r.x-width*.5)*k*delta
    const z=aim.z+(e.clientY-r.y-height*.5)*k*delta
    zoomTo(next,limit(x),limit(z))
  },{passive:false})
}
function takePicture(size){
  // Snapshot the settled arrangement even if the button was hit mid-edit.
  if(rearrange<1){rearrange=1;scene.garden.update(1)}
  try{return photograph(scene,state,size)}finally{paint(performance.now());dirty=true}
}
function scan(){
  play('tap')
  if(!readout.hidden){hideReading();return}
  let link=front&&!dirty?read(snapshot):null
  if(link!==lastLink)link=read(takePicture(864))
  const found=link===lastLink&&parsePayload(link.slice(link.indexOf('#')))
  if(!found){toast('这次没读清，试试把话写短一点。');return}
  readout.classList.toggle('long',fitMessage(found.text).count>15)
  readout.querySelector('strong').textContent=found.text
  $('.compose').hidden=true
  readout.hidden=false
}
const player=$('#filmPlayer'),receipt=$('#receipt'),making=$('#making')
let job=null,file=null,saving=false

function previewHint(){
  $('#hint span').textContent=player.paused?'轻点播放视频':'轻点暂停视频'
  stage.setAttribute('aria-label',player.paused?'播放花信视频':'暂停花信视频')
}
function returnToEditor(){
  if(!file)return
  player.pause()
  player.hidden=receipt.hidden=true
  player.removeAttribute('src')
  player.load()
  URL.revokeObjectURL(file.url)
  for(const a of [$('#filmFile'),$('#getFilm')])a.removeAttribute('href')
  file=null
  root.classList.remove('playing')
  status();fitLines()
}
function updateBar(percent){
  $('#busyLabel').textContent=percent<4?'正在准备花束':percent<70?'正在制作视频':percent<93?'正在整理画面':'正在试扫片尾'
  $('#percent').textContent=percent+'%'
  $('#making progress').value=percent
}
function present(clip,name){
  file=clip
  const bytes=(clip.blob.size/1000000).toFixed(1)
  $('#filmFile strong').textContent=name
  $('#filmFile small').textContent='已做好 · '+clip.seconds.toFixed(1)+' 秒 · '+bytes+' MB'
  for(const a of [$('#filmFile'),$('#getFilm')]){
    a.href=clip.url;a.download=name
  }
  const mobile=pocket.matches||matchMedia('(pointer:coarse)').matches
  if(mobile&&navigator.share&&navigator.canShare&&typeof File==='function'){
    const files=[new File([clip.blob],name,{type:'video/mp4'})]
    try{if(navigator.canShare({files}))clip.share={files}}
    catch(e){console.warn('系统分享不可用',e)}
  }
  $('#sendFilm').hidden=!clip.share
  $('#getFilm').hidden=!!clip.share
  root.classList.add('playing')
  receipt.hidden=player.hidden=false
  if(!clip.share)$('#getFilm').click()
  player.muted=!sound
  player.play().catch(()=>{
    if(file!==clip)return
    player.muted=true
    player.play().catch(()=>{if(file===clip)previewHint()})
  })
  previewHint()
}
async function sendVideo(){
  if(!file?.share)return
  try{await navigator.share(file.share)}catch(e){
    if(e.name!=='AbortError'){
      $('#sendFilm').hidden=true;$('#getFilm').hidden=false
      toast('这里不能直接转发，可以先下载视频。')
    }
  }
}
async function makeVideo(){
  if(job||saving||!started)return
  updateMessage()
  if(!state.text.trim()){input.focus();return}
  const gift={...state,text:state.text.trim()}
  const name='花信·'+palettes[gift.tone].name+flowers[gift.flower]+'.mp4'
  job=new AbortController()
  root.classList.add('producing')
  $('main').inert=true;making.hidden=false;$('#toast').hidden=true
  $('#cancelFilm').focus({preventScroll:true})
  scene.garden.update(1);rearrange=blend=sprout=1
  scene.tints=palettes[gift.tone].colors.slice()
  let result
  try{
    result=await createFilm(scene,gift,sound,player,job,updateBar)
  }catch(e){
    console.error(e)
    result={message:'视频没做好，可以先保存花码。'}
  }finally{
    job=null
    $('main').inert=false;making.hidden=true
    root.classList.remove('producing')
    previousTime=performance.now()
    resize()
  }
  if(result.url)present(result,name)
  else{
    toast(result.message)
    $('#film').focus({preventScroll:true})
  }
}
function save(){
  if(!state.text.trim()||job||saving)return
  play('paper',.48)
  const name='花信·'+palettes[state.tone].name+flowers[state.flower]+'.png'
  saving=true
  $('#save span').textContent='正在存图'
  status()
  let image
  try{image=takePicture(1680)}catch(error){console.error(error)}
  function release(blob){
    saving=false
    $('#save span').textContent='保存花码'
    status()
    if(!blob){toast('图片没存好，请再试一次。');return}
    if(photoUrl)URL.revokeObjectURL(photoUrl)
    photoUrl=URL.createObjectURL(blob)
    const link=$('#download')
    link.download=name;link.href=photoUrl
    if(pocket.matches||matchMedia('(pointer:coarse)').matches){
      $('#photo').src=photoUrl
      saved.showModal()
    }else{
      link.click()
      toast('花码做好了，发给她扫一扫吧。')
    }
  }
  if(image)image.toBlob(release,'image/png')
  else release(null)
}

function listen(){
  for(const key of ['flower','tone','wrap'])for(const button of all('[data-'+key+']')){
    button.addEventListener('click',()=>select(key,+button.dataset[key]))
  }
  $('#words').addEventListener('click',e=>{if(e.target.id==='words')input.focus()})
  input.addEventListener('input',e=>{if(!typing&&!e.isComposing)updateMessage()})
  input.addEventListener('compositionstart',()=>typing=true)
  input.addEventListener('compositionend',()=>{typing=false;updateMessage()})
  input.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.isComposing&&!typing){e.preventDefault();input.blur()}
  })
  input.addEventListener('blur',()=>{input.scrollLeft=0;input.scrollTop=0})
  $('#shuffle').addEventListener('click',()=>{
    do{choice=(choice+1)%wishes.length}while(wishes[choice]===input.value)
    input.value=wishes[choice];updateMessage();play('tap')
  })
  $('#hint').addEventListener('click',flip)
  $('#zoom').addEventListener('click',()=>{
    play('tap')
    if(aim.zoom>1.01)zoomTo(1,0,0,true)
    else zoomTo(3.39,width<1.24*height?2.985:2.44,-2.054,true)
  })
  $('#scan').addEventListener('click',scan)
  $('#readout button').addEventListener('click',hideReading)
  $('#save').addEventListener('click',save)
  $('#film').addEventListener('click',makeVideo)
  $('#cancelFilm').addEventListener('click',()=>job?.abort())
  $('#sendFilm').addEventListener('click',sendVideo)
  $('#finishFilm').addEventListener('click',returnToEditor)
  for(const event of ['play','pause'])player.addEventListener(event,()=>{if(file)previewHint()})
  window.addEventListener('pagehide',()=>job?.abort())
  $('#close').addEventListener('click',()=>saved.close())
  saved.addEventListener('click',e=>{if(e.target===saved)saved.close()})
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!saved.open){
      if(job){job.abort();return}
      if(file){returnToEditor();return}
      hideReading();resetCamera();status()
    }
  })
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    job?.abort();started=false
    const loader=$('#loader')
    loader.hidden=false;loader.querySelector('.read span').textContent='画面暂时中断了'
    const retry=loader.querySelector('button')
    retry.hidden=false;retry.onclick=()=>location.reload()
  })
  gestures()
}
async function openStudio(){
  boot.step(44,'正在准备花色')
  if(receiver){
    labels()
    root.classList.add('gift')
    stage.removeAttribute('role');stage.removeAttribute('tabindex');stage.removeAttribute('aria-label')
    $('#wish').hidden=false
    $('#wish strong').textContent=gift.text
  }else buildButtons()
  await Promise.all(all('#studio img[src]').map(img=>img.decode()))
  if(!boot.active)return
  boot.step(50,'正在布置花房')
  await boot.paint()
  resize()
  scene=new Florist(canvas,state)
  for(const [i,name] of flowers.entries()){
    if(!boot.active)return
    boot.step(57+i*9,'正在整理'+name)
    await boot.paint()
    scene.prepare(i)
    scene.render({...state,flower:i})
  }
  if(!boot.active)return
  boot.step(94,'正在点亮花房')
  new ResizeObserver(resize).observe(stage)
  $('#sound').addEventListener('click',e=>{
    sound=!sound
    if(receiver&&(!sound||gatherAt!==null))music(sound)
    if(file)player.muted=!sound
    const b=e.currentTarget
    b.setAttribute('aria-pressed',String(sound))
    b.title=sound?'关闭音效':'开启音效'
    b.setAttribute('aria-label',b.title)
    if(!sound)Object.values(audio).forEach(x=>x.pause())
    else play('tap')
  })
  if(receiver){
    scene.garden.plant(linkFor(state))
    scene.garden.update(1)
    progress=goal=1
    const accept=document.createElement('button')
    accept.id='accept'
    accept.textContent='轻点，收下这束花'
    stage.parentElement.append(accept)
    function gather(){
      if(gatherAt!==null)return
      document.removeEventListener('WeixinJSBridgeReady',autoPlay)
      goal=0
      accept.remove()
      stage.setAttribute('aria-busy','true')
      previousTime=gatherAt=performance.now()
      requestAnimationFrame(tick)
    }
    accept.addEventListener('click',()=>{
      if(gatherAt!==null)return
      gather()
      if(sound)music(true)
    },{once:true})
    async function autoPlay(){
      if(!sound||gatherAt!==null)return
      // A blocked play() can stay pending indefinitely.
      const timeout=setTimeout(()=>{
        if(gatherAt===null)music(false)
      },1500)
      const playing=await music(true)
      clearTimeout(timeout)
      if(playing&&sound)gather()
    }
    if(window.WeixinJSBridge)autoPlay()
    else document.addEventListener('WeixinJSBridgeReady',autoPlay,{once:true})
  }else{
    listen()
    updateMessage()
  }
  paint(performance.now())
  await boot.paint()
  if(!boot.active)return
  previousTime=performance.now()
  started=true
  if(!receiver)requestAnimationFrame(tick)
  await boot.ready()
}
openStudio().catch(e=>{
  console.error(e)
  boot.fail(e.message?.startsWith('这台设备')?e.message:'花房没能准备好，请重新加载。')
})
