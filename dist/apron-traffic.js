// Local axes are forward (-z) and towards the terminal (+x).
// Mirror the surface layout at runway 27, then apply the sector offset.
import {alpha,makeTrack,taxi} from './ground.js'
import {bravo,stand,stands} from './operations.js'
import {fleet} from './fleet.js'
import {flightBoard} from './dispatch.js'
import {priority,selectMovement,resolveFinal,goAround,flyCircuit} from './sequencer.js'
import {ports} from './routes.js'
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
const blocking=a=>a.state==='lineup'||a.state==='linedUp'||a.state==='roll'||a.state==='rollout'||
 a.state==='approach'&&a.cleared||a.state==='vacating'&&a.x<58
const active=a=>a.state!=='parked'&&a.state!=='gone'&&a.state!=='away'

export function apronTraffic(r,phase,inbound=false,load=Math.random(),board=flightBoard(),epoch=0){
 const airport=ports[inbound?r.to:r.from].code
 const field=airport+' · RWY '+r.rwy
 const strip=a=>board.file(airport+'/'+a.id,a.id,field+' · '+a.plan,a.base)
 const issue=(a,text)=>board.issue(strip(a),epoch+elapsed,text)
 function assign(a,plan,base){
  a.strip=null;a.plan=plan;a.base=a.rank=base;a.since=elapsed;a.cleared=false
  a.lastState=null;a.yielding=false
 }
 function report(a){
  const f=a.strip??=strip(a)
  if(a.lastState!==a.state){a.lastState=a.state;a.since=elapsed;f.route=field+' · '+a.plan}
  a.rank=priority(a.base,f.misses,['holding','taxi'].includes(a.state)?elapsed-a.since:0)
  f.priority=a.rank
  board.track(f,a,epoch+elapsed)
 }

 const sign=r.sign,e=sign>0?-60:-70,exit=sign>0?-1100:-1420
 const originX=inbound?r.x:0,originZ=inbound?-r.length:0
 const selected=stand(r)
 const others=stands.filter(s=>s.id!==selected.id).map(s=>sign===1?s.z:-1900-s.z).sort((a,b)=>b-a)
 const jets=[]
 let serial=0,elapsed=0
 function add(...args){
  const a=jet(jets.length,...args)
  assign(a,'Stand',1);jets.push(a);return a
 }
 // Reserve a stand for optional crossing traffic on Bravo, then reserve
 // the remaining arrival stands before filling parked slots.
 const standZ=sign>0?selected.z:-1900-selected.z
 const rampGate=phase==='gate'?others.splice(Math.max(0,others.findLastIndex(z=>z>standZ)),1)[0]:null
 const gateA=others.at(-1),gateB=others.at(-2)
 // A close predecessor, a follower or an open approach. The physical
 // aircraft flies the slot, including the exit and any second circuit.
 const ahead=phase==='arrival'&&load>=.8&&load<.94
 const early=phase==='arrival'&&(load<.32||ahead)
 const remaining=phase==='gate'?98:early?48:phase==='departure'?60+load*114:82+load*250
 const first=add('NB42',0,exit+remaining,0,9)
 assign(first,'Arrival via Alpha',4)
 function vacate(a,gate){
  a.gate=gate
  const turns=gate===exit?[]:[[alpha,exit],[alpha,gate]]
  taxiTo(a,[[0,a.z+spec.axle],[0,exit],...turns,[pad-spec.axle,gate]],'vacating')
 }
 if(remaining>98){
  Object.assign(first,{state:'rollout',gate:gateA,v:Math.sqrt(81+5.8*(remaining-95))})
 }else vacate(first,gateA)
 // Vary the preceding flight's actual progress at handoff. Never
 // advance an occupied runway just because the user is on final.
 if(early)for(let i=0;i<600;i++)taxi(first,first.track,false,.05)
 function outbound(a){
  assign(a,'Alpha to departure',2+Math.floor((load*13+a.slot*1.7)%3))
  // Keep the departure queue on Alpha, clear of the player's Bravo turn.
  taxiTo(a,[[alpha,a.z-spec.axle],[alpha,e-91-spec.axle]],'taxi')
 }
 outbound(add('AS64',alpha,e-156,Math.PI,6))
 outbound(add('VL15',alpha,e-365,Math.PI,7))
 outbound(add('KS83',alpha,e-578,Math.PI,6))
 outbound(add('VA36',alpha,e-773,Math.PI,7))
 for(const z of others.slice(0,-2))add('GT'+(31+serial++),pad,z,half)
 let ramp
 if(rampGate!==null&&load>=.6){
  const dir=Math.sign(rampGate-standZ)
  ramp=add('AR29',bravo,standZ-dir*(99+load*91),dir>0?Math.PI:0,7)
  assign(ramp,'Bravo to stand',3)
  ramp.gate=rampGate
  taxiTo(ramp,[[bravo,ramp.z-dir*spec.axle],[bravo,rampGate],[pad-spec.axle,rampGate]],'inbound')
 }
 if(rampGate!==null&&!ramp)add('GT'+(31+serial++),pad,rampGate,half)
 function arrive(reuse,gate=gateB,distance=4400){
  const a=reuse??add('SK28',0,distance,0,66)
  if(reuse)Object.assign(a,jet(a.slot,'SK'+(31+serial++),0,distance,0,66))
  assign(a,'Final to stand A'+(stands.find(s=>Math.abs((sign>0?s.z:-1900-s.z)-gate)<1)?.id||''),ahead?6:4)
  Object.assign(a,{y:(a.z+130)*.052,vy:-3.44,pitch:.036,state:'approach',gate,throttle:.27})
  return a
 }
 // Slots vary independently of the player's taxi speed.
 if(phase==='gate')arrive(null,gateB,load<.28?2420:load<.6?10500:13500+(load-.6)*8500)
 if(phase==='arrival'&&load>.12){
  const follow=arrive(null,gateB,ahead?1500:6600+load*2600)
  follow.cleared=ahead
 }
 for(const a of jets){
  report(a)
  if(a.cleared)issue(a,'Cleared to land, runway '+r.rwy)
 }
 let playerMisses=0,wasMissed=false,turnSince=null
 let nextInbound=210+load*45

 function pushBlocker(){
  if(ramp?.state==='inbound'&&Math.sign(rampGate-standZ)*(ramp.z-standZ)<79)return ramp.id
  return jets.find(a=>a.x>152&&a.x<290&&Math.abs(a.z-standZ+27)<96&&
   (a.state==='vacating'||a.state==='push'))?.id
 }
 // Alpha parallels Bravo. Hold for traffic in the Bravo corridor only.
 function taxiBlocker(p){
  const z=p.z-originZ
  return jets.find(a=>['inbound','vacating','push'].includes(a.state)&&
   Math.abs(a.x-bravo)<50&&a.z>z-24&&a.z<z+100&&!a.yielding)?.id||''
 }
 function departureBlocker(){
  // Only a preceding departure still in the initial climb delays a roll.
  return jets.find(a=>a.state==='away'&&a.z> -3000&&a.y<150)?.id||''
 }
 function turnBlocker(){
  return jets.find(a=>a.state==='lineup'&&a.x>60)?.id||''
 }
 function request(a){
  taxiTo(a,[[alpha,a.z-spec.axle],[alpha,e],[0,e],[0,e-47+spec.axle]],'lineup')
 }
 function move(a,dt,user){
  if(a.state==='parked'||a.state==='gone')return
  if(a.state==='goAround'){
   const previous=a.path.points[a.path.index].leg
   flyCircuit(a,dt)
   const leg=a.path?.points[a.path.index].leg
   if(leg&&leg!==previous)issue(a,'Fly '+leg.toLowerCase()+' leg')
   return
  }
  if(a.state==='approach'){
   a.z-=dt*a.v
   a.x*=Math.exp(-dt*.25)
   a.vy=-a.v*.052
   a.y+=clamp(Math.max(0,(a.z+130)*.052)-a.y,-dt*5,dt*3)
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
   if(a.y>40&&a.state==='roll'){
    a.state='away'
   }
   if(a.z< -10500)a.state='gone'
  }else if(a.state==='linedUp'){
   if(!departureBlocker()&&elapsed-a.since>=2)a.state='roll'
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
    if(a.state==='vacating'||a.state==='inbound'){a.state='parked';a.throttle=0;a.readyAt=elapsed+100}
    else if(a.state==='lineup')a.state='linedUp'
    else a.state='holding'
   }
  }
 }
 function list(){
  return jets.filter(a=>a.state!=='gone').map(a=>({
   id:a.id,priority:a.rank,bank:sign*(a.bank||0),slot:a.slot,surfaceJet:true,state:a.state,blocking:blocking(a),
   x:originX+sign*a.x,z:originZ+a.z,y:a.y,vy:a.vy,v:a.v,heading:sign*a.heading,
   release:a.state==='restart'?elapsed+8-a.readyAt:0,
   pitch:a.pitch,gear:a.gear,steer:sign*a.steer,throttle:a.throttle,
   stopped:a.yielding||a.state==='holding'||a.state==='linedUp',parked:a.state==='parked'
  }))
 }
 function step(dt,p,mode,committed=false){
  elapsed+=dt
  const u={x:(p.x-originX)*sign,z:p.z-originZ,y:p.y}
  const missed=!!p.circuit
  if(missed&&!wasMissed)playerMisses++
  wasMissed=missed
  const apron=['gate','connect','push','release','secure','disconnect','ready','taxiOut','holdTurn'].includes(mode)
  const turn=mode==='taxiOut'&&u.z>=e-Math.max(110,85+p.v*p.v/8)
  turnSince=turn?turnSince??elapsed:null
  const onRunway=u.y<28&&Math.abs(u.x)<65&&u.z> -2100&&u.z<60
  const final=mode==='arrival'&&!missed&&u.z>0&&Math.abs(u.x)<Math.max(160,u.z*.23)&&Math.cos(p.heading)>.85
  const eta=final?(u.z+130)/Math.max(30,p.v):Infinity
  const rank=priority(final?5:3,playerMisses,turn?elapsed-turnSince:0)
  // In the merge zone a waiting departure can get the next slot only
  // while Bravo still has room to brake before the turn.
  const merge=mode==='taxiOut'&&u.x>183&&e-u.z<Math.max(180,p.v*22)
  const player={onRunway,eta,rank,committed,merge,nearTurn:turn||mode==='holdTurn',
   protected:onRunway||['lineup','departure','landing','impact'].includes(mode)||
    mode==='taxiIn'&&u.x<90||mode==='cruise'&&u.y<150&&u.z> -3000||
    mode==='arrival'&&(!missed||u.y<175||u.z>0&&u.z<7000&&Math.abs(u.x)<1800)}
  const pilot=board.records.get('player')
  if(pilot)pilot.priority=rank
  for(const a of jets){
   if(a.state==='approach'){
    const busy=jets.some(b=>b!==a&&blocking(b))
    const action=resolveFinal(a,player,busy)
    if(action==='miss'){
     goAround(a,sign)
     issue(a,'Go around, runway '+r.rwy+' · '+(busy?'traffic ahead':'give way to Aervelys 21'))
    }else if(action==='clear'&&!a.cleared){
     a.cleared=true
     issue(a,'Cleared to land, runway '+r.rwy)
    }
   }
   move(a,dt,u)
   report(a)
  }
  const inboundJet=jets.find(a=>a.state==='approach')
  // A released approach, a runway occupant or a crossing turn owns its slot.
  if(!jets.some(blocking)){
   const queue=jets.filter(a=>a.state==='holding').sort((a,b)=>b.rank-a.rank||a.since-b.since)
   const next=selectMovement(queue,inboundJet,player)
   if(next){request(next);report(next)}
  }
  if(player.protected||player.nearTurn)return list()
  // Reuse an arrival after turnaround. Reverse out, stop on the apron
  // and change direction before joining the queue on Alpha.
  if(apron&&!jets.some(a=>['taxi','holding','push','restart','vacating','approach','rollout'].includes(a.state))){
   const a=jets.filter(j=>j.gate&&j.state==='parked'&&elapsed>j.readyAt&&
    Math.abs(j.z-u.z)>105&&(mode==='gate'||u.z>j.z+80||u.z<j.z-650)&&
    !jets.some(b=>b!==j&&b.state!=='gone'&&Math.abs(b.z-j.z)<92&&b.x>80)).sort((a,b)=>a.readyAt-b.readyAt)[0]
   if(a){
    board.track(a.strip,a,epoch+elapsed,'turnaround')
    a.id='AX'+(72+serial++)
    assign(a,'Push to Alpha',2)
    a.state='push';report(a)
    a.track=makeTrack([[a.x+spec.axle,a.z],[alpha,a.z],[alpha,a.z-46]],{...spec,axle:-spec.axle},-half)
   }
  }
  // Keep the field moving during long taxis and missed approaches. A
  // returned jet keeps its original callsign and reserved stand.
  if(elapsed>nextInbound&&!jets.some(a=>['approach','goAround','rollout','push','restart'].includes(a.state))){
   const free=[gateA,gateB].find(z=>!jets.some(a=>a.state!=='gone'&&a.gate===z&&['parked','vacating','inbound'].includes(a.state)))
   const slot=jets.find(a=>a.state==='gone')
   if(slot&&free!==undefined){
    report(arrive(slot,free,5600+load*2500))
    nextInbound=elapsed+185
   }
  }
  return list()
 }
 return {step,list,board,pushBlocker,taxiBlocker,turnBlocker,departureBlocker}
}
