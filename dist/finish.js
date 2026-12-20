import * as T from './three.module.min.js'
// Stations are in metres along the actual imported body, measured from its
// flight origin. Match modelled windows and exits before placing any artwork.
// [radius, cabin row, door stations, title station, title height, cap size, window limits]
const narrow=[1.99,.42,[-11.08,-.64,.48,13.56],-6.78,1.06,.77,[-9.94,12.51]]
const plans={
 leap:narrow,pratt:narrow,
 b738:[1.92,.51,[-14.04,13.23],-9.14,1.12,.76],
 b77w:[3.1,.46,[-28.38,-17.52,-1.23,11.88,24.73],-22.88,1.36,1.18],
 b789:[2.9,.81,[-24.22,-10.98,5.95,20.34],-17.3,1.58,1.04],
 a359:[3.04,.61,[-23.67,-11.64,7.46,22.11],-17.62,1.43,1.14],
 a333:[2.93,.56,[-22.75,-11.5,5.3,20.45],-17.21,1.38,1.14,[-21.42,19.37]],
 b748:[3.17,.12,[-28.16,-15.81,-3.16,6.57,22.67],-21.86,1.29,1.38],
 emirates:[3.59,-.48,[-25.18,-10.51,1.6,13.61,23.28],-17.83,.81,1.87,[-23.9,22.01]],
 otter:[1,.44,[-2.21,4.9],1.37,-.14,.35,[-1.49,4.39]],
 c172:[.68,.2,[],1.6,-.19,.29],
 sst:[1.35,1.12,[-18.44,12.98],-12.13,.26,.59]
}
function finArt(g,a,X,Y,tint){
 const h=a.height,z=a.tail
 function stripe(color,pts){
  g.fillStyle=color;g.beginPath()
  for(const [x,y] of pts)g.lineTo(X(x),Y(y))
  g.closePath();g.fill()
 }
 if(a.asset==='emirates'){
  // The flag is clipped to the vertical stabiliser by its own mesh.
  for(const [i,c] of ['#007746','#ffffff','#111925'].entries()){
   const y=2.1+i*3.63
   g.fillStyle=c;g.beginPath();g.moveTo(X(17),Y(y))
   g.bezierCurveTo(X(25),Y(y+.37),X(32),Y(y+2.36),X(41),Y(y+6.1))
   g.lineTo(X(41),Y(30));g.lineTo(X(17),Y(30));g.fill()
  }
  stripe('#d71c32',[[18,2],[21,2],[34.9,18.2],[29,18.2]])
 }else{
  const root=z-h*1.56
  stripe(tint,[[root,-1],[z+1,-1],[z+1,30],[root,30]])
  const at=(x,y)=>[z+x*h,y*h]
  stripe('#ffffff',[at(-1.08,.19),at(-.46,.87),at(-.14,.34),at(-.32,.34),at(-.49,.61),at(-.86,.19)])
  stripe('#76ebcc',[at(-.7,.3),at(-.5,.52),at(-.39,.3)])
 }
}
export function paintMap(a,side,tint){
 const c=document.createElement('canvas');c.width=2048;c.height=768
 const g=c.getContext('2d'),key=a.asset,em=key==='emirates'
 const m=c.width/a.length,X=z=>side==='R'?c.width-(z+a.nose)*m:(z+a.nose)*m,Y=y=>544-y*m
 const [r,row,doors,titleZ,titleY,size,limits]=plans[key]||narrow
 const ink='#142f49'
 g.fillStyle='#f7fafc';g.fillRect(0,0,c.width,c.height)
 if(key==='neo'){
  g.textAlign='center';g.textBaseline='middle'
  g.font='bold '+Math.round(.89*m)+'px Arial, sans-serif'
  g.fillStyle='#123e75';g.fillText('AIRBUS',X(-7.4),Y(1.19),5.1*m)
  g.font='italic bold '+Math.round(.77*m)+'px Arial, sans-serif'
  g.fillStyle='#388ec7';g.fillText('A320neo',X(-3.27),Y(1.19),3.08*m)
 }else if(side==='fin'){
  finArt(g,a,X,Y,tint)
 }else{
  if(!em){
   for(const [dy,col] of [[.09,tint],[0,ink]]){
    g.fillStyle=col;g.beginPath();g.moveTo(X(-a.nose),Y(-.55*r+dy))
    g.lineTo(X(a.tail*.36),Y(-.55*r+dy))
    g.bezierCurveTo(X(a.tail*.78),Y(-.55*r+dy),X(a.tail*.86),Y(.35*r+dy),X(a.tail),Y(.64*r+dy))
    g.lineTo(X(a.tail),768);g.lineTo(X(-a.nose),768);g.fill()
   }
  }
  function cabin(y,stations,range){
   if(range){
    const pitch=key==='otter'?1.1:em?.79:.77
    for(let z=range[0];z<=range[1];z+=pitch){
     if(stations.some(d=>Math.abs(d-z)<.78))continue
     for(const pad of [.034,0]){
      const w=m*(.27+pad),h=m*(.405+pad)
      g.fillStyle=pad?'#b5c1cc':'#182f43';g.beginPath()
      g.roundRect(X(z)-w/2,Y(y)-h/2,w,h,w*.45);g.fill()
     }
    }
   }
   for(const z of stations){
    const small=key==='otter'||(r<2.05&&Math.abs(z)<2)
    const w=(small?.69:.91)*m,h=(small?1.22:1.94)*m
    g.strokeStyle='#8997a4';g.lineWidth=Math.max(1.2,.032*m);g.beginPath()
    g.roundRect(X(z)-w/2,Y(y)-.49*m,w,h,.16*m);g.stroke()
    g.fillStyle=ink;g.fillRect(X(z)-.085*m,Y(y)-.114*m,.17*m,.228*m)
    g.fillStyle='#a34833';g.fillRect(X(z)-.11*m,Y(y-.34),m*.22,.045*m)
   }
  }
  cabin(row,doors,limits)
  if(em){
   cabin(2.14,[-20.2,-6.58,9.66,20.26],[-21.69,21.8])
   const z=-30.53
   g.beginPath();g.moveTo(X(z-2.03),Y(.64));g.lineTo(X(z-.86),Y(1.26))
   g.lineTo(X(z+1.58),Y(1.26));g.lineTo(X(z+1.74),Y(.6));g.lineTo(X(z-1.1),Y(.51))
   g.closePath();g.fillStyle=ink;g.fill()
   g.fillStyle='#f6fafb'
   for(const d of [-.83,.04,.89])g.fillRect(X(z+d),Y(1.29),.095*m,.77*m)
  }
  if(key==='leap'||key==='pratt'){
   g.save();g.beginPath();g.rect(0,0,2048,Y(2.02));g.clip()
   finArt(g,a,X,Y,tint);g.restore()
  }
  const title=em?'Emirates':key==='sst'?'CONCORDE':'AERVELYS'
  g.font=(em?'bold ':'italic bold ')+Math.round(size*m)+'px '+(em?'Georgia, serif':'Cabinet Grotesk, sans-serif')
  g.textAlign='center';g.textBaseline='middle';g.fillStyle=em?'#b18432':ink
  g.fillText(title,X(titleZ),Y(titleY),m*(em?11.7:size*6))
 }
 const tex=new T.CanvasTexture(c)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;tex.flipY=false
 return tex
}
