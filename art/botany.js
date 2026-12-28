import {Mesh,V,PI,TAU,sin,cos,abs,pow,mix,clamp,shade,tint,rgb,frame,path,Material as M,Kind as K} from './geometry.js'

const ivory=[0,0,1],saffron=rgb(0xd67918),honey=rgb(0xffc453)
const green=rgb(0x72905a)
// A petal is a curved sheet, with a rolled lip, cupped sides and a
// rippled free edge. Every sheet keeps its own centre for the flight.
function bloom(m,type,lod,detail){
  const p=V(),axis=V(0,1,0),r=1,base=[1,0,0],shadow=[0,1,0],openness=1
  const R=m.R,dir=frame(axis), rose=type===1,tulip=type===2
  const turn=R()*TAU
  let rings=tulip?[
    [3,.94,1.29,2.12],[3,.79,1.27,2.19]
  ]:rose?[
    [5,1,.68,.55],[5,.88,.86,.72],[6,.73,.77,.91],[6,.55,.83,.99],
    [5,.39,.99,1.02],[4,.255,1.15,1.04],[3,.14,1.43,1.06],[2,.067,1.81,1.055]
  ]:[
    [5,1.03,.84,.56],[6,.97,.78,.78],[7,.865,.72,.92],[8,.704,.66,1.03],
    [7,.596,.72,1.07],[8,.475,.66,1.09],[9,.36,.62,1.09],[10,.254,.59,1.02]
  ]
  if(!tulip && lod===2)rings=[rings[0],rings[2],rings[4],[5,.29,.89,1.07]]
  if(!tulip && lod===3)rings=[rings[0],[6,.72,.78,.94],[4,.38,1.13,1.07]]
  const petalShade=tint(shadow,base,.22)
  const core=m.part(K.pollen,p)
  const center=tulip?.12:rose?.61:.907
  const heart=tint(petalShade,base,.24)
  m.grid(core,M.petal,[22,13,8,6][lod],[9,6,4,3][lod],(u,t)=>{
    const radius=(tulip?.57:rose?.23:.34)*r*pow(sin(PI*(.003+.996*t)),.45)
    return dir(u*TAU).multiplyScalar(radius).addScaledVector(axis,r*(.012+(tulip?.69:rose?.82:.956)*t)).add(p)
  },heart,true)
  for(let layer=0;layer<rings.length;layer++){
    const [count,rad,spread,high]=rings[layer]
    for(let j=0;j<count;j++){
      const seed=R(), varA=R()-.5,varB=R()-.5
      const a0=turn+TAU*j/count+layer*2.407+varB*(rose?.13:tulip?.14:.235)
      const width=spread*(.89+R()*.25)
      const h=high*(1+varA*(rose?.12:tulip?.14:.27)),radius=rad*(.97+varB*.11)
      const edgeColor=tint(base,ivory,Math.min(.86,(tulip?.12:.18)+R()*.23))
      const tintColor=tint(petalShade,base,clamp(.98+varA*.31-layer*.047))
      const id=m.part(K.petal,null)
      m.grid(id,M.petal,tulip?[32,19,10,detail?10:6][lod]:[18,8,5,detail?7:4][lod],tulip?[20,12,7,detail?7:4][lod]:[11,6,4,detail?5:3][lod],(u,t)=>{
        const v=u*2-1, atTip=t*t*t, lip=atTip*atTip, angle=t*PI
        const phase=seed*TAU, ripple=sin(phase+v*6.3+t*1.4)+.37*sin(v*11-phase)+.18*cos(v*22+phase)
        const flutter=rose?.012:tulip?.016:(.018+.003*layer)
        const ruffle=ripple*flutter*(.3*t+lip)
        const whorl=rose?(layer<2?.49:.72):tulip?.105+varB*.086:.08+varB*.37
        const border=pow(abs(v),3.1)
        const a=a0+width*v*(.76+.30*sin(t*2.61)-.09*lip)+whorl*(t-.3)+.016*ripple*t
        let dist,height
        if(tulip){
          dist=radius*(.136+.856*sin(t*(2.61+.31*varB)))
          dist+=(.057+.067*varA)*lip+ruffle+.079*v*t+.022*cos(5.9*v+phase)*t+.012*cos(v*12+phase)*t*t
          height=h*(t-.195*border*t*t+.038*sin(PI*v+phase)*lip-.023*cos(5.8*v+phase)*lip)+ruffle
        }else if(rose){
          const out=Math.max(0,1-layer/4)
          const curve=.11+.72*sin(2.16*t)+.11*t
          const scroll=lip*(.24+.26*out)*(.86+.16*cos(5*v+phase))*(1-.6*border)
          dist=radius*(curve+.19*v*t+scroll+.058*sin(6*v+phase)*t+.17*border*t+ruffle)
          height=h*(t+.112*sin(angle)-.158*lip*out-.21*border*t*t+.041*v*t+.03*lip*sin(v*3+phase))+ruffle
        }else{
          const cup=.105+.937*sin(t*(2.05-.43*(rad-.5)+.18*varA))
          const fan=layer>4?.046:.019
          dist=radius*(cup+.11*v*t-.072*v*v+lip*(.095+.087*cos(4*v+phase)))+
             (ruffle+fan*sin(v*9+phase)*t)*(.4+rad*.67)
          height=h*(t+.072*sin(angle)-.228*border*t*t+.074*lip*cos(3.15*v+phase)+.038*v*t)+ruffle
        }
        const d=(dist*openness+(.006+.006*layer)*t)*r
        return dir(a).multiplyScalar(d).addScaledVector(axis,r*height).add(p)
      },(u,t)=>{
        const streak=sin(u*18+seed*8)+.33*sin(u*45+seed*5)
        const color=tint(petalShade,tintColor,clamp(t*1.43))
        if(tulip) {
          const vein=.5+.5*sin(u*42+seed*23+1.6*t+sin(u*13))
          const edge=pow(abs(2*u-1),4)
          return tint(color,edgeColor,clamp(.12*t+.18*vein*vein*t+.73*pow(t,5)+.26*edge*t+.03*streak))
        }
        return tint(color,edgeColor,clamp(.11*t+.56*pow(t,4)+.026*streak*t+.1*abs(2*u-1)))
      })
    }
  }
  if(!rose&&lod<2){
    const st=tulip?6:lod?9:38
    for(let i=0;i<st;i++){
      const angle=i*2.4+turn, spread=.036+R()*(tulip?.18:.16)
      const o=p.clone().addScaledVector(axis,r*center)
      const tip=o.clone().addScaledVector(dir(angle),spread*r)
        .addScaledVector(axis,r*(tulip?1.22:.122+R()*.198))
      m.tube(core,M.anther,t=>o.clone().lerp(tip,t),.008*r,honey,2,4)
      m.ball(core,M.anther,tip,(.009+R()*.014)*r,tulip?rgb(0x513426):tint(saffron,honey,R()),5,4,1.9,axis)
    }
  }
  if(lod>=2&&!rose)m.ball(core,M.anther,V(0,tulip?.92:1.057,0),tulip?.2:.136,honey,6,4,.77)
}

