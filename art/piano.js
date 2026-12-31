// Each bar has a broken chord and a sparse upper voice in eighth notes.
const bars=[
  [[48,55,64],[76,0,79,81,0,79,0,74]],
  [[47,55,62],[71,0,0,74,79,0,0,0]],
  [[45,52,60],[72,76,0,79,0,76,74,0]],
  [[41,48,57],[69,0,72,0,0,0,0,0]],
  [[40,47,55],[67,0,71,74,0,79,0,0]],
  [[45,52,60],[81,0,79,0,76,0,72,0]],
  [[38,45,53],[74,0,77,76,0,72,0,69]],
  [[43,50,59],[71,0,74,0,0,0,0,0]]
]
let ctx,timer,attempt=0
export async function music(on){
  const id=++attempt
  if(!on){
    clearInterval(timer)
    timer=null
    const old=ctx
    ctx=null
    try{await old?.close()}catch{}
    return false
  }
  if(timer!=null)return ctx.state==='running'
  let current
  try{
    const Audio=window.AudioContext||window.webkitAudioContext
    if(!Audio)return false
    current=ctx??=new Audio()
    await current.resume()
    if(id!==attempt||current!==ctx)return false
    if(current.state!=='running')throw new Error('Audio suspended')
    if(timer==null)startPiano(current)
    return true
  }catch{
    if(id===attempt&&current&&current===ctx&&timer==null)music(false)
    return false
  }
}
function startPiano(ctx){
  const out=ctx.createGain()
  out.connect(ctx.destination)
  out.gain.setValueAtTime(0,ctx.currentTime)
  out.gain.linearRampToValueAtTime(.085,ctx.currentTime+1.4)
  function note(key,time,volume){
    const hz=440*2**((key-69)/12)
    for(const [ratio,strength,tail] of [[1,1,2.9],[2.001,.32,1.4],[3.004,.13,.8],[4.01,.06,.36]]){
      const osc=ctx.createOscillator(),env=ctx.createGain()
      osc.frequency.value=hz*ratio
      env.gain.setValueAtTime(0,time)
      env.gain.linearRampToValueAtTime(volume*strength,time+.009)
      env.gain.exponentialRampToValueAtTime(.0001,time+tail)
      osc.connect(env).connect(out)
      osc.start(time)
      osc.stop(time+tail)
    }
  }
  let step=0,next=ctx.currentTime+.02
  function schedule(){
    next=Math.max(next,ctx.currentTime)
    while(next<ctx.currentTime+.35){
      const [chord,melody]=bars[Math.floor(step/8)],i=step%8
      if(i<3)note(chord[i],next,.32)
      if(melody[i])note(melody[i],next,.58)
      next+=60/144
      step=(step+1)%(bars.length*8)
    }
  }
  schedule()
  timer=setInterval(schedule,100)
}
