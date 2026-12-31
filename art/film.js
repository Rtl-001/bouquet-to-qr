import {openEncoder} from './encoder.js'
import {movie,frames,fps} from './mp4.js'
import {palettes,span,smooth} from './arrange.js'
import {linkFor} from './codec.js'
import {cssColor,read} from './paper.js'
import {daylight} from './daylight.js'
import piano from './piano.aac'

const lastMove=84
const unsupported='这个浏览器暂时存不了视频，先点「保存花码」发图片吧。'
const failed='视频没做好，可以重试，或先保存花码发图片。'
const cancelled='已取消，花和祝福都在。'
const abortError=()=>new DOMException(cancelled,'AbortError')
const canvas=(w,h)=>{
  const surface=document.createElement('canvas')
  surface.width=w;surface.height=h
  return surface
}

async function chooseEncoder(){
  if(!globalThis.VideoFrame||!globalThis.VideoEncoder?.isConfigSupported)return null
  for(const [width,height,bitrate,level] of [[720,1280,3350000,'1f'],[432,768,1740000,'1e']]){
    const config={codec:'avc1.42e0'+level,width,height,bitrate,framerate:fps,latencyMode:'realtime',avc:{format:'avc'}}
    if((await VideoEncoder.isConfigSupported(config)).supported)return config
  }
  return null
}

// No message text, control labels or other page content is copied onto the gift.
// It is the same garden and WebGL mesh as the one in the editor.
function postcard(scene,state,{width,height}){
  const sheet=canvas(width,height),g=sheet.getContext('2d',{alpha:false})
  const paper=canvas(width,height),b=paper.getContext('2d',{alpha:false})
  const colors=palettes[state.tone].colors,k=width/720,ink=cssColor(colors,8)
  const wash=canvas(width,height)
  daylight(wash,width,height)
  b.fillStyle=cssColor(colors,9);b.fillRect(0,0,width,height)
  b.globalAlpha=.49;b.drawImage(wash,0,0);b.globalAlpha=1
  b.scale(k,k);b.textAlign='center';b.textBaseline='middle'
  b.fillStyle=b.strokeStyle=ink
  b.font='600 51px "Songti SC","STSong","Noto Serif CJK SC",serif'
  if('letterSpacing' in b)b.letterSpacing='5px'
  b.fillText('有句话，藏在花里',361,168)
  b.save()
  b.translate(360,90);b.rotate(.13)
  for(let i=0;i<5;i++){
    b.rotate(Math.PI*.4)
    b.beginPath();b.ellipse(0,-11,6.6,10.9,.02,0,Math.PI*2)
    b.globalAlpha=.58+.078*i;b.fill()
  }
  b.fillStyle=cssColor(colors,3)
  b.beginPath();b.arc(0,0,4.5,0,7);b.fill()
  b.restore()
  const lens=scene.canvas
  lens.width=width;lens.height=Math.round(840*k)
  const n=scene.garden.n
  const codeScale=n/(n+8.8)*10.72/span
  return i=>{
    const time=i/fps,p=Math.min(1,Math.max(0,(i-63)/(lastMove-63)))
    const approach=smooth(0,63,i)
    const scale=1.045+.066*approach+(codeScale-1.111)*smooth(0,.33,p)
    scene.render({...state,progress:p,scale,time:.42+time,spin:(-.139+.248*approach)*(1-smooth(0,.81,p))})
    g.drawImage(paper,0,0)
    g.drawImage(lens,0,Math.round((height-lens.height)/2))
    g.save();g.scale(k,k);g.textBaseline='middle';g.textAlign='center'
    g.fillStyle=ink;g.strokeStyle=ink
    g.globalAlpha=.87
    if('letterSpacing' in g)g.letterSpacing='2px'
    g.font='500 32px "PingFang SC","Microsoft YaHei",sans-serif'
    g.globalAlpha=.92*smooth(.36,1,p)
    g.fillText('暂停截图，微信扫码收花',361,1093)
    g.globalAlpha=.5
    g.lineWidth=1.7
    g.beginPath();g.moveTo(253,1191);g.lineTo(310,1191);g.moveTo(410,1191);g.lineTo(467,1191);g.stroke()
    g.globalAlpha=.76;g.font='600 29px "Songti SC","STSong",serif'
    g.fillText('花信',361,1191);g.restore()
    return sheet
  }
}

