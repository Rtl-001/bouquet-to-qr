import {random,TAU} from './geometry.js'

// Diffuse daylight and a soft cast branch at the edges of the studio.
export function daylight(canvas,w,h){
  const g=canvas.getContext('2d'),m=Math.min(w,h)
  canvas.width=w;canvas.height=h
  const grad=g.createRadialGradient(w*.47,h*.38,m*.06,w*.45,h*.35,Math.max(w,h)*.739)
  grad.addColorStop(0,'#ffffffbc');grad.addColorStop(.53,'#ffffff16');grad.addColorStop(1,'#ac86631c')
  g.fillStyle=grad;g.fillRect(0,0,w,h)
  const R=random(480)
  g.save()
  g.filter='blur('+Math.max(8,m*.013)+'px)'
  function bough(x,y,a,l,n){
    const X=x+l*Math.cos(a),Y=y+l*Math.sin(a)
    g.lineWidth=Math.max(1,l*.023)
    g.strokeStyle='#85685930';g.beginPath();g.moveTo(x,y)
    g.quadraticCurveTo(x+(X-x)*.57,y+(Y-y)*.47,X,Y);g.stroke()
    if(n>0)for(let j=0;j<3;j++)bough(X,Y,a+(j-1)*(.45+.41*R()),l*(.47+R()*.34),n-1)
    else{
      g.fillStyle='#78603a23'
      for(let j=0;j<3;j++){
        g.beginPath();g.ellipse(X+j*l*.19,Y+l*.3*j,l*.54,l*.187,a+R()*1.6,0,TAU);g.fill()
      }
    }
  }
  bough(w+m*.08,h*.034,2.81,.235*m,3)
  bough(-.07*m,h*.67,-.89,.174*m,3)
  g.restore()
  const shine=g.createLinearGradient(0,0,w,h*.77)
  for(const [t,color] of [[0,'#fce4c80e'],[.08,'#faeacc22'],[.12,'#ffffff5c'],[.255,'#fff9f300'],[.77,'#fff9f300'],[.846,'#efd7cb1f'],[.90,'#ffffff5e'],[1,'#fffdf306']])shine.addColorStop(t,color)
  g.fillStyle=shine;g.fillRect(0,0,w,h)
}
