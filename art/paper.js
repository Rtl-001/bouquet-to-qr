import jsQR from 'jsqr'
import {palettes,span} from './arrange.js'

export const flowers=['牡丹','玫瑰','郁金香','铃兰']
export const cssColor=(colors,i)=>'rgb('+colors.slice(i*3,i*3+3).map(x=>Math.round(x*255)).join(',')+')'

// Photograph the live mesh with a vertical lens. Rotating or inspecting
// a flower on screen never turns the code in the saved picture oblique.
export function photograph(scene,state,size=1680){
  const source=scene.canvas,w=source.width,h=source.height
  const picture=document.createElement('canvas')
  picture.width=size;picture.height=size+Math.round(size*.069)
  const g=picture.getContext('2d',{alpha:false}),tints=scene.tints
  const colors=palettes[state.tone].colors
  g.fillStyle=cssColor(colors,9)
  g.fillRect(0,0,picture.width,picture.height)
  try{
    source.width=source.height=size
    scene.tints=colors
    const n=scene.garden.n
    const scale=n/(n+8.7)*10.72/span
    scene.render({...state,progress:1,scale})
    g.drawImage(source,0,0,size,size)
  }finally{
    source.width=w;source.height=h
    scene.tints=tints
  }
  g.fillStyle=cssColor(colors,8)
  g.textAlign='center';g.textBaseline='middle'
  g.font='500 '+Math.round(size*.031)+'px "Songti SC","STSong","Noto Serif CJK SC",serif'
  g.fillText('长按识别花码，读我的悄悄话',size/2,size*.982)
  return picture
}

// Keep the last fully settled viewport as a small GPU copy. Reading it
// later does not resize the stage or make the flowers repeat a frame.
export function screenCopy(scene,state,cache){
  const source=scene.canvas,w=source.width,h=source.height,side=Math.min(w,h)
  const image=cache||document.createElement('canvas')
  if(!cache)image.width=image.height=432
  const g=image.getContext('2d',{alpha:false})
  g.fillStyle=cssColor(palettes[state.tone].colors,9)
  g.fillRect(0,0,432,432)
  g.drawImage(source,(w-side)/2,(h-side)/2,side,side,18,18,396,396)
  return image
}
export function read(picture){
  const side=432,small=document.createElement('canvas')
  small.width=small.height=side
  const g=small.getContext('2d',{willReadFrequently:true,alpha:false})
  g.imageSmoothingQuality='high'
  g.drawImage(picture,0,0,picture.width,picture.width,0,0,side,side)
  const pixels=g.getImageData(0,0,side,side)
  // Separate petal highlights from the warm paper before detection.
  // This is a luminance transform of the photograph, without any grid
  // coordinates or message data supplied to the decoder.
  const data=pixels.data
  for(let i=0;i<data.length;i+=4){
    const brightness=data[i]*.299+data[i+1]*.587+data[i+2]*.114
    data[i]=data[i+1]=data[i+2]=brightness<156?0:255
  }
  return jsQR(data,side,side,{inversionAttempts:'dontInvert'})?.data
}
