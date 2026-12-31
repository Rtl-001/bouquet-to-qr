import source from './piano-data.js'

let pianoAudio,attempt=0
export async function music(on){
  const id=++attempt
  if(!on){
    pianoAudio?.pause()
    return false
  }
  try{
    if(!pianoAudio){
      pianoAudio=new Audio(source)
      pianoAudio.loop=true
    }
    // A tap may retry play() on the same element while autoplay is pending.
    const playing=pianoAudio.play()
    if(!playing && pianoAudio.readyState<3)throw new Error("Playback unconfirmed")
    await playing
    if(id!==attempt)return false
    if(!pianoAudio.paused)return true
  }catch{}
  if(id===attempt)pianoAudio?.pause()
  return false
}
