import {Mesh,V,PI,TAU,sin,cos,mix,tint,rgb,path,Material as M,Kind as K} from './geometry.js'

const sections=[
  // The gilded foot, belly and lip each have two edges. The inner edge of
  // each ring is already part of the model, even when the vase is closed.
  [[-4.455,.49,0],[-4.46,.795,.002],[-4.436,.852,.002],[-4.385,.863,.002],
   [-4.335,.815,0],[-4.27,.749,.004],[-4.19,.764,.010],[-4.115,.813,.017],
   [-4.01,.915,.032],[-3.91,1.02,.044],[-3.8,1.122,.052],[-3.72,1.18,.056],[-3.68,1.196,.057]],
  [[-3.68,1.196,.057],[-3.60,1.239,.057],[-3.46,1.283,.059],[-3.32,1.305,.062],
   [-3.18,1.31,.064],[-3.045,1.301,.06],[-2.919,1.276,.056],[-2.77,1.228,.051],
   [-2.63,1.15,.044],[-2.51,1.047,.036],[-2.445,.979,.031],[-2.415,.946,.029],[-2.38,.903,.026]],
  [[-2.38,.903,.026],[-2.31,.844,.024],[-2.21,.79,.021],[-2.09,.746,.015],
   [-1.98,.737,.01],[-1.873,.741,.006],[-1.815,.758,.005],[-1.765,.81,.005],
   [-1.725,.86,.009],[-1.67,.866,.01],[-1.63,.837,.007],[-1.62,.781,.005],[-1.675,.742,.004]]
]
const crossSection=[[2.51,.024],[2.493,.21],[2.507,.31],[2.575,.385],[2.64,.403],[2.72,.424],[3,.443],[3.27,.424],[3.34,.401],[3.427,.385],[3.495,.31],[3.502,.21],[3.487,.024]]
function square(a,r,y){
  const s=sin(a),c=cos(a)
  const k=r/(s**24+c**24)**(1/24)
  return V(k*c,y,k*s)
}

const ivory=rgb(0xfff2c2)
function enamel(m,bed,i){
  const id=m.part(K.base,V()),lid=bed.part(K.base,V())
  m.grid(id,M.ceramic,192,12,(u,v)=>{
    const [y,r,wrinkle]=sections[i][Math.round(v*12)],a=TAU*u
    const d=r+wrinkle*(cos(22*a)-.18*cos(44*a))
    return V(d*cos(a),y,d*sin(a))
  },ivory,true)
  bed.grid(lid,M.ceramic,192,12,(u,v)=>{
    const [r,y]=crossSection[Math.round(v*12)]
    return square(u*TAU,r,y+.017*cos(u*TAU*44)*sin(PI*v))
  },ivory,true)
}
function ribbon(m,bed,i){
  const id=m.part(K.base,V()),lid=bed.part(K.base,V())
  const loopL=[
    [[-.05,.05,.03],[-.79,.69,.22],[-1.863,1.07,-.12],[-1.682,.34,-.42]],
    [[-1.682,.34,-.42],[-1.542,-.33,-.712],[-.63,.025,-.16],[.03,-.04,-.1]]]
  const loopR=[
    [[.04,.014,-.11],[.928,.37,.27],[1.707,1.01,-.18],[1.745,.29,-.36]],
    [[1.745,.29,-.36],[1.77,-.29,-.51],[.675,-.114,-.27],[-.04,-.05,-.01]]]
  const tails=[
    [[-.026,-.048,.079],[-.87,-.527,1.09],[-1.268,-1.45,.358],[-1.79,-2.126,.371]],
    [[.01,-.048,.082],[.57,-1.312,1.09],[1.94,-.827,.574],[1.138,-2.384,.131]]]
  const warp=i===0?[[.32,-.17,.42,.71],[.71,.8,.1,.43]]:i===1?[[.11,-.27,.1,-.83],[-.83,-1.38,-.32,-.05]]:[[.24,-1.91,3.42,-.48],[-.64,.48,-2.75,.348]]
  const curves=[loopL,loopR,tails][i]
  for(const [j,points] of curves.entries()){
    const curve=points.map(([x,y,z])=>V(x,y-2.069,z+.685))
    const [a,b,c,d]=warp[j]
    const tail=i===2
    m.grid(id,M.silk,96,12,(u,v)=>{
      const k=2*v-1,q=1-u,theta=q**3*a+3*q*q*u*b+3*q*u*u*c+u**3*d
      const tc=u-(tail?.068*(1-Math.abs(k))*u**14:0)
      const p=path(curve,tc)
      if(tail)p.z+=.086*sin(tc*9.3)*sin(PI*tc)
      const tangent=path(curve,tc+.001).sub(path(curve,tc-.001)).normalize()
      const across=V().crossVectors(tangent,V(0,0,-1)).normalize().applyAxisAngle(tangent,theta)
      const norm=V().crossVectors(across,tangent)
      const w=(tail?.287:.25)*(.81+.32*sin(u*PI)+(tail?.17*u:0))
      return p.addScaledVector(across,k*w).addScaledVector(norm,w*(.213*k*k+.089*sin(v*11+u*TAU)))
    },ivory)
    bed.grid(lid,M.silk,96,12,(u,v)=>{
      const [r,y]=crossSection[Math.round(12*v)]
      const a=PI*(j+(tail&&j?1-u:u))+(i===1?PI:0)+PI*.25
      return square(a,r,y+.045*sin(a*4))
    },ivory)
  }
  if(i!==2)return
  // The waist and knot slide onto the near ring as a folded hem.
  m.grid(id,M.silk,192,12,(u,v)=>{
    const a=TAU*u,r=.523+.031*cos(v*TAU)
    return V(cos(a)*r,-2.329+.51*v+.048*cos(a),sin(a)*r)
  },ivory,true)
  bed.grid(lid,M.silk,192,12,(u,v)=>square(u*TAU,2.5+v,.17+.14*sin(PI*v)),ivory,true)
  m.grid(id,M.silk,40,12,(u,v)=>{
    const a=TAU*u,r=.229+.094*sin(v*PI)
    return V((v-.5)*.471+.039*sin(a),-2.056+cos(a)*r+.1*(v-.5),.812+sin(a)*r*.754)
  },ivory,true)
  bed.grid(lid,M.silk,40,12,(u,v)=>square((u-.5)*.26+PI*.26,2.57+.84*v,.419+.045*sin(v*PI)),ivory)
}

export function vessel(wrapped){
  const m=new Mesh(1807,11000),bed=new Mesh(8,11000)
  for(let i=0;i<3;i++)(wrapped?ribbon:enamel)(m,bed,i)
  return {body:m,bed}
}