// For lily of the valley the individual floret, including its calyx, is
// the unit that travels. A shared arched stem is assembled on the fly.
function floret(m,lod,detail){
  const id=m.part(K.petal,V()), petals=lod<2?42:detail?30:18
  m.grid(id,M.bell,petals,lod<2?14:detail?11:7,(u,t)=>{
    const a=u*TAU,lobe=cos(a*6),lip=t**6
    const radius=.16+.876*sin(PI*t*.97)+lip*(.672+.101*lobe)
    return V(cos(a)*radius,1.914*(t+.068*lip*lobe),sin(a)*radius)
  },(u,t)=>tint([.647,.17,.183],[.647,.0,.351],clamp(t*3.4)),true)
  m.ball(id,M.anther,V(0,1.38,0),.278,honey,8,5,1.35)
}

function frond(m,lod,type){
  const id=m.part(K.green,V())
  const long=type===2||type===3
  for(let k=0;k<2;k++){
    const angle=k?2.32:-.31
    const length=long?(k?1.92:2.43):(k?1.49:1.71)
    m.grid(id,M.foliage,lod===0?8:lod===1?6:3,lod===0?17:lod===1?10:5,(u,t)=>{
      const w=(u*2-1)*(.004+sin(PI*t)**.81)*(long?.385:.46)*(1-.25*t)
      const a=angle+.32*t+.10*sin(t*5)
      const out=t*length
      return V(out*cos(a)-w*sin(a),-.091+.29*sin(4*t)+.19*t+Math.abs(w)*.45+(long?.39*t:0),out*sin(a)+w*cos(a))
    },(u,t)=>shade(green,.77+.21*abs(u*2-1)+.14*t))
  }
}
export function head(type,lod,detail=false){
  const mesh=new Mesh(172+type*77+lod*31,[22000,6500,2100,550][lod])
  if(type===3)floret(mesh,lod,detail)
  else bloom(mesh,type,lod,detail)
  frond(mesh,lod,type)
  return mesh
}

export function stalk(fine=false){
  // A closed surface of constant topology. The four chamfered edges are
  // nearly round on the stem, and flatten into the enamel tile on landing.
  const m=new Mesh(133,200),id=m.part(K.twig,V())
  const profile=[[0,.005],[0,.95],[.024,1],[.14,1],[.35,1],[.59,1],[.76,1],[.92,1],[1,.936],[1,.01]]
  if(fine)profile.splice(3,5,...Array.from({length:29},(_,j)=>[j<23?.025+j*.0385:.88+(j-23)*.022,1]))
  m.grid(id,M.stem,16,profile.length-1,(u,v)=>{
    const a=u*TAU,s=sin(a),c=cos(a)
    const [y,r]=profile[Math.round(v*(profile.length-1))]
    const size=.5*r/(abs(c)**10+abs(s)**10)**.1
    return V(c*size,y,s*size)
  },green,true)
  return m
}