// Preflight the real compressed file, including its last QR, before offering
// it for saving. The return value is the same local video used for playback.
async function inspect(video,url,config,expected,wait){
  const loaded=new Promise((resolve,reject)=>{
    video.onerror=()=>reject(Error('无法读取视频'))
    video.onloadedmetadata=()=>{
      if(video.videoWidth!==config.width||video.videoHeight!==config.height||
         !Number.isFinite(video.duration)||Math.abs(video.duration-frames/fps)>.1){
        reject(Error('视频不完整'));return
      }
      video.currentTime=video.duration-.82
    }
    video.onseeked=resolve
    video.src=url;video.load()
  })
  try{await wait(loaded)}finally{
    video.onloadedmetadata=video.onseeked=video.onerror=null
  }
  const {width,height}=config
  const square=canvas(width,width),g=square.getContext('2d')
  g.drawImage(video,0,(height-width)/2,width,width,0,0,width,width)
  if(read(square)!==expected)throw Error('花码未能读回')
  video.currentTime=0
}

export async function createFilm(scene,state,video,control,advance){
  const {signal}=control
  let url,encoder,why
  const fail=error=>{if(!signal.aborted){why=error;control.abort()}}
  const check=()=>{if(signal.aborted)throw why||abortError()}
  const wait=promise=>new Promise((resolve,reject)=>{
    check()
    const abort=()=>reject(why||abortError())
    signal.addEventListener('abort',abort,{once:true})
    const clear=()=>signal.removeEventListener('abort',abort)
    promise.then(value=>{clear();resolve(value)},err=>{clear();reject(err)})
  })
  const yieldFrame=()=>wait(new Promise(requestAnimationFrame))
  const deadline=setTimeout(()=>fail(Error('制作超时')),45000)
  try{
    advance(1)
    const config=await wait(chooseEncoder())
    check()
    if(!config)return {message:unsupported}
    const {width,height}=config
    encoder=await openEncoder(config,wait,signal)
    await yieldFrame()
    const draw=postcard(scene,state,config)
    let sheet
    for(let i=0;i<frames;i++){
      check()
      if(i<=lastMove)sheet=draw(i)
      const frame=new VideoFrame(sheet,{timestamp:Math.round(i*1e6/fps),duration:Math.round((i+1)*1e6/fps)-Math.round(i*1e6/fps)})
      try{await encoder.request({frame,key:i===0||i===lastMove||i===168},[frame])}finally{frame.close()}
      // After landing, encode duplicates of the finished picture. No new
      // flower geometry or shadows have to be drawn for the reading hold.
      if(i<lastMove||i%10===0){
        advance(i<=lastMove?4+Math.floor(66*i/lastMove):70+Math.floor(20*(i-lastMove)/(frames-lastMove)))
        await yieldFrame()
      }
    }
    const {samples,keyframes,avc}=await encoder.request({finish:true})
    check();advance(93)
    const blob=movie({width,height,samples,keyframes,avc,music:piano})
    url=URL.createObjectURL(blob)
    await inspect(video,url,config,linkFor(state),wait)
    check();advance(100)
    return {url,blob,seconds:frames/fps}
  }catch(error){
    if(url){
      video.removeAttribute('src');video.load()
      URL.revokeObjectURL(url)
    }
    if(signal.aborted&&!why)return {message:cancelled}
    console.warn('视频制作中断',error)
    if(error?.message?.startsWith('配乐'))return {message:'钢琴配乐写入失败，请刷新后重试。'}
    return {message:error?.name==='NotSupportedError'?unsupported:
      error?.message==='花码未能读回'?'这段视频的花码没读清，试试缩短祝福或保存花码吧。':failed}
  }finally{
    clearTimeout(deadline)
    encoder?.stop()
  }
}
