import {random} from './geometry.js'

// A small hand-drawn-in-code capillary map. Red stores the branching ribs,
// green the finer threads between them. Mip levels keep thin lines stable.
export function petals(gl) {
  const n=512,canvas=document.createElement('canvas')
  canvas.width=canvas.height=n
  const g=canvas.getContext('2d'),R=random(1846)
  g.fillStyle='black';g.fillRect(0,0,n,n)
  g.lineCap='round'
  for(let i=0;i<94;i++){
    const u=(i+.5+R()*.73)/95,x=(u-.5)*n
    const root=.5*n+x*.73,tip=.5*n+x,offset=(R()-.5)*12
    const bend=(R()-.5)*.16*n
    g.beginPath();g.moveTo(root,0)
    g.bezierCurveTo(root+offset,170,tip+bend*.48,350,tip,534)
    const large=i%5===0
    g.strokeStyle=large?'rgba(255,155,0,.55)':'rgba(0,235,0,.42)'
    g.lineWidth=large?2.8:1.2;g.stroke()
    if(large){
      for(let j=0;j<8;j++){
        const t=.19+j*.095+(R()-.5)*.08,v=1-t
        const px=v*v*v*root+3*v*v*t*(root+offset)+3*v*t*t*(tip+bend*.48)+t*t*t*tip
        const y=3*v*v*t*170+3*v*t*t*350+t*t*t*534,sign=j%2?1:-1
        g.beginPath();g.moveTo(px,y)
        g.quadraticCurveTo(px+sign*(7+R()*7),y+25,px+sign*(8+R()*9),y+67+R()*54)
        g.lineWidth=.7+R()*1.1;g.strokeStyle='rgba(184,120,0,.47)';g.stroke()
      }
    }
  }
  gl.activeTexture(gl.TEXTURE3)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas)
  gl.generateMipmap(gl.TEXTURE_2D)
}
