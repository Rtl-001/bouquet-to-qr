import {random, mix, TAU, sin, cos, PI, rgb, clamp} from './geometry.js'
import {matrix} from './codec.js'

export const floor=-4.46, span=8.38
export const smooth=(a,b,t)=>{const x=clamp((t-a)/(b-a));return x*x*(3-2*x)}
export const palettes=[
  // base, fold, blush, rim, second variety, leaf, vessel, silk, ink, paper
  ['绯霞',0xf44870,0x9d0938,0xffb2b0,0xfff2d9,0xffc899,0x52784a,0x11635c,0xb12b51,0x771536,0xfff9f0],
  ['蜜桃',0xff8658,0xc3361e,0xffc995,0xfff3d4,0xfca738,0x64804b,0x456441,0xca532e,0x8c311c,0xfff9ed],
  ['暮紫',0xbc62b7,0x692168,0xe5b6f0,0xfdf2ff,0xf887af,0x4b7765,0x513461,0x98387e,0x572661,0xfaf5ff],
  ['初雪',0xffeedc,0xd78f58,0xffffed,0xffffff,0xffc58c,0x42784b,0x196653,0x297858,0x175346,0xf5faf1],
  ['朱砂',0xff3017,0x96041a,0xff7a4d,0xffcea5,0xffbf20,0x225047,0x007875,0x006b69,0x911e11,0xfff4dc],
  ['日光',0xffae09,0xc34b00,0xffdd32,0xfff290,0xff711b,0x447443,0x193879,0x154b96,0x733608,0xfff9df],
  ['群青',0x2346e7,0x110a75,0x728bff,0xe7eeff,0x7d41f2,0x257065,0xc04022,0xd33829,0x192686,0xf2f7ff]
].map(([name,...colors])=>({name,colors:colors.map(rgb).flat()}))

function positionSites(){
  const R=random(11107), field=[]
  // Largest heads first. Fill interstices between them with smaller buds.
  for(let i=0;i<41*41-3*49+3;i++){
    const large=i<9, mid=i<47, small=i<136
    const radius=large? .92+R()*.215:mid?.49+.245*R():small?.245+R()*.192:.085+R()*.128
    let best,highest=-Infinity
    for(let trial=0;trial<(large?96:mid?45:small?22:6);trial++){
      let y=1-R()*(large?1.57:mid?1.81:1.87)
      const a=TAU*R()
      if(i===0)y=.025
      const x=i===0?-.092:Math.sqrt(1-y*y)*cos(a)
      const z=i===0?.995:Math.sqrt(1-y*y)*sin(a)
      let space=100
      for(const b of field){
        const dx=b.x-x,dy=b.y-y,dz=b.z-z
        const q=(dx*dx+dy*dy*.76+dz*dz)/((b.r+radius)*(b.r+radius))
        if(q<space)space=q
        if(space<highest)break
      }
      if(space>highest){best={x,y,z,r:radius};highest=space}
    }
    const {x,y,z,r}=best
    const seed=R(), phi=R()*TAU, level=R()
    const h= (large?3.39:mid?3.31:small?3.19:3.12)+(R()-.5)*(mid?.34:.59)
    const size=(large?1:mid?.96:small?1.01:1.07)*r
    const rad=h-size*.79
    const height=1.29+y*(h*.829-size*.75)
    const axisY=y*(y<0?.76:.94)+(R()-.1)*.27
    const angle=Math.atan2(x,z)+(R()-.5)*.45
    const tilt=Math.atan2(Math.sqrt(x*x+z*z),axisY)
    field.push({...best,px:x*rad,py:height,pz:z*rad,size,angle,tilt,phi,seed,level})
  }
  let index=0
  // A sheaf of tulips grows mostly upwards, including the outer cups.
  for(const s of field){
    const r=Math.sqrt((1-s.y)/1.87),angle=s.angle
    const size=index<9?.667+.126*R():index<47?.43+.16*R():index<136?.234+.163*R():.134+.12*R()
    const tilt=.185+.77*r+.244*(R()-.5)
    const depth=index<47?0:index<136?.273:.74
    const reach=r*3.17-size*.21-depth*r*.81
    s.tulip={angle,tilt,size,px:sin(angle)*reach,pz:cos(angle)*reach,py:3.72-3.22*r**2.76-size*1.34+.473*(R()-.5)-depth}
    index++
  }
  return field
}
let sites
export class Garden{
  constructor(text){
    sites??=positionSites()
    this.cells=[]
    this.plant(text)
    this.update(1)
  }
  plant(text){
    const code=matrix(text),{n}=code, d=span/n, center=(n-1)/2, end=(n-7)/2*d
    const targets=[],occupied=new Set()
    const canLean=(x,y)=>x>=0&&y>=0&&x<n&&y<n&&!(x<8&&(y<8||y>=n-8))&&!(x>=n-8&&y<8)&&!code.isDark(x,y)
    for(let row=0;row<n;row++)for(let col=0;col<n;col++){
      if((col<7 && row<7)||(col<7 && row>=n-7)||(col>=n-7 && row<7))continue
      if(!code.isDark(col,row))continue
      // White bells arch over a free light cell. Their dark stem and
      // calyx stay planted exactly on the source module.
      let dx=0,dz=0
      for(let j=0;j<4;j++){
        const dir=(j+3*col+row*7)%4,ex=[1,0,-1,0][dir],ez=[0,-1,0,1][dir]
        const key=(row+ez)*n+col+ex
        if(canLean(col+ex,row+ez)&&!occupied.has(key)){
          dx=ex;dz=ez;occupied.add(key);break
        }
      }
      targets.push({x:(col-center)*d,z:(row-center)*d,dx,dz})
    }
    this.n=n
    this.destPitch=d
    this.startPitch=this.pitch||d
    // Keep settled flowers in place when possible. Otherwise start with the
    // part of the dome that is already closest to the new bed.
    const before=this.cells, count=targets.length+3
    const to=[]
    for(let i=0;i<Math.max(count,before.length);i++){
      const site=sites[i], old=before[i]
      let goal
      if(i<3)goal={x:i===1?end:-end,z:i===2?end:-end}
      else if(i<count){
        const x=old?.x??site.px*1.17,z=old?.z??site.pz*1.17
        let least=Infinity,k=0
        for(let j=0;j<targets.length;j++){
          const p=targets[j],dist=(x-p.x)**2+(z-p.z)**2
          if(dist<least){k=j;least=dist}
        }
        goal=targets[k];targets[k]=targets[targets.length-1];targets.pop()
      }else goal={x:old.x,z:old.z}
      const src=old||(!before.length?goal:{x:goal.x*.96,z:goal.z*.96})
      to.push({site,dx0:old?.dx??goal.dx??0,dz0:old?.dz??goal.dz??0,dx1:goal.dx||0,dz1:goal.dz||0,fromX:src.x,fromZ:src.z,fromSize:old?.k??(before.length?0:1),toX:goal.x,toZ:goal.z,toSize:i<count?1:0,eye:i<3})
    }
    this.cells=to;this.count=count
    this.update(before.length?0:1)
  }
  update(t){
    const a=smooth(0,1,t)
    this.pitch=mix(this.startPitch,this.destPitch,a)
    for(const b of this.cells){
      const p=smooth(0,.78+.22*b.site.seed,t)
      b.x=mix(b.fromX,b.toX,p);b.z=mix(b.fromZ,b.toZ,p);b.k=mix(b.fromSize,b.toSize,p)
      b.dx=mix(b.dx0,b.dx1,p);b.dz=mix(b.dz0,b.dz1,p)
      b.lift=Math.min(.79,Math.hypot(b.fromX-b.toX,b.fromZ-b.toZ)*.23)*sin(p*PI)
    }
    if(t>=1)this.cells.length=this.count
  }
}


