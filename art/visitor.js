import {Mesh,V,TAU,sin,cos,rgb,tint,shade,Material as M,Kind as K} from './geometry.js'

// A tiny copper-throated sunbird. The two wings rotate about the shoulder
// independently of its short neck, flight feathers and forked tail.
export function visitor(){
  const m=new Mesh(512,4800)
  const body=m.part(K.base,V()),near=m.part(K.base,V()),far=m.part(K.base,V())
  const deep=rgb(0x083442),neck=rgb(0x037676),teal=rgb(0x16c0ac)
  const pale=rgb(0xfff3cf),gold=rgb(0xe6b04e),throat=rgb(0xe14b36),black=rgb(0x1d1313)
  const round=(p,w,color,ratio=1,dir=V(1,0,0),n=24)=>m.ball(body,M.ceramic,p,w,color,n,12,ratio,dir.normalize())
  round(V(-.029,-.058,0),.139,(u,t)=>tint(neck,deep,t),1.86,V(.78,.606,.0))
  round(V(.021,-.088,.002),.12,(u,t)=>tint(gold,pale,t),1.64,V(.77,.67,.0))
  round(V(.149,.009,.014),.108,throat,1.28,V(.78,.66,0))
  for(let i=0;i<35;i++){
    const a=i*2.4, s=(.1+.85*i/35),r=.105*s**.5
    round(V(.145+r*cos(a)*.91,.016+r*sin(a)*.74,.018+.093*(1-s)**.5),.014,
      tint(throat,gold,.17+.33*sin(i*1.41)),1.42,V(.42,.73,.25),7)
  }
  round(V(.153,.109,0),.127,(u,t)=>tint(neck,teal,t),1.1,V(.83,.51,0))
  for(const side of [-1,1]){
    round(V(.12,.092,.113*side),.024,pale,2.31,V(.92,.32,0),12)
    round(V(.183,.118,.113*side),.028,black,1,V(1,0,0),15)
    round(V(.175,.129,.136*side),.008,pale,1,V(1,0,0),8)
    const id=side===1?near:far
    for(let j=0;j<10;j++){
      const s=j/9,tip=V(-.73+s*.466,.39+.415*s,s*.132*side)
      const o=V(-.068,.042,.086*side)
      const end=tip.clone().sub(o).multiplyScalar(.76+.287*s)
      const across=V().crossVectors(end,V(0,0,1)).normalize()
      const tone=tint(deep,teal,s*.9)
      m.grid(id,M.ceramic,5,12,(u,t)=>{
        const k=u*2-1,w=( .005+.039*sin(Math.PI*(t*.93+.04))**.78)*(1-t**5)
        return o.clone().addScaledVector(end,t).addScaledVector(across,k*w)
          .add(V(.022*sin(Math.PI*t),0,side*(.04*sin(Math.PI*t)+.026*k*k+j*.0039)))
      },(u,t)=>shade(tint(tone,t>.958?gold:deep,.29+.33*t),.81+.39*u+.29*sin(t*2.3)))
    }
  }
  for(let i=-2;i<=2;i++){
    const to=V(-.38-.21*(1-Math.abs(i)*.5),-.386+i*.101,-.033*i)
    m.grid(body,M.ceramic,5,14,(u,t)=>{
      const k=u*2-1
      return V(-.113,-.125,.017).addScaledVector(to,t)
        .add(V(-.046*sin(Math.PI*t)+.051*k*(1-t*t),-.032*k*(1-t**3),.013*k*k+.04*t))
    },(u,t)=>tint(tint(deep,teal,u*.61),gold,.87*t**11))
  }
  m.tube(body,M.ceramic,t=>V(.23+.426*t,.1-.16*t-.045*t*t,.02-.034*t),t=>.022*(1.095-t),black,11,8)
  return m
}
