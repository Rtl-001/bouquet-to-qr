// Small, non-fragmented ISO BMFF writer for this one fixed frame rate.
// WebCodecs supplies length-prefixed AVC samples and its own avcC record.
// Every 16 video frames and 25 AAC frames describe the same 8/15 seconds.
export const fps=30,frames=224
const rate=48000,ticks=rate/fps,duration=frames*ticks
const bytes=(...v)=>Uint8Array.of(...v)
const word=n=>bytes(n>>>8,n)
const wide=n=>bytes(n>>>24,n>>>16,n>>>8,n)
const blank=n=>new Uint8Array(n)
const type=name=>new TextEncoder().encode(name)
const join=(...parts)=>{
  const output=new Uint8Array(parts.reduce((n,p)=>n+p.byteLength,0))
  let at=0
  for(const p of parts){output.set(p,at);at+=p.byteLength}
  return output
}
const box=(name,...parts)=>{
  const size=8+parts.reduce((n,p)=>n+p.byteLength,0)
  return join(wide(size),type(name),...parts)
}
const full=(name,flags,...parts)=>box(name,wide(flags),...parts)
const list=(name,items)=>full(name,0,wide(items.length),...items.map(wide))
const identity=join(wide(65536),blank(12),wide(65536),blank(12),wide(0x40000000))
const clock=join(blank(8),wide(rate),wide(duration))

// esds lengths here fit in a single 7-bit descriptor byte.
const descriptor=(tag,...body)=>{
  const data=join(...body)
  return join(bytes(tag,data.length),data)
}
function audioDescription(){
  const config=descriptor(5,bytes(0x11,0x90)) // MPEG-4 AAC LC, 48 kHz, stereo
  const decoder=descriptor(4,bytes(0x40,0x15,0,0x18,0),wide(128000),wide(64000),config)
  const es=descriptor(3,word(2),bytes(0),decoder,descriptor(6,bytes(2)))
  return box('mp4a',blank(6),word(1),blank(8),word(2),word(16),blank(4),wide(rate*65536),full('esds',0,es))
}
function videoDescription(width,height,description){
  return box('avc1',blank(6),word(1),blank(16),word(width),word(height),
    wide(72*65536),wide(72*65536),blank(4),word(1),blank(32),word(24),word(65535),
    box('avcC',description))
}
function track({sound,samples,config,keyframes,width=0,height=0,perChunk,offsets}){
  const tkhd=full('tkhd',7,blank(8),wide(sound?2:1),blank(4),wide(duration),
    blank(12),word(sound?256:0),blank(2),identity,wide(width*65536),wide(height*65536))
  const mdhd=full('mdhd',0,clock,word(0x55c4),blank(2))
  const handler=full('hdlr',0,wide(0),type(sound?'soun':'vide'),blank(12),type(sound?'Sound\0':'Video\0'))
  const reference=box('dinf',full('dref',0,wide(1),full('url ',1)))
  const sizes=full('stsz',0,wide(0),wide(samples.length),...samples.map(s=>wide(s.byteLength)))
  const table=box('stbl',
    full('stsd',0,wide(1),config),
    full('stts',0,wide(1),wide(samples.length),wide(sound?1024:ticks)),
    sound?blank(0):list('stss',keyframes),
    full('stsc',0,wide(1),wide(1),wide(perChunk),wide(1)),
    sizes,list('stco',offsets))
  const header=sound?full('smhd',0,blank(4)):full('vmhd',1,blank(8))
  return box('trak',tkhd,box('mdia',mdhd,handler,box('minf',header,reference,table)))
}
function unpackAAC(data){
  const samples=[]
  for(let at=0;at<data.length;){
    const size=((data[at+3]&3)<<11)|(data[at+4]<<3)|(data[at+5]>>5)
    if(data[at]!==255||data[at+1]!==0xf1||data[at+2]!==0x4c||(data[at+3]>>6)!==2||
       size<=7||at+size>data.length||(data[at+6]&3)!==0)throw Error('音效文件不完整')
    samples.push(data.subarray(at+7,at+size))
    at+=size
  }
  if(samples.length*1024!==duration)throw Error('音效时长不符')
  return samples
}
export function movie({width,height,samples,keyframes,avc,foley}){
  if(samples.length!==frames||!samples.every(s=>s.length>4)||keyframes[0]!==1||avc?.[0]!==1)throw Error('画面没有全部写好')
  const ftyp=box('ftyp',type('isom'),wide(512),type('isomiso2avc1mp41'))
  const video={samples,keyframes,width,height,config:videoDescription(width,height,avc),perChunk:16,offsets:[]}
  const tracks=[video]
  if(foley)tracks.push({sound:true,samples:unpackAAC(foley),config:audioDescription(),perChunk:25,offsets:[]})
  const payload=[]
  let length=0
  for(let i=0;i<frames/16;i++)for(const tr of tracks){
    tr.offsets.push(length)
    for(let j=0;j<tr.perChunk;j++){
      const sample=tr.samples[i*tr.perChunk+j]
      payload.push(sample)
      length+=sample.byteLength
    }
  }
  const header=full('mvhd',0,clock,wide(65536),word(256),blank(10),identity,blank(24),wide(tracks.length+1))
  const index=()=>box('moov',header,...tracks.map(track))
  const start=ftyp.byteLength+index().byteLength+8
  for(const tr of tracks)tr.offsets=tr.offsets.map(offset=>offset+start)
  return new Blob([ftyp,index(),wide(length+8),type('mdat'),...payload],{type:'video/mp4'})
}
