function program(gl,vs,fs,varyings) {
  const pr=gl.createProgram()
  for(const [type,text] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(pr,s);gl.deleteShader(s)
  }
  if(varyings)gl.transformFeedbackVaryings(pr,varyings,gl.INTERLEAVED_ATTRIBS)
  gl.linkProgram(pr)
  if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr))
  const locations = new Map()
  return {use(){gl.useProgram(pr)},at(name){
    if(!locations.has(name))locations.set(name,gl.getUniformLocation(pr,name))
    return locations.get(name)
  }}
}
function basis([x,y,z]){
  const d=V(x,y,z).normalize()
  const X=V().crossVectors(d,V(0,1,0)).normalize(),Y=V().crossVectors(d,X)
  return [X.x,Y.x,-d.x,X.y,Y.y,-d.y,X.z,Y.z,-d.z]
}
const lightSet=[
  [-.65,.92,.61],[-.83,.81,.37],[-.57,1,.32],[-.42,.77,.77],[-.75,.64,.9],
  [.42,.92,.31],[.74,.2,.94],[-.14,.32,1],[-.78,.17,-.23],[.15,.96,-.92]
].map(basis)

import {petals} from './texture.js'
import {V,PI,TAU,clamp,mix,sin,cos} from './geometry.js'
import {Garden,palettes,smooth,floor,span,racemes} from './arrange.js'
import {visitor} from './visitor.js'
import {vessel} from './vessel.js'
import {head,stalk} from './botany.js'
import {depthVS,bakeVS,nullFS,vertex,fragment,birdVS,vesselVS,stalkVS,floorVS,floorFS} from './shaders.js'

const maxCount=41*41-3*49+3, stride=40, widths=[9,47,136,maxCount]
const map=(g,id,width,offset,length,step=0)=>{
  g.enableVertexAttribArray(id)
  g.vertexAttribPointer(id,width,g.FLOAT,false,length*4,offset*4)
  if(step)g.vertexAttribDivisor(id,step)
}

