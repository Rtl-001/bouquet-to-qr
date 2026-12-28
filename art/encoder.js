// Each frame changes owners once. The encoder replies when there is room
// for another one, so the UI never builds a queue of uncompressed frames.
// This function is self-contained so the same code works offline in a blob
// worker, or via a local MessageChannel if workers are not available.
function serve(port){
  let codec,avc,fps,waiting=false,failed=false
  const samples=[],keyframes=[]
  const error=e=>{
    if(failed)return
    failed=true
    port.postMessage({error:e.message||String(e),name:e.name})
  }
  function output(chunk,meta){
    if(failed)return
    try{
      const description=meta?.decoderConfig?.description
      if(description){
        const next=new Uint8Array(description).slice()
        if(avc&&(avc.length!==next.length||avc.some((v,i)=>v!==next[i])))throw Error('视频格式发生变化')
        avc=next
      }
      if(Math.abs(chunk.timestamp-Math.round(samples.length*1e6/fps))>1)throw Error('画面顺序异常')
      const data=new Uint8Array(chunk.byteLength)
      chunk.copyTo(data);samples.push(data)
      if(chunk.type==='key')keyframes.push(samples.length)
    }catch(e){error(e)}
  }
  function ready(){
    if(waiting&&!failed&&codec.encodeQueueSize<3){
      waiting=false;port.postMessage({ready:true})
    }
  }
  port.onmessage=async({data})=>{
    try{
      if(data.config){
        fps=data.config.framerate
        codec=new VideoEncoder({output,error})
        codec.configure(data.config)
        codec.ondequeue=ready
        port.postMessage({ready:true})
      }else if(data.frame){
        try{codec.encode(data.frame,{keyFrame:data.key})}finally{data.frame.close()}
        waiting=true;ready()
      }else{
        await codec.flush()
        if(!failed)port.postMessage({samples,keyframes,avc},samples.map(s=>s.buffer))
      }
    }catch(e){error(e)}
  }
  return ()=>{if(codec&&codec.state!=='closed')codec.close()}
}

function connect(background,wait){
  let link,stop
  if(background){
    const source='('+serve.toString()+')(self)'
    const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
    try{link=new Worker(url)}finally{URL.revokeObjectURL(url)}
    stop=()=>link.terminate()
  }else{
    const {port1,port2}=new MessageChannel(),close=serve(port2)
    link=port1;stop=()=>{port1.close();port2.close();close()}
  }
  let pending,broken
  const error=e=>{broken=e;pending?.reject(e)}
  link.onerror=e=>{e.preventDefault();error(Error('无法启动视频制作'))}
  link.onmessageerror=()=>error(Error('画面传递失败'))
  link.onmessage=({data})=>{
    if(data.error)error(new DOMException(data.error,data.name||'EncodingError'))
    else pending?.resolve(data)
    pending=null
  }
  function request(data,transfer=[]){
    if(broken)throw broken
    return wait(new Promise((resolve,reject)=>{
      pending={resolve,reject}
      link.postMessage(data,transfer)
    }))
  }
  return {stop,request}
}
export async function openEncoder(config,wait,signal){
  let codec
  if(globalThis.Worker){
    try{
      codec=connect(true,wait)
      await codec.request({config})
      return codec
    }catch(e){
      codec?.stop()
      if(signal.aborted)throw e
    }
  }
  codec=connect(false,wait)
  try{await codec.request({config});return codec}
  catch(e){codec.stop();throw e}
}
