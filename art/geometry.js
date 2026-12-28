import {Vector3} from 'three/src/math/Vector3.js'

export const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
export const {sin,cos,sqrt,pow,abs,PI}=Math, TAU=PI*2
export const clamp=t=>Math.max(0,Math.min(1,t))
export const mix=(a,b,t)=>a+(b-a)*t
export const tint=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
export const shade=(a,k)=>[a[0]*k,a[1]*k,a[2]*k]
export const rgb=v=>[(v>>16)/255,((v>>8)&255)/255,(v&255)/255]
export function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
export function frame(a) {
  const y=a.clone().normalize()
  const x=V(0,0,1)
  if(abs(y.z)>.96)x.set(0,1,0)
  x.cross(y).normalize()
  const z=V().crossVectors(y,x)
  return (theta)=>x.clone().multiplyScalar(cos(theta)).addScaledVector(z,sin(theta))
}

export function path(points,t) {
  const [a,b,c,d]=points,u=1-t
  return a.clone().multiplyScalar(u*u*u).addScaledVector(b,3*u*u*t)
    .addScaledVector(c,3*u*t*t).addScaledVector(d,t*t*t)
}

export const Material={petal:1,foliage:2,stem:3,ceramic:4,gilt:5,silk:6,anther:7,paper:8,bell:9}
export const Kind={base:0,petal:1,green:2,twig:3,pollen:4,speck:5,fallen:6}

export class Mesh {
  constructor(seed=71,capacity=180000){
    this.R=random(seed)
    this.v=new Float32Array(capacity*13)
    this.i=new Uint32Array(capacity*6)
    this.count=0
    this.tri=0
    this.parts=[]
  }
  part(kind,pivot) {
    const id=this.parts.length
    this.parts.push({kind,pivot,seed:this.R(),bud:this.bud})
    return id
  }

  // A continuous two-parameter patch. Geometric derivatives are evaluated
  // across the sheet, including the two sides of each closed seam.
  grid(id,mat,w,h,point,color,seam=false) {
    const n=this.count, total=n+(w+1)*(h+1)
    if(total*13>this.v.length){
      const copy=new Float32Array(Math.max(this.v.length*2,total*13))
      copy.set(this.v);this.v=copy
    }
    if(this.tri+w*h*6>this.i.length){
      const copy=new Uint32Array(Math.max(this.i.length*2,this.tri+w*h*6))
      copy.set(this.i);this.i=copy
    }
    const v=this.v,index=this.i,by=(w+1)*13
    let k=n*13,center=V()
    for(let j=0;j<=h;j++)for(let a=0;a<=w;a++){
      const u=a/w,t=j/h
      const p=point(u,t),c=typeof color==='function'?color(u,t):color
      center.add(p)
      v[k]=p.x;v[k+1]=p.y;v[k+2]=p.z
      v[k+6]=c[0];v[k+7]=c[1];v[k+8]=c[2]
      v[k+9]=u;v[k+10]=t;v[k+11]=mat;v[k+12]=id
      if(j<h&&a<w){
        const m=n+j*(w+1)+a
        index[this.tri++]=m;index[this.tri++]=m+1;index[this.tri++]=m+w+1
        index[this.tri++]=m+1;index[this.tri++]=m+w+2;index[this.tri++]=m+w+1
      }
      k+=13
    }
    if(!this.parts[id].pivot)this.parts[id].pivot=center.divideScalar(total-n)
    for(let j=0;j<=h;j++)for(let a=0;a<=w;a++){
      const r=13*(n+j*(w+1)+a)
      const left=a?r-13:seam?r+(w-1)*13:r
      const right=a<w?r+13:seam?r-(w-1)*13:r
      const up=j?r-by:r, down=j<h?r+by:r
      const ax=v[right]-v[left],ay=v[right+1]-v[left+1],az=v[right+2]-v[left+2]
      const bx=v[down]-v[up],byy=v[down+1]-v[up+1],bz=v[down+2]-v[up+2]
      const nx=ay*bz-az*byy,ny=az*bx-ax*bz,nz=ax*byy-ay*bx
      const scale=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1)
      v[r+3]=nx*scale;v[r+4]=ny*scale;v[r+5]=nz*scale
    }
    this.count=total
  }
  tube(id,mat,curve,radius,color,segments=12,sides=6){
    let radial,base,rr
    this.grid(id,mat,sides,segments,(u,t)=>{
      if(!u){
        base=curve(t)
        radial=frame(curve(t+.00015).sub(curve(t-.00015)).normalize())
        rr=typeof radius==='function'?radius(t):radius
      }
      return radial(u*TAU).multiplyScalar(rr).add(base)
    },color,true)
  }
  ball(id,mat,p,r,color,w=8,h=5,stretch=1,axis=V(0,1,0)){
    const radial=frame(axis)
    this.grid(id,mat,w,h,(u,t)=>{
      const phi=PI*(t*.996+.002)
      return radial(u*TAU).multiplyScalar(r*sin(phi)).addScaledVector(axis,stretch*r*cos(phi)).add(p)
    },color,true)
  }
}
