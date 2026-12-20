import * as T from './three.module.min.js'
import {alpha,holdX,exits,bend} from './ground.js'

import {bravo,noseLine,stands} from './operations.js'
// Use the same eased corners as the aircraft. Wider paved fillets leave
// room for the nose wheels to track outside the mains on a heavy jet.
const yellow=0xffce47,pavement=0x697478
export const connectorAt=z=>exits.some(entry=>Math.abs(z-entry)<23)
export function taxiway(box,mesh){
 const strip=(path,width,y,color)=>{
  const segments=20,g=new T.BoxGeometry(width,.012,1,1,1,segments)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
   const q=path[Math.round((.5-p.getZ(i))*(path.length-1))]
   const x=p.getX(i)
   p.setXYZ(i,q.x+x*Math.cos(q.heading),p.getY(i),q.z+x*Math.sin(q.heading))
  }
  g.computeVertexNormals()
  mesh(g,color,0,y,0)
 }
 function corner(x,z,h,dir){
  const path=bend([x,z],h,dir,32)
  strip(path,40,.043,pavement)
  strip(path,.38,.142,yellow)
 }
 box(pavement,alpha,.02,-950,28,.08,2005)
 box(pavement,bravo,.021,-950,32,.08,2010)
 box(0x82898c,269,.04,-914,268,.1,1052)
 box(yellow,bravo,.121,-950,.38,.014,1976)
 for(let z=-405;z> -1440;z-=24)box(0x6d7679,284,.098,z,226,.01,.065)
 for(let x=179;x<383;x+=24)box(0x6d7679,x,.098,-914,.06,.01,1051)
 for(let x of [354,366])box(0xe3e6df,x,.117,-914,.26,.01,1048)
 for(let z=-399;z> -1435;z-=10)box(0xe3e6df,360,.119,z,.2,.013,5)
 box(yellow,alpha,.119,-950,.39,.012,1916)
 const all=[40,...exits,-1940]
 for(const z of all){
  const pad=z>0||z< -1900
  box(0x6f787b,alpha/2,.028,z,alpha,.081,28)
  if(pad)box(0x616b76,0,.03,z>0?26:-1926,52,.08,54)
  box(yellow,alpha/2,.128,z,alpha-64,.014,.38)
  for(const side of z>=-60?[-1]:z<=-1830?[1]:[-1,1]){
   corner(0,z,side>0?0:Math.PI,side)
   corner(alpha,z,Math.PI/2,side)
  }
  box(0x6f787b,(alpha+bravo)/2,.032,z,bravo-alpha+6,.078,31)
  box(yellow,(alpha+bravo)/2,.135,z,bravo-alpha,.013,.37)
  for(const side of z>=-60?[-1]:z<=-1830?[1]:[-1,1]){
   corner(bravo,z,Math.PI/2,side)
   corner(alpha,z,-Math.PI/2,-side)
  }
  if(pad)continue
  // Direction signs, facing traffic arriving from either end of Bravo.
  const board=document.createElement('canvas');board.width=384;board.height=96
  const ctx=board.getContext('2d')
  ctx.fillStyle='#191e21';ctx.fillRect(0,0,384,96)
  ctx.fillStyle='#ffca36';ctx.fillRect(83,5,296,86)
  ctx.font='bold 66px Cabinet Grotesk';ctx.fillText('B',16,71)
  ctx.fillStyle='#191e21';ctx.fillText('A'+(exits.indexOf(z)+1)+'  09-27',92,71)
  const map=new T.CanvasTexture(board);map.colorSpace=T.SRGBColorSpace
  for(const side of [-1,1]){
   const sign=mesh(new T.PlaneGeometry(6.4,1.6),0xffffff,bravo-20,1.08,z+side*42)
   if(side===-1)sign.rotation.y=Math.PI
   sign.material.map=map
   box(0x29323b,bravo-20,.22,z+side*42,6.4,.42,.41)
  }
  // The solid pair faces aircraft waiting for runway clearance.
  box(0x353944,holdX,.148,z,3.6,.014,25)
  for(const x of [.4,1.15])box(yellow,holdX+x,.162,z,.32,.01,25)
  for(const x of [-.4,-1.15])for(let j=-5;j<=5;j++)box(yellow,holdX+x,.162,z+2.3*j,.32,.01,1.25)
  for(const sign of [-1,1]){
   box(0x353d43,holdX,.53,z+15*sign,1.1,1.05,2.65)
   box(0xf9b42e,holdX+.57,.69,z+15*sign,.1,.53,2.28)
  }
 }
 for(const {id,z} of stands){
  for(const side of [-1,1])corner(bravo,z,side>0?0:Math.PI,side)
  box(yellow,(bravo+noseLine)/2,.139,z,noseLine-bravo,.014,.38)
  box(0xedca48,noseLine,.153,z,.52,.015,10)
  for(let side of [-1,1]){
   box(0xf0f2e9,305,.125,z+side*48,94,.014,.38)
   box(0xd85b4f,305,.125,z+side*49,94,.015,.68)
  }
  box(0xedeeeb,258,.135,z,.27,.015,96)
  const c=document.createElement('canvas');c.width=256;c.height=128
  const ctx=c.getContext('2d')
  ctx.fillStyle='#f5c03f';ctx.fillRect(0,0,256,128)
  ctx.fillStyle='#1c2630';ctx.font='bold 100px Cabinet Grotesk';ctx.textAlign='center';ctx.fillText('A'+id,128,100)
  const mat=new T.CanvasTexture(c);mat.colorSpace=T.SRGBColorSpace
  const tag=mesh(new T.PlaneGeometry(8,4),0xffffff,248,.17,z+6)
  tag.rotation.x=-Math.PI/2;tag.rotateZ(-Math.PI/2);tag.material.map=mat
  const board=mesh(new T.PlaneGeometry(6,3),0xffffff,379,11,z)
  board.rotation.y=-Math.PI/2;board.material.map=mat
 }
 for(let z=-8;z>=-1908;z-=30){
  if(all.every(j=>Math.abs(z-j)>35)){
   for(let side of [-1,1])if(side<0||z> -385||z< -1440)box(0x398af4,alpha+14*side,.27,z,.38,.42,.38)
  }
 }
}