export class Florist {
  constructor(canvas,state) {
    this.canvas=canvas
    const g=this.g=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,depth:true,powerPreference:'high-performance'})
    if(!g)throw Error('这台设备暂时无法显示立体花朵。')
    this.draw=program(g,vertex,fragment)
    this.eye=program(g,vesselVS,fragment)
    this.wings=program(g,birdVS,fragment)
    this.stems=program(g,stalkVS,fragment)
    this.shadows=program(g,floorVS,floorFS)
    this.depth=program(g,depthVS,nullFS)
    this.bake=program(g,bakeVS,nullFS,['baked'])
    petals(g)
    this.garden=new Garden(state.text)
    this.tints=palettes[state.tone].colors.slice()
    const shadowShader=source=>program(g,source.replace('#version 300 es','#version 300 es\n#define DEPTH_ONLY'),nullFS)
    this.cast=[vertex,vesselVS,stalkVS,birdVS].map(shadowShader)
    this.shadowSize=1536
    this.shadowMap=g.createTexture()
    this.shadowTarget=g.createFramebuffer()
    g.activeTexture(g.TEXTURE0)
    g.bindTexture(g.TEXTURE_2D,this.shadowMap)
    g.texStorage2D(g.TEXTURE_2D,1,g.DEPTH_COMPONENT24,this.shadowSize,this.shadowSize)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_COMPARE_FUNC,g.LEQUAL)
    g.bindFramebuffer(g.FRAMEBUFFER,this.shadowTarget)
    g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,this.shadowMap,0)
    g.drawBuffers([g.NONE]);g.readBuffer(g.NONE)
    if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('无法为花朵绘制投影。')
    g.bindFramebuffer(g.FRAMEBUFFER,null)
    this.shadowData=new Float32Array((maxCount+8)*8)
    this.instances=new Float32Array(maxCount*stride)
    this.instanceBuffer=this.upload(g.ARRAY_BUFFER,this.instances.byteLength,g.DYNAMIC_DRAW)
    this.shadowArray=g.createVertexArray()
    g.bindVertexArray(this.shadowArray)
    this.upload(g.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]))
    map(g,0,2,0,2)
    this.shadowBuffer=this.upload(g.ARRAY_BUFFER,this.shadowData.byteLength,g.DYNAMIC_DRAW)
    map(g,1,4,0,8,1);map(g,2,4,4,8,1)
    this.stalk=this.install(stalk(),0,false)
    this.hummingbird=this.install(visitor(),0,false)
    this.arcs=this.install(stalk(true),0,false)
    this.lilies=racemes()
    this.vessels=[false,true].map(x=>{const {body,bed}=vessel(x);return this.install(body,0,false,bed)})
    this.flowers=[];this.closeups=[]
    this.prepare(state.flower)
    this.rings=new Float32Array(12)
    this.view=new Float32Array(9)
  }
  upload(target,data,kind){
    const g=this.g,b=g.createBuffer()
    g.bindBuffer(target,b)
    g.bufferData(target,data,kind||g.STATIC_DRAW)
    return b
  }
  prepare(type){
    if(this.flowers[type])return
    this.closeups[type]=this.install(head(type,3,true),widths[2],true)
    this.flowers[type]=widths.map((_,i)=>this.install(head(type,i),i?widths[i-1]:0,true))
  }
  install(mesh,start,bake,bed){
    const g=this.g,vao=g.createVertexArray()
    g.bindVertexArray(vao)
    this.upload(g.ARRAY_BUFFER,mesh.v.subarray(0,mesh.count*13))
    for(let i=0;i<5;i++)map(g,i,i===4?1:3,i*3,13)
    this.upload(g.ELEMENT_ARRAY_BUFFER,mesh.i.subarray(0,mesh.tri))
    if(bake)this.illuminate(mesh.count,mesh.tri)
    if(bed){
      this.upload(g.ARRAY_BUFFER,bed.v.subarray(0,bed.count*13))
      map(g,6,3,0,13);map(g,7,3,3,13)
    }else{
      g.bindBuffer(g.ARRAY_BUFFER,this.instanceBuffer)
      for(let i=0;i<10;i++)map(g,6+i,4,start*stride+i*4,stride,1)
    }
    g.bindVertexArray(null)
    return {vao,size:mesh.tri,start}
  }
  illuminate(count,total){
    const g=this.g, dims=384
    const fbo=g.createFramebuffer(),d=g.createTexture()
    g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D_ARRAY,d)
    g.texStorage3D(g.TEXTURE_2D_ARRAY,1,g.DEPTH_COMPONENT16,dims,dims,lightSet.length)
    const params=[[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE],[g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE],[g.TEXTURE_COMPARE_FUNC,g.LEQUAL]]
    for(const [p,v]of params)g.texParameteri(g.TEXTURE_2D_ARRAY,p,v)
    g.bindFramebuffer(g.FRAMEBUFFER,fbo);g.drawBuffers([g.NONE]);g.readBuffer(g.NONE)
    g.viewport(0,0,dims,dims);g.enable(g.DEPTH_TEST)
    this.depth.use()
    lightSet.forEach((b,i)=>{
      g.framebufferTextureLayer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,d,0,i)
      if(!i && g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('花瓣光影绘制失败。')
      g.clear(g.DEPTH_BUFFER_BIT);g.uniformMatrix3fv(this.depth.at('basis'),false,b)
      g.drawElements(g.TRIANGLES,total,g.UNSIGNED_INT,0)
    })
    g.bindFramebuffer(g.FRAMEBUFFER,null)
    this.bake.use();g.uniform1i(this.bake.at('depth'),2)
    g.uniformMatrix3fv(this.bake.at('lights[0]'),false,lightSet.flat())
    const dst=this.upload(g.TRANSFORM_FEEDBACK_BUFFER,count*8)
    g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER,0,dst)
    g.enable(g.RASTERIZER_DISCARD);g.beginTransformFeedback(g.POINTS)
    g.drawArrays(g.POINTS,0,count)
    g.endTransformFeedback();g.disable(g.RASTERIZER_DISCARD)
    g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER,0,null);g.bindBuffer(g.TRANSFORM_FEEDBACK_BUFFER,null)
    g.bindBuffer(g.ARRAY_BUFFER,dst)
    g.enableVertexAttribArray(5);g.vertexAttribPointer(5,2,g.FLOAT,false,0,0)
    g.deleteFramebuffer(fbo);g.deleteTexture(d)
    const error=g.getError()
    if(error!==g.NO_ERROR)throw Error('花束光影计算失败（'+error+'）。')
  }
  // Every row is shared by one flower head and its stem. Neither is ever
  // replaced by a sprite, even after they have reached their address.
  place(seconds,p,type,wrap,sprout){
    const {cells,pitch}=this.garden,points=this.instances,sh=this.shadowData,pal=this.tints
    let len=0
    const shadow=(x,z,w,h,strength)=>{
      sh[len++]=x;sh[len++]=z;sh[len++]=w;sh[len++]=h;sh[len++]=strength;len+=3
    }
    const still=1-smooth(.021,.313,p)
    const sway=1-smooth(.04,.52,p)
    const pottery=wrap?.66:1
    shadow(.31,.21,4.66,2.7,.115*still)
    shadow(.41,.08,2.84,2.59,.19*still)
    shadow(.07,.05,1.67*pottery,1.57*pottery,.48*still)
    const end=(span-7*pitch)/2
    for(let i=0;i<3;i++){
      const path=this.rings,j=wrap?i:2-i
      // Let the glaze flatten before the three bands pull away. The
      // centre of each band follows a slower, independent arc to the floor.
      const t=wrap?smooth(.051+.015*j,.508+.042*j,p):smooth(.018,.276,p)
      const fly=wrap?smooth(.024+.014*j,.436+.043*j,p):smooth(.111+.009*j,.493+.039*j,p)
      const x=(j===1?1:-1)*end,z=(j===2?1:-1)*end
      const rise=sin(PI*fly)
      path[i*4]=x*fly+(j===1?1.16:j===2?.24:-1.06)*rise
      const y0=wrap?-2.31:-3.487+1.21*smooth(.068,.254,p)
      path[i*4+1]=y0*(t-fly)+floor*fly+rise*(j===2?.46:.307)
      path[i*4+2]=z*smooth((wrap?.083:.135)+.012*j,.548+.041*j,p)+(j===2?.13:-.19)*rise
      path[i*4+3]=t
      const r=mix(1.47,pitch*6.2,t)
      shadow(path[i*4]+.045,path[i*4+2]+.036,r,r,.124*t)
    }
    const unfold=smooth(0,.2,p)
    const inhale=1-.046*sin(PI*unfold)
    const change=smooth(.23,.91,p)
    const winter=type===3?smooth(.78,.91,pal[1]):0
    const qPulse=sin(seconds*1.42)
    let offset=0
    for(let i=0;i<cells.length;i++){
      const b=cells[i],s=b.site
      const tulip=type===2,lily=type===3,site=lily?this.lilies[i]:tulip?s.tulip:s
      const {phi,seed,level}=s,hero=i<9,middle=i<47,early=i>=136
      const reach=Math.min(1,Math.hypot(b.x,b.z)/5.7)
      const delay=.105*level+.11*(1-reach)+(hero?.076:early?-.085:0)
      const travel=smooth(.087+delay,.705+delay,p)
      const down=smooth(.085+delay,.733+delay,p)
      const ground=smooth(.096+.16*delay,.422+.416*delay,p)
      const arc=sin(PI*travel)
      const flutter=sin(seconds*1.83+(lily?site.sid:phi)*1.8)
      const swing=(1-change)*(.047*flutter+.031*qPulse)
      // Keep the largest sites, restoring every module during expansion.
      const visibility=i<320?1:smooth(.12,.8,travel)
      const size=site.size
      const extent=pitch*(b.eye?3:1)*b.k
      const toward=winter*Math.min(1,Math.abs(b.dx)+Math.abs(b.dz))
      const lean=toward*smooth(.34,.79,travel)
      const ready=extent*(tulip?.372:lily?.418-(b.eye?0:.047*winter)-.113*toward:.407)*(.92+.147*seed)
      const shrink=smooth(.054+delay*.61,.624+delay*.92,p)
      const settle=sin(PI*smooth(.625+delay,.817+delay,p))
      const unfurl=sprout===1?1:1-.15*sin(PI*smooth(.07*level,.81+.19*level,sprout))
      const flowerSize=mix(size*b.k,ready,shrink)*(1+.067*settle)*unfurl*visibility
      const height=extent*(b.eye?.11:.167+.064*seed)
      const tipY=floor+height+b.lift
      const delta=toward?Math.atan2(b.dx,b.dz)-site.angle:0
      const angle=site.angle+.069*flutter*sway+lean*Math.atan2(sin(delta),cos(delta))
      const sx=sin(angle),cz=cos(angle)
      const axis=site.tilt
      const initialY=site.py*inhale+swing*.47
      const initialX=site.px*inhale+swing
      const initialZ=site.pz*inhale+.63*swing
      const slide=.086+.161*seed
      const x=mix(initialX,b.x,travel)-arc*(.105*b.z+slide*cos(phi))+lean*.461*pitch*b.dx
      const y=mix(initialY,tipY,down)+arc*(.22+.82*seed)+.043*settle
      const z=mix(initialZ,b.z,travel)+arc*(.101*b.x+slide*sin(phi))+lean*.461*pitch*b.dz
      const tilt=mix(axis+.041*flutter,.05+.143*level+(tulip?.15:0)+lean*.908,travel)+(.35-seed)*arc
      const spin=phi+(1.29+1.17*seed)*travel
      const a=sin(spin),c=cos(spin),h=sin(tilt),l=cos(tilt)
      const xy=flowerSize,ys=flowerSize*mix(1,tulip?.595:lily?.67:.877,shrink)
      points[offset++]=(cz*c+sx*l*a)*xy
      points[offset++]=-h*a*xy
      points[offset++]=(-sx*c+cz*l*a)*xy
      const tile=smooth(.086+.65*delay,.603+.67*delay,p)
      points[offset++]=tile
      points[offset++]=sx*h*ys;points[offset++]=l*ys;points[offset++]=cz*h*ys
      points[offset++]=mix(hero?1:middle?.93:early?.78:.88,1,travel)
      points[offset++]=(sx*l*c-cz*a)*xy
      points[offset++]=-h*c*xy
      points[offset++]=(cz*l*c+sx*a)*xy
      points[offset++]=seed
      points[offset++]=x;points[offset++]=y;points[offset++]=z;points[offset++]=mix(change,smooth(.49,.875,p),winter)
      const neck=wrap?.224+.335*seed:.24+.166*seed
      const bottom=wrap?-4.41+.46*level:(lily?-2.079:-1.81-.18*seed)-1.207*this.rings[3]
      const stalkX=lily?site.rx:cos(phi)*neck,stalkZ=lily?site.rz:sin(phi)*neck
      const join=wrap?smooth(.029+.087*delay,.141+.116*delay,p):smooth(.066+.009*delay,.115+.006*delay,p)
      let foot=mix(bottom,floor+b.lift,ground)
      let footX=mix(stalkX,b.x,ground),footZ=mix(stalkZ,b.z,ground)
      if(b.eye){
        // Thread the three large stalks through the centres of their hoops.
        const ring=wrap?i:2-i,j=ring*4
        const y0=wrap?-2.31:-4.13+1.086*ring
        footX=mix(stalkX,this.rings[j],join)
        footZ=mix(stalkZ,this.rings[j+2],join)
        foot=mix(bottom,this.rings[j+1]+(1-this.rings[j+3])*y0+b.lift,join)
      }
      points[offset++]=footX
      points[offset++]=foot
      points[offset++]=footZ
      points[offset++]=mix((lily?.043:middle?.088:early?.024:.052)*b.k,extent*.981,tile)*visibility
      points[offset++]=mix(x,footX,join)
      points[offset++]=mix(y,foot+height,join)
      points[offset++]=mix(z,footZ,join)
      points[offset++]=wrap*(1-join)
      const secondary=level>(lily?.972:.757)&&!hero
      const blush=clamp((hero?.15:0)+.61*seed+.31*sin(phi)*.8)
      for(let k=0;k<3;k++){
        const base=secondary?pal[12+k]:mix(pal[k],pal[6+k],blush)
        const shade=lily?mix(pal[3+k],pal[6+k],.59):pal[3+k],ink=pal[24+k]
        points[offset+k]=mix(base,mix(ink,mix(pal[k],base,.42),.52+.458*seed),change)
        points[offset+k+4]=mix(shade,mix(ink,shade,.32),change)
      }
      points[offset+3]=mix(hero?1:middle?.98:.85,1,travel)
      points[offset+7]=lily?0:2*seed-1
      offset+=8
      if(lily){
        points[offset++]=site.cx*inhale;points[offset++]=site.cy*inhale;points[offset++]=site.cz*inhale
        points[offset++]=1-join-lean
        points[offset++]=site.nx*inhale+swing;points[offset++]=site.ny*inhale+swing*.47;points[offset++]=site.nz*inhale+.63*swing
        points[offset++]=site.j
      }else{
        points[offset+3]=0
        points[offset+7]=tulip?-2:-1
        offset+=8
      }
      const width=mix(.72*size+1.36,extent*1.08,smooth(.06,.95,ground))
      const dark=mix(.00026, .222,ground**8)*b.k*visibility
      shadow(footX+.147*extent,footZ+.13*extent,width,width,dark)
    }
    this.shadowCount=len/8
  }
  render({time=0,progress:p=0,flower=0,wrap=0,spin=0,zoom=1,tilt=0,panX=0,panY=0,scale=1,sprout=1}={}){
    const g=this.g,w=this.canvas.width,h=this.canvas.height
    this.place(time,p,flower,wrap,sprout)
    const rise=smooth(.045,.824,p)
    const flight=sin(PI*rise)
    const orbit=PI*.035+(PI*.465)*rise-tilt*rise
    const az=spin-.222*flight+.063*sin(time*.62)*(1-rise)
    const s=sin(az),c=cos(az),a=sin(orbit),b=cos(orbit)
    this.view.set([c,s*a,-s*b,0,b,a,s,-a*c,b*c])
    const height=mix(.002,floor+.05,smooth(.144,.827,p))
    const size=mix(10.74,10.72,rise)+1.39*flight+.39*sin(PI*smooth(.049,.542,p))
    const sc=2*Math.min(w,h)*scale*zoom/size
    const bind=q=>{
      q.use()
      g.uniformMatrix3fv(q.at('sunBasis'),false,lightSet[0])
      g.uniformMatrix3fv(q.at('view'),false,this.view)
      g.uniform4f(q.at('lens'),sc/w,sc/h,height,.032*(1-rise)+.019*flight+.056*tilt*rise)
      g.uniform2f(q.at('pan'),panX,panY)
      if(q!==this.shadows){
        g.uniform3fv(q.at('palette[0]'),this.tints)
        g.uniform1i(q.at('veins'),3)
        g.uniform1i(q.at('projected'),0)
        g.uniform1f(q.at('inspect'),smooth(1.015,2.22,zoom)+smooth(.24,1.08,tilt)*.205*(1-smooth(1.015,2.22,zoom)))
      }
    }
    const n=this.garden.cells.length
    g.bindBuffer(g.ARRAY_BUFFER,this.instanceBuffer)
    g.bufferSubData(g.ARRAY_BUFFER,0,this.instances,0,stride*n)
    g.bindBuffer(g.ARRAY_BUFFER,this.shadowBuffer)
    g.bufferSubData(g.ARRAY_BUFFER,0,this.shadowData,0,this.shadowCount*8)
    const vessel=this.vessels[wrap]
    const drawAll=([heads,rim,stems,bird])=>{
      bind(bird)
      const {x,z}=this.garden.cells[0],d=this.garden.pitch
      const phase=smooth(.034,.864,p),flit=sin(phase*PI)
      const bx=mix(-3.558+.373*sin(1.49*time)+.106*sin(3.84*time),x-.37*d,phase)-.401*flit
      const by=mix(2.573+.34*sin(time*3.23)+.548*cos(time*.737),floor+1.51*d,phase)+.242*flit
      const bz=mix(.97+.526*sin(time*.93),z-.17*d,phase)
      g.uniform4f(bird.at('bird'),bx,by,bz,mix(.956,d*1.05,phase))
      const wing=sin(time*61.23)*1.238+.281
      g.uniform4f(bird.at('wings'),mix(wing,.54+.083*sin(time*3.),phase),.137*sin(time*3.3)-.143,phase*1.571,phase)
      g.bindVertexArray(this.hummingbird.vao)
      g.drawElements(g.TRIANGLES,this.hummingbird.size,g.UNSIGNED_INT,0)
      bind(rim)
      g.uniform1f(rim.at('cell'),this.garden.pitch)
      g.uniform4fv(rim.at('rings[0]'),this.rings)
      g.bindVertexArray(vessel.vao)
      g.drawElements(g.TRIANGLES,vessel.size,g.UNSIGNED_INT,0)
      bind(stems)
      const stemsMesh=flower===3?this.arcs:this.stalk
      g.bindVertexArray(stemsMesh.vao)
      g.drawElementsInstanced(g.TRIANGLES,stemsMesh.size,g.UNSIGNED_INT,0,n)
      bind(heads)
      this.flowers[flower].forEach((set,i)=>{
        const {vao,size,start}=i===3&&zoom>1.79?this.closeups[flower]:set
        if(start>=n)return
        g.bindVertexArray(vao)
        g.drawElementsInstanced(g.TRIANGLES,size,g.UNSIGNED_INT,0,Math.min(n,widths[i])-start)
      })
    }
    g.bindFramebuffer(g.FRAMEBUFFER,this.shadowTarget)
    g.viewport(0,0,this.shadowSize,this.shadowSize)
    g.enable(g.DEPTH_TEST)
    g.clear(g.DEPTH_BUFFER_BIT)
    drawAll(this.cast)
    g.bindFramebuffer(g.FRAMEBUFFER,null)
    g.viewport(0,0,w,h);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
    bind(this.shadows)
    g.disable(g.DEPTH_TEST);g.enable(g.BLEND)
    g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA)
    g.bindVertexArray(this.shadowArray)
    g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,this.shadowCount)
    g.enable(g.DEPTH_TEST);g.disable(g.BLEND)
    drawAll([this.draw,this.eye,this.stems,this.wings])
    g.bindVertexArray(null)
  }
}
