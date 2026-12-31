export const depthVS = `#version 300 es
layout(location=0) in vec3 position;
uniform mat3 basis;
void main(){gl_Position=vec4(basis*position/2.92,1.);}
`
export const nullFS='#version 300 es\nprecision mediump float;\nvoid main(){}'
export const bakeVS = `#version 300 es
precision highp sampler2DArrayShadow;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
uniform mat3 lights[10];
uniform sampler2DArrayShadow depth;
out vec2 baked;
void main(){
  vec2 sum=vec2(0.);
  for(int i=0;i<10;++i){
    vec3 q=(lights[i]*position/2.92)*.5+.5;
    float hit=abs((lights[i]*normal).z);
    float bias=.0014+.0013*(1.-hit);
    float exposed=texture(depth,vec4(q.xy,float(i),q.z-bias));
    if(i<5)sum.x+=exposed;else sum.y+=exposed;
  }
  baked=sum*.2;
  gl_Position=vec4(0.,0.,0.,1.);
}
`
const camera=`
uniform mat3 view;
uniform mat3 sunBasis;
#ifndef DEPTH_ONLY
out vec3 vShadow;
#endif
uniform vec4 lens;
uniform vec2 pan;
vec4 project(vec3 point){
  vec3 shadow=sunBasis*point/7.05;
#ifdef DEPTH_ONLY
  return vec4(shadow,1.);
#else
  vShadow=shadow*.5+.5;
  vec3 p=view*(point-vec3(0.,lens.z,0.));
  float w=1.-p.z*lens.w;
  return vec4(p.xy*lens.xy+pan*w,-p.z*.061,w);
#endif
}
`
const mesh=`
layout(location=0)in vec3 position;
layout(location=1)in vec3 normal;
layout(location=2)in vec3 pigment;
layout(location=3)in vec3 surface;
layout(location=4)in float part;
layout(location=5)in vec2 sun;
out vec3 vColor,vNormal,vSurface;
out vec2 vSun;
out float vSeed,vInk;
flat out float vFinder;
uniform vec3 palette[10];
`
const attributes=`
layout(location=6)in vec4 axisX;
layout(location=7)in vec4 axisY;
layout(location=8)in vec4 axisZ;
layout(location=9)in vec4 pivot;
layout(location=10)in vec4 root;
layout(location=11)in vec4 tip;
layout(location=12)in vec4 base;
layout(location=13)in vec4 fold;
layout(location=14)in vec4 bend;
layout(location=15)in vec4 node;
`
export const vertex=`#version 300 es
`+mesh+attributes+camera+`
void main(){
  float m=surface.z;
  mat3 basis=mat3(axisX.xyz,axisY.xyz,axisZ.xyz);
  vec3 q=position;
  bool leaf=m>=1.5&&m<2.5;
  if(leaf){
    q.xz*=mix(1.,min(1.,1.18/max(.0001,length(q.xz))),axisX.w);
    q.y-=(node.w>=0.?.29:.04)*axisX.w;
  }
  vec3 p=pivot.xyz+basis*q;
  vec3 leafNorm=basis*normal;
  if(leaf&&node.w< -1.5){
    float s=surface.y,r=surface.x*2.-1.;
    vec2 axis=normalize(pivot.xz+vec2(.001,.0)),side=vec2(-axis.y,axis.x);
    float curve=(position.z>0.?.58:-.66)*(.77+axisZ.w*.58);
    float w=.257+.135*axisZ.w;
    float overlap=sin(s*3.14159),l=length(pivot.xz);
    vec2 line=mix(root.xz*.66,pivot.xz,s*.88)+s*s*curve*side;
    vec2 across=normalize(axis*.7+side*curve);
    line+=r*overlap*w*across;
    float y=mix(-1.78,pivot.y+.62+axisZ.w*.19,s)+.19*overlap-.13*abs(r);
    vec3 blade=vec3(line.x,y,line.y);
    p=mix(blade,p,max(smoothstep(.0,.45,axisX.w),1.-smoothstep(0.,.024,root.w)));
    leafNorm=mix(vec3(axis.x+side.x*r,s*.62,axis.y+side.y*r),leafNorm,smoothstep(.0,.45,axisX.w));
  }
  if(leaf&&node.w>=0.){
    float s=surface.y,r=surface.x*2.-1.;
    vec2 dir=normalize(pivot.xz+vec2(.023,-.034));
    vec2 side=vec2(-dir.y,dir.x);
    float blade=step(node.w,.5);
    float width=.016+.459*blade;
    float longLeaf=(1.-smoothstep(.0,.53,axisX.w))*smoothstep(0.,.024,root.w);
    float phi=axisZ.w*4.89;
    vec2 start=root.xz*.63;
    float a=(.12+.67*axisZ.w);
    vec2 slope=dir*(.92+length(pivot.xz)*.61)+side*(sin(phi)*.74+r*.064);
    vec2 across=side*cos(phi*.497)+dir*sin(phi*.497);
    vec2 xz=start+s*slope*(.25+.78*s)+across*(r*width*sin(s*3.14159));
    float height=mix(-1.78,.53+1.26*axisZ.w,s)+.548*sin(3.14159*s)-.11*r*r;
    vec3 sliver=vec3(mix(node.x,pivot.x,s),mix(node.y,pivot.y,s)+.04*sin(3.14159*s),mix(node.z,pivot.z,s));
    sliver.xz+=.051*side*sin(s*3.14159)*r;
    p=mix(p,mix(sliver,vec3(xz.x,height,xz.y),blade),longLeaf);
    vec2 axis=normalize(dir*(.4+.39*r)+across*.51);
    leafNorm=mix(leafNorm,vec3(axis.x,s-.19,axis.y),longLeaf);
    if(bend.w<0.){
      vec2 face=normalize(pivot.xz-tip.xz+vec2(.00003,.00002));
      vec2 side=vec2(-face.y,face.x);
      float blade=position.x>0.?1.:-1.;
      float spread=sin(s*3.14159);
      vec2 veined=tip.xz+root.w*(face*(.45-s*.897)+side*(s*.327*blade+spread*.172*r));
      vec3 pad=vec3(veined.x,tip.y+root.w*(.032+.087*spread+.044*abs(r)),veined.y);
      p=mix(p,pad,-bend.w);
      vec2 wave=side*(.41*blade+.38*r)+face*(s-.42);
      leafNorm=mix(leafNorm,vec3(wave.x,.77,wave.y),-bend.w);
    }
  }
  vNormal=view*leafNorm;
  vSun=sun*vec2(axisY.w,base.a);
  vSurface=surface;
  vSeed=fract(part*.39009+axisZ.w);
  vInk=pivot.w;
  vFinder=step(.42,root.w)+min(0.,bend.w);
  if(m<1.5||m>8.5){
    vColor=base.rgb*pigment.r+fold.rgb*pigment.g+mix(palette[3],base.rgb,.62*vInk)*pigment.b;
  } else if(leaf){
    vColor=pigment*palette[5]*vec3(2.19,1.71,2.67)*(1.-.1*vInk);
  } else {
    vColor=pigment;
  }
  gl_Position=project(p);
}
`
export const stalkVS=`#version 300 es
`+mesh+attributes+camera+`
void main(){
  float s=axisX.w,q=position.y;
  vec3 p=mix(root.xyz,tip.xyz,q);
  if(tip.w>.0){
    vec3 knot=vec3(root.x*.58,-2.079,root.z*.58);
    float t=smoothstep(.29,.39,q);
    vec3 under=mix(root.xyz,knot,q/.35);
    vec3 over=mix(knot,tip.xyz,(q-.35)/.65);
    p=mix(p,mix(under,over,t),tip.w);
  }
  if(bend.w>.0){
    vec3 knot=vec3(root.x*.58,-2.079,root.z*.58);
    float grip=.35*step(.01,tip.w);
    float t=clamp((q-grip)/(.88-grip),0.,1.);
    vec3 main=mix(mix(knot,bend.xyz,t),mix(bend.xyz,node.xyz,t),t);
    vec3 under=mix(root.xyz,knot,min(1.,q/.35));
    vec3 stem=q<grip?under:main;
    float along=clamp((q-.88)/.12,0.,1.);
    vec3 spur=mix(node.xyz,tip.xyz,along);
    spur.y+=.075*sin(along*3.14159);
    if(q>.88)stem=spur;
    p=mix(p,stem,bend.w);
  }
  if(node.w < -1.5) p.y+=.224*sin(3.14159*q)*(1.-s);
  float spread=position.y;
  float width=root.w;
  float waist=1.-.14*sin(3.1415926*q);
  float narrow=mix(waist,1.,s);
  p.xz+=position.xz*(width*narrow);
  p.xz+=sin(q*3.14159)*fold.a*vec2(.061,-.036)*(1.-s);
  vec3 n=normal;
  if(s<.99)n.y*=.16+.84*s;
  vNormal=view*n;
  vSun=vec2(.72,.83);
  vSurface=vec3(surface.xy,3.);
  vSeed=axisZ.w;
  vInk=s;
  vFinder=step(.42,root.w);
  vec3 stalk=palette[5]*(.61+.32*q+.28*axisZ.w);
  vec3 bud=mix(stalk,palette[0],smoothstep(.018,.21,s));
  vColor=mix(bud,palette[8]*(.87+axisZ.w*.15),smoothstep(.23,.93,s));
  gl_Position=project(p);
}
`
export const vesselVS=`#version 300 es
`+mesh+camera+`
layout(location=6)in vec3 target;
layout(location=7)in vec3 facing;
uniform vec4 rings[3];
uniform float cell;
void main(){
  int id=int(part+.5);
  vec4 path=rings[id];
  float t=path.w;
  vec3 p=mix(position,target*cell,t)+path.xyz;
  vec3 n=mix(normal,facing,t);
  if(surface.z<5.&&t>0.&&t<1.){
    float bow=.143*sin(3.1415926*t)*t;
    float a=surface.x*6.283185+float(id)*2.;
    p.y+=bow*(.21*sin(a*2.)+.378*cos(a));
    p.xz+=bow*vec2(.208*sin(a*2.),.349*cos(a*2.));
  }
  vNormal=view*n;
  vColor=surface.z<5.?palette[6]:palette[7];
  vSurface=surface;
  vSun=vec2(.93,.97);
  vInk=t;vSeed=part;vFinder=1.;
  gl_Position=project(p);
}
`
export const birdVS=`#version 300 es
`+mesh+camera+`
uniform vec4 bird;
uniform vec4 wings;
void main(){
  vec3 p=position,n=normal;
  if(part>.5){
    float s=part<1.5?1.:-1.;
    float a=wings.x*s+(s<0.?-.52:0.);
    float c=cos(a),d=sin(a);
    mat2 flap=mat2(c,d,-d,c);
    vec2 shoulder=vec2(.043,s*.086);
    p.yz=flap*(p.yz-shoulder)+shoulder;
    p.x+=s*.118*max(0.,p.y-.055);
    p.z+=.12*abs(p.x)*s;
    n.yz=flap*n.yz;
  }
  float c=cos(wings.y),d=sin(wings.y);
  mat2 pose=mat2(c,d,-d,c);
  p.xy=pose*p.xy;n.xy=pose*n.xy;
  c=cos(wings.z);d=sin(wings.z);
  mat2 turn=mat2(c,-d,d,c);
  p.yz=turn*p.yz;n.yz=turn*n.yz;
  vec3 bright=palette[0]*(.36+.52*pigment.r)+vec3(.1,.04,.02);
  vColor=mix(pigment,bright,step(.77,pigment.r)*(1.-step(.46,pigment.g)));
  vNormal=view*n;
  vSurface=vec3(surface.xy,10.);
  vSun=vec2(.92,.99);vSeed=part;
  vInk=wings.w;
  vFinder=1.;
  gl_Position=project(p*bird.w+bird.xyz);
}
`
export const floorVS=`#version 300 es
`+camera+`
layout(location=0)in vec2 corners;
layout(location=1)in vec4 position;
layout(location=2)in vec4 strength;
out vec3 st;
void main(){
  st=vec3(corners,strength.x);
  gl_Position=project(vec3(position.x+corners.x*position.z,-4.467,position.y+corners.y*position.w));
}
`
export const floorFS=`#version 300 es
precision highp float;
in vec3 st;
out vec4 color;
void main(){
  float a=max(0.,1.-dot(st.xy,st.xy));
  float opacity=st.z*a*a*a;
  color=vec4(vec3(.244,.156,.125)*opacity,opacity);
}
`
export const fragment=`#version 300 es
precision highp float;
in vec3 vColor,vNormal,vSurface;
in vec3 vShadow;
uniform highp sampler2DShadow projected;
uniform float inspect;
uniform vec3 palette[10];
in vec2 vSun;
in float vSeed,vInk;
flat in float vFinder;
uniform sampler2D veins;
out vec4 color;
float noise(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
  vec3 n=normalize(vNormal);
  if(n.z<0.)n=-n;
  float u=vSurface.x,v=vSurface.y,m=vSurface.z;
  float grain=noise(gl_FragCoord.xy)-.5;
  vec3 albedo=vColor;
  float direct=vSun.x, fill=vSun.y;
  vec3 light=vShadow;
  light.z-=mix(.00248,.00094,vInk);
  float r=mix(.00121,.00063,vInk);
  float visible=.25*(texture(projected,light+vec3(r,r,0.))+texture(projected,light+vec3(r,-r,0.))+
    texture(projected,light+vec3(-r,r,0.))+texture(projected,light+vec3(-r,-r,0.)));
  direct*=.67+.33*visible;
  fill*=.72+.28*visible;
  vec3 key=normalize(vec3(-.65,.92,.61)),V=vec3(0.,0.,1.);
  float ndl=dot(n,key),facing=n.z;
  float gloss=clamp(dot(n,normalize(key+V)),0.,1.);
  float diffuse=max(0.,ndl);
  vec3 col;
  if(m>9.5){
    vec3 R=reflect(-V,n);
    float sheen=.28*pow(gloss,42.)+.109*pow(gloss,5.);
    col=albedo*(.81+.29*diffuse+.1*n.y)+vec3(.91,.84,.56)*sheen;
    col+=vec3(.25,.85,.81)*(.106*pow(1.-facing,2.));
  }else if(m<1.5 || m>8.5){
    vec2 uv=vec2(.041+.808*u+.11*vSeed,v);
    vec2 rib=texture(veins,uv).rg;
    float flute=.5+.5*sin(33.1*u+vSeed*47.+sin(v*4.9+6.2*u));
    float thin=smoothstep(.67,.992,v+.038*(flute-.5));
    float scatter=pow(1.-facing,2.);
    float rim=smoothstep(.974,1.,v);
    float detail=(rib.r-.14)*.20+(rib.g-.15)*.093;
    albedo*=1.+detail*(.42+.58*thin)+.022*flute;
    albedo=mix(albedo,vec3(1.,.91,.81),.078*thin*(.45+.55*flute));
    float back=max(-ndl,0.);
    float soft=.645+.195*fill+.09*n.y;
    vec3 shift=mix(vec3(.98,.63,.72),vec3(1.,.987,.995),.12+fill*.49+.39*direct);
    if(m>8.5)shift=mix(shift,vec3(.95,.97,1.),.66);
    col=albedo*shift*(soft+.46*direct*(.43+.57*diffuse)+.35*direct*back);
    vec3 through=mix(vec3(1.,.53,.45),vec3(1.,.87,.79),thin);
    col+=through*(.066*thin+.06*rim+.072*scatter)*(.18+.82*direct);
    col+=vec3(1.,.893,.875)*(.103*pow(gloss,21.)+.026*pow(gloss,92.))*direct;
    col+=vec3(.075,.025,.021)*(1.-fill)*smoothstep(.44,.999,v);
    // Occasional beads of dew, with a dark rim and a small caustic.
    if (vSeed>.72 && m<1.5){
      vec2 centre=vec2(.26+.51*fract(vSeed*42.3),.79+.156*fract(vSeed*31.));
      vec2 st=(vec2(u,v)-centre)*vec2(1.12,1.)/(.018+.023*fract(vSeed*13.6));
      float r2=dot(st,st);
      float aa=clamp(fwidth(r2),.05,1.);
      if(r2<1.98){
        float strength=(1.-smoothstep(.86-aa,1.02+aa,r2))*(.34+.63*direct);
        vec2 beam=st-vec2(-.31,.34);
        vec2 foot=st-vec2(.30,-.40);
        vec3 dew=col*(.94-.22*r2)+vec3(1.,.95,.86)*(.94*exp(-17.*dot(beam,beam))+.31*exp(-4.*dot(foot,foot)));
        col=mix(col,dew,strength);
      }
    }
  } else if(m<3.5) {
    float ridge=abs(2.*u-1.);
    float r=ridge*8.5-v*54.+sin(ridge*6.)*.73;
    float lines=.09*pow(.5+.5*cos(r),10.)+.18*exp(-ridge*48.);
    if(m>2.5)lines=.036*sin(u*35.);
    albedo+=lines*vec3(.48,.49,.18);
    col=albedo*(.56+.25*fill+.23*n.y+.55*direct*diffuse);
    col+=direct*max(0.,-ndl)*albedo*vec3(.63,.74,.16);
    col+=vec3(.87,.95,.71)*(.15*pow(gloss,21.)*direct+.048*pow(1.-facing,4.));
    if(m>2.5)col=mix(col,albedo*(.83+.15*n.y+.11*diffuse),vInk);
  }else if(m<5.5){
    vec3 R=reflect(-V,n);
    float rim=pow(1.-facing,3.);
    float window=smoothstep(.965,.997,dot(R,normalize(vec3(-.58,.26,.73))));
    float spec=.49*pow(gloss,79.)+.137*pow(gloss,18.);
    float fine=.5+.5*cos(6.283185*u*22.);
    float light=sin(v*3.14159);
    float gold=(1.-smoothstep(.014,.045,min(v,1.-v)))+.78*(1.-smoothstep(.018,.043,abs(v-.194)));
    gold+=vInk*.82*(1.-smoothstep(.018,.069,abs(v-.713)));
    float decoration=(.71+.29*light)*(.87+.17*fine);
    col=albedo*(.61+.63*diffuse+.12*n.y)*decoration;
    col+=vec3(.792,1.,.94)*(.19*rim+.42*window+spec)*(.95-.68*vInk);
    col+=vec3(.11,.114,.087)*pow(.5+.5*cos(11.*R.y+.4),8.)*.69;
    vec3 edge=vec3(.88,.64,.31)*(.52+.21*R.y+.34*diffuse+.17*sin(R.y*12.));
    edge+=vec3(.97,.89,.64)*(.48*window+.86*spec+.24*rim);
    col=mix(col,edge,clamp(gold,0.,1.)*(1.-.52*vInk));
  }else if(m<6.5){
    float silk=.5+.5*sin(v*249.);
    float shimmer=pow(gloss,7.);
    col=albedo*(.55+.18*fill+.49*diffuse*direct+.058*silk);
    col+=vec3(1.,.77,.65)*(.12*pow(1.-facing,2.)+shimmer*direct*.29)*(1.-.61*vInk);
    col+=vec3(.38,.25,.13)*smoothstep(.91,.97,abs(v*2.-1.))*(1.-.54*vInk);
    col+=vec3(.19,.12,.081)*(.4+.6*sin(u*6.283185*87.))*vInk*(1.-smoothstep(.014,.057,abs(v-.27)));
  }else{
    col=albedo*(.72+.18*fill+.32*direct*diffuse+.071*n.y);
  }
  vec3 natural=col;
  if(m<2.5||m>6.5){
    float y=dot(col,vec3(.299,.587,.114));
    float maximum=mix(.404+.049*max(0.,sin(vSeed*13.)),.366,vFinder);
    float compress=maximum*(1.-exp(-1.62*y/maximum));
    float toned=mix(min(.846*y,maximum),compress,.67);
    col*=mix(1.,toned/max(y,.01),vInk*(1.-.899*inspect));
  }else{
    col*=mix(1.,min(1.,.398/max(.01,dot(col,vec3(.299,.587,.114)))),vInk*(1.-.49*inspect));
  }
  float expose=1.-(.167-.05*vInk)*(1.-visible);
  col*=vec3(expose+.012*(1.-visible),expose,expose);
  // A narrow luminance range prevents specular pollen and deep inky
  // shadows from splitting a single module after chroma compression.
  float luma=dot(col,vec3(.299,.587,.114));
  // Only the small bells and the tiled stems need a strong correction.
  // Keep the tonal range of the petals and enamel in the three finders.
  float correction=(m>8.5&&m<9.5)||(m>2.5&&m<3.5)?1.:(m>6.5&&m<7.5)?.78:(m>3.5&&m<6.5)?0.:.095;
  float target=mix(luma,.252+.296*min(luma,.437),correction);
  vec3 lift=mix(vec3(1.),col/max(luma,.007),.28);
  col+=(target-luma)*lift*vInk*(1.-clamp(inspect,0.,1.));
  // Against a dark leaf the tiny scallops can stay ivory. Restrict
  // pale highlights to the flared lip, away from the cell centre.
  float winter=smoothstep(.78,.91,palette[0].g);
  if(winter>0.&&m<1.5){
    // Cool the shaded folds of an ivory blossom. Only its curled lip is
    // lifted, leaving the centre of the finder safely dark.
    float lip=smoothstep(.67,.989,v);
    float y=dot(col,vec3(.299,.587,.114));
    vec3 base=mix(vec3(.634,1.09,1.01),vec3(1.055,1.017,.91),lip);
    float pearl=min(y+.083*lip,mix(.496,.393,vFinder));
    col=mix(col,base*pearl,winter*vInk*(1.-min(1.,inspect)));
  }else if(winter>0.&&m>8.5&&m<9.5&&vFinder<.5){
    float tooth=.5+.5*cos(u*37.69911);
    float edge=smoothstep(.53,.878,v+.058*tooth);
    vec3 jade=vec3(.055,.281,.205)*(.78+.24*diffuse+.31*v+.063*tooth);
    vec3 porcelain=vec3(.996,.966,.825)*(.86+.18*diffuse);
    float ivory=mix(.37,.54,tooth)*edge;
    vec3 bell=mix(jade,porcelain,ivory);
    col=mix(col,bell,winter*smoothstep(.09,.96,vInk)*(1.-min(1.,inspect)));
    float rim=-min(vFinder,0.);
    vec3 petal=mix(natural,vec3(.996,.982,.911),.29+.272*edge);
    col=mix(col,petal,max(rim*smoothstep(.04,.354,v),winter*min(1.,inspect)));
  }else if(winter>0.&&m>8.5&&m<9.5&&vFinder>.5){
    float lip=smoothstep(.72,.99,v+.058*cos(u*37.69911));
    vec3 glaze=mix(vec3(.31,1.385,.914),vec3(1.617,.919,.43),lip);
    glaze*=dot(col,vec3(.299,.587,.114))/dot(glaze,vec3(.299,.587,.114));
    col=mix(col,glaze,winter*vInk*(1.-min(1.,inspect)));
  }else if(winter>.0&&vFinder<0.&&m>6.5&&m<7.5){
    col=mix(col,vec3(1.,.839,.392),-vFinder);
  }
  col+=grain*(m<2.5?.026:.018);
  col=min(col,vec3(.95))+max(vec3(0.),col-.95)*.4;
  color=vec4(col,1.);
}
`