// Eight bells per stem, graded in size towards its tip. The common
// quadratic is subdivided at each node, so the lower stems coincide.
export function racemes(){
  const flowers=[],R=random(914)
  for(let group=0;group<193;group++){
    const rad=Math.sqrt((group*.32783+.7343)%1),angle=group*2.39996+.11
    const x=sin(angle),z=cos(angle),dx=cos(angle),dz=-sin(angle)
    const reach=1.22+2.38*rad+.47*R()
    const crown=4.46-3.49*rad**2+.59*R()
    const bow=.38+.85*R()
    const bend=R()-.5
    const r=.33+.18*rad,sid=R()*TAU
    const rx=x*r,rz=z*r
    const farX=x*reach+dx*bend,farZ=z*reach+dz*bend
    const midX=farX*.144-.54*dx*bend,midZ=farZ*.144-.54*dz*bend
    const midY=crown+bow,farY=crown-.47*bow-.361
    for(let j=0;j<8;j++){
      const q=.484+.516*j/7,u=1-q
      const cx=mix(rx*.58,midX,q),cy=mix(-2.079,midY,q),cz=mix(rz*.58,midZ,q)
      const nx=cx*u+mix(midX,farX,q)*q,ny=cy*u+mix(midY,farY,q)*q,nz=cz*u+mix(midZ,farZ,q)*q
      const aside=j%2?.136:-.139
      const px=nx+dx*aside+x*.05,pz=nz+dz*aside+z*.05
      const py=ny-.118-.099*(j%2)-.049*R()
      const size=(.187+.061*rad+.033*R())*(1-.337*(j/7)**2)
      flowers.push({px,py,pz,size,rx,rz,cx,cy,cz,nx,ny,nz,angle:angle+aside*4.08,tilt:2.57+.396*R(),sid,j})
    }
  }
  return flowers
}
