import {leftCircuit} from './circuit.js'
import {clamp,wrap} from './flight.js'

// Timing estimates for this simulator's taxi curves, climb and runway exits.
const lineAndRoll=93,arrivalSpacing=58
export const arrivalETA=a=>(a.z+130)/Math.max(30,a.v)
export const priority=(base,misses,wait)=>base+Math.min(6,2*misses)+Math.min(6,Math.floor(wait/40))

// Only the leader on Alpha can enter the turn. A higher priority aircraft
// cannot pass through a jet in front of it or revoke an issued clearance.
export function selectMovement(queue,final,player){
 const eta=final?arrivalETA(final):Infinity
 const lead=queue[0]
 if(!lead||player.protected||player.nearTurn)return
 if(player.merge&&player.rank>=lead.rank)return
 if(player.eta<lineAndRoll+12||eta<lineAndRoll+12)return
 if(final&&eta<lineAndRoll+35&&final.rank>lead.rank)return
 return lead
}
export function goAround(a,sign){
 // Fly the same offshore fixes as the pilot, in runway-local coordinates.
 const path=leftCircuit({x:0,length:0})
 for(const f of path.points)f.x*=sign
 a.path=path;a.state='goAround';a.cleared=false;a.bank=0
}
export function flyCircuit(a,dt){
 const c=a.path
 let f=c.points[c.index]
 while(c.index<c.points.length-1&&Math.hypot(f.x-a.x,f.z-a.z)<210)f=c.points[++c.index]
 const target=Math.atan2(f.x-a.x,a.z-f.z)
 const turn=clamp(wrap(target-a.heading),-.052*dt,.052*dt)
 a.heading+=turn
 a.bank+=clamp(Math.atan(a.v*turn/(dt*9.81))-a.bank,-dt,dt)
 a.v+=clamp((f.leg==='Final'||f.leg==='Intercept'?66:78)-a.v,-dt,dt*1.6)
 a.vy+=clamp(clamp((f.h-a.y)/10,-5.5,10)-a.vy,-dt*3,dt*3)
 a.pitch=Math.atan2(a.vy,a.v)+.035
 a.gear=clamp(a.gear+(a.y<50||['Base','Intercept','Final'].includes(f.leg)?1:-1)*dt/7,0,1)
 a.throttle=a.vy>0?.9:.32
 a.x+=Math.sin(a.heading)*a.v*dt;a.z-=Math.cos(a.heading)*a.v*dt;a.y+=a.vy*dt
 if(f.leg==='Final'&&Math.abs(a.x)<100&&a.z<3700){
  a.state='approach';a.path=null;a.heading=a.bank=0
 }
}
export function resolveFinal(a,player,busy){
 const eta=arrivalETA(a)
 if(eta>arrivalSpacing)return
 if(busy||player.onRunway)return eta<=16?'miss':'wait'
 if(a.cleared)return 'clear'
 if(player.eta<Infinity&&Math.abs(eta-player.eta)<arrivalSpacing){
  if(player.committed||player.eta<eta||player.rank>a.rank&&eta>20)return 'miss'
 }
 return 'clear'
}
