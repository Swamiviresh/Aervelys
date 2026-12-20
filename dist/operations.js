import {makeTrack,atDistance,exits,alpha,holdX} from './ground.js'
import {clamp,wrap} from './flight.js'

export const bravo=218, noseLine=344
export const stands=Array.from({length:8},(_,i)=>({id:i+1,z:-480-i*124,bridge:i<6}))
export const stand=r=>stands[(r.stand||4)-1]
export function worldPoint(r,x,z,inbound=false){
 return [x*r.sign+(inbound?r.x:0),(r.sign>0?z:-1900-z)-(inbound?r.length:0)]
}
export function airportPoint(r,p,inbound=false){
 const dz=p.z+(inbound?r.length:0)
 return {x:(p.x-(inbound?r.x:0))*r.sign,z:r.sign>0?dz:-1900-dz}
}
export function atStand(p,r){
 const s=stand(r)
 ;[p.x,p.z]=worldPoint(r,noseLine-p.spec.nose,s.z)
 p.heading=r.sign*Math.PI/2
 p.power=0
}
export function dockable(p,r){
 const a=airportPoint(r,p,true)
 return Math.abs(a.x+p.spec.nose-noseLine)<7&&Math.abs(a.z-stand(r).z)<6&&
   Math.abs(wrap(p.heading-r.sign*Math.PI/2))<.32&&p.v<.35
}
export function pushTrack(p,r){
 const x=bravo*r.sign
 const path=makeTrack([[p.x-r.sign*p.spec.axle,p.z],[x,p.z],[x,p.z-55]],p.spec,p.heading+Math.PI)
 path.speed=0
 return path
}
// Tow by the nose gear. The main gear rolls backwards along the curved path.
export function pushStep(p,path,brake,dt){
 const target=brake?0:Math.min(2.45,Math.sqrt(Math.max(0,1.25*(path.length-path.distance))))
 path.speed+=clamp(target-path.speed,-dt*(brake?1.3:.65),dt*.48)
 path.distance=Math.min(path.length,path.distance+path.speed*dt)
 const node=atDistance(path,path.distance)
 p.heading=wrap(node.heading+Math.PI)
 p.x=node.x+p.spec.axle*Math.sin(p.heading)
 p.z=node.z-p.spec.axle*Math.cos(p.heading)
 p.steer=-Math.atan(p.spec.wheelbase*node.curvature)
 p.v=path.speed
 if(path.distance>=path.length-.005){p.v=p.steer=0;return true}
 return false
}
export const entry=r=>r.sign>0?exits[0]:exits.at(-1)
export const holding=(r,a)=>a.x>=holdX-4&&a.x<=holdX+50&&Math.abs(a.z-entry(r))<25
export const aligned=p=>Math.abs(p.x)<17&&p.z<25&&p.z> -400&&Math.abs(wrap(p.heading))<.24
export function pavement({x,z}){
 if(z>65||z< -1965||x< -27||x>376)return false
 return Math.abs(x)<27||Math.abs(x-alpha)<16||Math.abs(x-bravo)<17||
   (x>alpha&&z< -388&&z> -1440)||[40,...exits,-1940].some(t=>Math.abs(z-t)<17&&x<bravo+15)
}
export function taxiGuide(p,r,mode){
 const inbound=mode==='taxiIn'||mode==='landing',a=airportPoint(r,p,inbound),s=stand(r)
 if(!inbound){
  const e=entry(r)
  if(mode==='lineup')return [[bravo,e],[0,e],[0,e-250*r.sign]]
  return [[bravo,s.z-55*r.sign],[bravo,e],[holdX+p.spec.nose+3,e]]
 }
 const candidates=[...exits,r.sign>0?-1940:40].sort((x,y)=>(y-x)*r.sign)
 const z=candidates.find(z=>(a.z-z)*r.sign>(a.x<12&&Math.cos(p.heading)>.8?Math.min(32,p.spec.wheelbase+6):-28))??candidates.at(-1)
 return [[0,z],[bravo,z],[bravo,s.z],[noseLine,s.z]]
}
