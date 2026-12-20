// Local axes are forward (-z) and towards the terminal (+x).
// Mirror the surface layout at runway 27, then apply the sector offset.
import {alpha,makeTrack,taxi} from './ground.js'
import {stand,stands} from './operations.js'
import {fleet} from './fleet.js'
import {clamp} from './flight.js'

const half=Math.PI/2
const spec={...fleet[3],wheelbase:16.23,axle:2.8}
const pad=325
const taxiTo=(a,points,state)=>{
 a.track=makeTrack(points,spec,a.heading)
 a.state=state
}
function jet(slot,id,x,z,heading,v=0){
 return {slot,id,x,z,heading,v,spec,y:0,vy:0,gear:1,steer:0,pitch:0,throttle:.06,state:'parked',yielding:false}
}
const landing=a=>a.state==='approach'||a.state==='rollout'
const blocking=a=>a.state==='lineup'||a.state==='roll'||a.state==='rollout'||
 a.state==='approach'&&a.z<320||a.state==='vacating'&&a.x<58
const active=a=>a.state!=='parked'&&a.state!=='gone'&&a.state!=='away'

export function apronTraffic(r,phase,inbound=false){
 const sign=r.sign,e=sign>0?-60:-70,exit=sign>0?-1100:-1420
 const originX=inbound?r.x:0,originZ=inbound?-r.length:0
 const selected=stand(r)
 const others=stands.filter(s=>s.id!==selected.id).map(s=>sign===1?s.z:-1900-s.z).sort((a,b)=>b-a)
 const jets=[]
 let serial=0,elapsed=0
 function add(...args){const a=jet(jets.length,...args);jets.push(a);return a}
 const gateA=others.at(-1),gateB=others.at(-2)
 const first=add('NB42',0,exit+(phase==='departure'?50:98),0,9)
 function vacate(a,gate){
  a.gate=gate
  const turns=gate===exit?[]:[[alpha,exit],[alpha,gate]]
  taxiTo(a,[[0,a.z+spec.axle],[0,exit],...turns,[pad-spec.axle,gate]],'vacating')
 }
 vacate(first,gateA)
 // On a full route, the preceding arrival is clear by tower handoff.
 if(inbound)for(let i=0;i<680;i++)taxi(first,first.track,false,.05)
 function outbound(a){
  // Keep the departure queue on Alpha, clear of the player's Bravo turn.
  taxiTo(a,[[alpha,a.z-spec.axle],[alpha,e-91-spec.axle]],'taxi')
 }
 outbound(add('AS64',alpha,e-156,Math.PI,6))
 outbound(add('VL15',alpha,e-476,Math.PI,7))
 outbound(add('KS83',alpha,e-754,Math.PI,6))
 for(const z of [others[0],others[2],others[4]])add('GT'+(31+serial++),pad,z,half)
 function arrive(reuse,gate=gateB){
  const a=reuse??add('SK28',0,2400,0,66)
  if(reuse)Object.assign(a,jet(a.slot,'SK'+(31+serial++),0,4400,0,66))
  Object.assign(a,{y:(a.z+130)*.052,vy:-3.44,pitch:.036,state:'approach',gate,throttle:.27})
  return a
 }
 let arrival=phase==='gate'?arrive():null
 function request(a){
  taxiTo(a,[[alpha,a.z-spec.axle],[alpha,e],[0,e],[0,e-47+spec.axle]],'lineup')
 }
 function move(a,dt,user){
  if(a.state==='parked'||a.state==='gone')return
  if(a.state==='approach'){
   a.z-=dt*a.v
   a.y=Math.max(0,(a.z+130)*.052)
   a.pitch=.04+.047*clamp((250-a.z)/370,0,1)
   if(!a.y){a.state='rollout';a.vy=0;a.throttle=0}
  }else if(a.state==='rollout'){
   const limit=Math.sqrt(9**2+2*2.9*Math.max(0,a.z-exit-95))
   a.v=Math.max(9,Math.min(a.v,limit))
   a.z-=dt*a.v
   a.pitch=Math.max(0,a.pitch-.054*dt)
   if(a.z<=exit+95)vacate(a,a.gate)
  }else if(a.state==='roll'||a.state==='away'){
   a.v=Math.min(122,a.v+dt*(a.y?1.3:2.43))
   a.throttle=1
   a.pitch=clamp((a.v-58)*.012,0,.19)
   a.vy=Math.max(0,(a.pitch-.074)*a.v)
   a.y+=dt*a.vy;a.z-=dt*a.v
   a.gear=clamp(1-(a.y-24)/55,0,1)
   if(a.y>40)a.state='away'
   if(a.z< -10500)a.state='gone'
  }else if(a.state==='restart'){
   if(elapsed>=a.readyAt)outbound(a)
  }else if(a.state==='holding'){
   a.throttle=.05
  }else{
   const blocked=other=>{
    const dx=other.x-a.x,dz=other.z-a.z
    const along=dx*Math.sin(a.heading)-dz*Math.cos(a.heading)
    const lateral=Math.abs(dx*Math.cos(a.heading)+dz*Math.sin(a.heading))
    return along>0&&along<63+a.v*1.7&&lateral<39
   }
   let stop=a.state==='taxi'&&jets.some(b=>b!==a&&active(b)&&b.y<12&&blocked(b))
   // Wait on Alpha before crossing a reserved pushback or taxi route.
   if(a.state==='vacating'){
    const crossing=a.x<165&&a.x>73&&user.y<10&&user.x>166&&user.x<285&&
     user.z<a.gate+60&&user.z>a.gate-200
    const leader=jets.some(b=>b!==a&&b.state==='vacating'&&b.track.distance>a.track.distance&&
     Math.hypot(b.x-a.x,b.z-a.z)<58+a.v*1.8)
    if(leader||crossing&&Math.abs(a.z-a.gate)<44)stop=true
   }
   if(user.y<10&&blocked(user)&&a.state!=='lineup')stop=true
   if(a.state==='push'){
    a.v=Math.min(a.v,2.6)
    // Yield on the stand side of Bravo. Once across, keep clearing
    // the intersection instead of braking in front of the player.
    stop=user.y<10&&a.x>274&&user.x<282&&user.z<a.z+65&&user.z>a.z-425
   }
   a.yielding=stop
   const done=taxi(a,a.track,stop,dt)
   if(a.state==='push'){
    a.heading-=Math.PI;a.steer*=-1
    if(done){a.state='restart';a.readyAt=elapsed+8}
    return
   }
   if(done){
    if(a.state==='vacating'){a.state='parked';a.throttle=0;a.readyAt=elapsed+100}
    else if(a.state==='lineup')a.state='roll'
    else a.state='holding'
   }
  }
 }
 function list(){
  return jets.filter(a=>a.state!=='gone').map(a=>({
   id:a.id,slot:a.slot,surfaceJet:true,state:a.state,blocking:blocking(a),
   x:originX+sign*a.x,z:originZ+a.z,y:a.y,vy:a.vy,v:a.v,heading:sign*a.heading,
   release:a.state==='restart'?elapsed+8-a.readyAt:0,
   pitch:a.pitch,gear:a.gear,steer:sign*a.steer,throttle:a.throttle,
   stopped:a.yielding||a.state==='holding',parked:a.state==='parked'
  }))
 }
 function step(dt,p,mode){
  elapsed+=dt
  const u={x:(p.x-originX)*sign,z:p.z-originZ,y:p.y}
  for(const a of jets)move(a,dt,u)
  const releasing=mode==='cruise'||mode==='taxiIn'&&u.x>90||mode==='docking'||mode==='parked'
  const apron=['gate','connect','push','release','secure','disconnect','ready','taxiOut'].includes(mode)
  const priority=apron&&u.z>e-Math.max(345,p.v*36+45)||(!apron&&!releasing)||u.y<15&&u.x<65&&u.z> -1900
  if(priority)return list()
  // Reuse an arrival after turnaround. Reverse out, stop on the apron
  // and change direction before joining the queue on Alpha.
  if(apron&&!jets.some(a=>['taxi','holding','push','restart','vacating','approach','rollout'].includes(a.state))){
   const a=jets.find(j=>j.gate&&j.state==='parked'&&elapsed>j.readyAt&&
    Math.abs(j.z-u.z)>105&&(mode==='gate'||u.z>j.z+80||u.z<j.z-650)&&
    !jets.some(b=>b!==j&&b.state!=='gone'&&Math.abs(b.z-j.z)<92&&b.x>80))
   if(a){
    a.id='AX'+(72+serial++)
    a.state='push'
    a.track=makeTrack([[a.x+spec.axle,a.z],[alpha,a.z],[alpha,a.z-46]],{...spec,axle:-spec.axle},-half)
   }
  }
  if(!jets.some(a=>blocking(a)||landing(a))){
   const next=jets.find(a=>a.state==='holding')
   if(next)request(next)
   else if(!arrival&&releasing&&elapsed>30&&jets.every(a=>a.state!=='taxi'))arrival=arrive()
   else if(apron&&elapsed>200&&!jets.some(a=>['push','restart','taxi','vacating'].includes(a.state))){
    const free=[gateA,gateB].find(z=>!jets.some(a=>a.state==='parked'&&Math.abs(a.z-z)<1))
    const slot=jets.find(a=>a.state==='gone')
    if(slot&&free!==undefined)arrival=arrive(slot,free)
   }
  }
  return list()
 }
 return {step,list}
}
