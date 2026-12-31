import { qrcode } from 'qrcode-generator'

const utf8 = new TextEncoder()
const utf8Decode = new TextDecoder()
const chars = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh', { granularity:'grapheme' }) : null
const clean = s => s.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/gu,'')
export const wishes = ['新的一年，还想和你看海。', '愿你生日这天，连风都是甜的。','有你的每一年，都值得干杯。','见不到你的日子，让花替我抱抱你。','下次见面，花和我都会到。']
export const defaults = {flower:0, tone:0, wrap:0, text:wishes[0]}
export function fitMessage(input) {
  const original = clean(input)
  const parts = chars ? chars.segment(original) : Array.from(original)
  let used=0, count=0, text=''
  for(const word of parts) {
    const c = word.segment ?? word, bytes = utf8.encode(c).length
    if (count === 24 || used + bytes > 72) break
    text += c
    count++
    used += bytes
  }
  return {text, count, used, cut:text !== original}
}

const alph='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'
function toB64(bytes){
  let out=''
  for(let i=0;i<bytes.length;i+=3){
    const n=(bytes[i]<<16)|((bytes[i+1]||0)<<8)|(bytes[i+2]||0)
    out+=alph[n>>18]+alph[(n>>12)&63]
    if(i+1<bytes.length)out+=alph[(n>>6)&63]
    if(i+2<bytes.length)out+=alph[n&63]
  }
  return out
}
function fromB64(str){
  const out=[]
  let buf=0,bits=0
  for(const ch of str){
    const v=alph.indexOf(ch)
    if(v<0)return null
    buf=(buf<<6)|v;bits+=6
    if(bits>=8){bits-=8;out.push((buf>>bits)&255)}
  }
  return new Uint8Array(out)
}
export function payload(state){
  const text=state.text.trim(),cfg=(state.flower*7+state.tone)*2+state.wrap
  const narrow=utf8.encode(text),wide=new Uint8Array(text.length*2)
  for(let i=0;i<text.length;i++){
    wide[i*2]=text.charCodeAt(i)&255
    wide[i*2+1]=text.charCodeAt(i)>>8
  }
  const useWide=wide.length<=narrow.length
  return '#'+(useWide?'6':'8')+alph[cfg]+toB64(useWide?wide:narrow)
}
export function parsePayload(hash){
  const m=/^#([68])([0-9A-Za-z_-])([0-9A-Za-z_-]*)$/.exec(hash||'')
  if(!m)return null
  const cfg=alph.indexOf(m[2]),bytes=fromB64(m[3])
  if(cfg>55||!bytes||bytes.length>160)return null
  let text
  if(m[1]==='6'){
    if(bytes.length%2)return null
    text=String.fromCharCode(...new Uint16Array(bytes.buffer,bytes.byteOffset,bytes.length/2))
  }else text=utf8Decode.decode(bytes)
  return {wrap:cfg%2,tone:Math.floor(cfg/2)%7,flower:Math.floor(cfg/14),text:fitMessage(text).text}
}
export const baseHref=()=>location.href.split('#')[0]
export const linkFor=state=>baseHref()+payload(state)

qrcode.stringToBytes = s => Array.from(utf8.encode(s))
export function matrix(content) {
  // Version 3–6 at Q for 1–72 bytes. Keep enough room for the finders.
  const qr = qrcode(utf8.encode(content).length<=20?3:0,'Q')
  qr.addData(content,'Byte')
  qr.make()
  const n=qr.getModuleCount()
  return {n, isDark:(x,y)=>qr.isDark(y,x)}
}

