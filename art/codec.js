import { qrcode } from 'qrcode-generator'

const utf8 = new TextEncoder()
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

qrcode.stringToBytes = s => Array.from(utf8.encode(s))
export function matrix(content) {
  // Version 3–6 at Q for 1–72 bytes. Keep enough room for the finders.
  const qr = qrcode(utf8.encode(content).length<=20?3:0,'Q')
  qr.addData(content,'Byte')
  qr.make()
  const n=qr.getModuleCount()
  return {n, isDark:(x,y)=>qr.isDark(y,x)}
}

