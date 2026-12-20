// Airframe reference is at the wing root, with y measured from extended
// wheels. Resolve contact at body stations rather than at the camera.
import {clamp,rad,wrap} from './flight.js'
import {knots} from './fleet.js'
import {pavement} from './operations.js'
const shapes=new WeakMap()
function shape(a){
 if(!shapes.has(a)){
  const [span,y,z]=a.tip??(a.jet?[39.9,.32,14]:a.nose>3?[4.14,-.11,-.46]:[5.72,.93,-.86])
  const tail=a.tail??a.nose,eye=a.eye
  shapes.set(a,[
   ['Belly',0,-eye*.53,0],
   ['Nose',0,-eye*.19,-a.nose*.94],
   ['Tail',0,.04*eye,tail*.82],
   ['Fin',0,a.height??eye*1.7,tail*.79],
   ...[-1,1].map(s=>[s<0?'Left wing':'Right wing',s*span*.95,Math.min(y,span*.075),z*.93])
  ])
 }
 return shapes.get(a)
}
function contact(p,surface){
 const a=p.spec,cr=Math.cos(p.roll),sr=Math.sin(p.roll),cp=Math.cos(p.pitch),sp=Math.sin(p.pitch)
 const ch=Math.cos(p.heading),sh=Math.sin(p.heading),probe={}
 let hit=null
 for(const [part,x,y,z] of shape(a)){
  const side=x*cr+y*sr,h=y*cr-x*sr,aft=h*sp+z*cp
  probe.x=p.x+side*ch-aft*sh;probe.z=p.z+side*sh+aft*ch
  const base=p.y+a.eye+h*cp-z*sp
  const height=surface(probe)
  if(height>=base&&(!hit||height-base>hit.depth)){
   const floor=surface(probe,false)
   hit={part,depth:height-base,x:probe.x,y:Math.max(floor,base),z:probe.z,wall:height>floor+.25,water:floor<=-3.99&&height<=-3.99}
  }
 }
 return hit
}
function horizontal(p){return Math.sqrt(Math.max(0,p.v*p.v-p.vy*p.vy))}

// Classify only after advancing the free-flight equations. This keeps the
// incoming velocity available for the impact and touchdown reports.
export function strike(p,local,surface,traffic){
 const floor=surface(p,false)
 const center={x:p.x,y:floor,z:p.z}
 const other=traffic.find(a=>Math.abs(a.y-p.y)<22&&Math.hypot(a.x-p.x,a.y-p.y,a.z-p.z)<(a.surfaceJet?17+Math.min(p.spec.nose,25):10))
 if(other)return {...center,y:p.y+p.spec.eye,part:other.id||'Traffic',airborne:!p.ground&&p.y>floor+3,reason:'Aircraft collision',solid:true}
 if(p.y<370||p.y-floor<80){
  const hit=contact(p,surface)
  if(hit){
   if(hit.wall)return {...hit,solid:true,reason:'Building strike'}
   if(hit.water)return {...hit,reason:'Water impact'}
   if(hit.part.includes('wing'))return {...hit,reason:'Wing strike'}
   if(hit.part==='Nose'||hit.part==='Tail'||hit.part==='Fin')return {...hit,reason:hit.part+' strike'}
   if(p.gear<1||!p.gearDown)return {...hit,reason:'Belly landing · gear not locked'}
   return {...hit,reason:'Terrain impact'}
  }
 }
 if(p.ground)return null
 const runway=Math.abs(floor)<.05&&Math.abs(local.x)<=26&&local.z<=4&&local.z>=-1904
 const clearance=p.spec.eye*.47*(1-p.gear)
 if(p.y+clearance>floor||p.vy>0&&p.y>=floor-.01)return null
 const wheels={...center,part:'Landing gear'}
 if(floor<=-3.99)return {...wheels,water:true,reason:'Water impact'}
 if(p.gear<1||!p.gearDown)return {...center,part:'Belly',reason:'Belly landing · gear not locked'}
 if(!runway)return {...wheels,reason:p.vy< -9||Math.abs(floor)>.05?'Terrain impact':'Off-airport landing'}
 if(p.vy< -9)return {...wheels,reason:'Landing gear collapse'}
 if(Math.abs(wrap(p.heading))>.55&&p.v>10)return {...wheels,reason:'Sideways touchdown'}
 return {...wheels,landing:true}
}
export function excursion(p,local){
 return {x:p.x,y:p.y,z:p.z,part:local.z< -1900||local.z>0?'Runway end':'Runway edge',reason:'Off runway',excursion:true}
}
export function beginImpact(p,hit,local,wet){
 const v=horizontal(p),sink=Math.max(0,-p.vy)
 const paved=pavement(local)&&!hit.excursion&&Math.abs(hit.y)<.05
 const side=hit.part==='Left wing'?-1:hit.part==='Right wing'?1:Math.abs(p.roll)>.04?Math.sign(p.roll):0
 const severe=!!hit.airborne||Math.cos(p.roll)<0||sink>14||(hit.solid&&v>24)||
  (v>25&&(Math.abs(p.roll)>.65||Math.abs(p.pitch)>.42))
 const collapse=!hit.excursion&&(severe||hit.water||!p.gearDown||p.gear<1||sink>9||
  hit.part.includes('wing')||Math.abs(p.roll)>.25)
 const type=hit.water?'water':paved?'pavement':'soil'
 const report={reason:hit.reason,part:hit.part,speed:knots(p.v),sink:Math.round(sink*196.85),
  bank:Math.round(p.roll/rad),pitch:Math.round(p.pitch/rad),distance:0,type,
  damage:severe?'Structural damage':hit.water?'Ditching':collapse?'Gear / underside damage':hit.excursion?'Runway excursion':'Airframe damage'}
 const state={hit,report,side,severe,collapse,wet,airborne:!!hit.airborne,elapsed:0,rest:0,
  inverted:Math.cos(p.roll)<0,heading:p.heading,travel:p.heading,extension:p.gear,initial:v,
  energy:clamp(sink/16+v*(hit.solid?.022:.004),.07,1),bounce:0,
  spin:side*(severe?.8:.33)*clamp(v/45,0,1),contact:0}
 p.v=v*(hit.airborne?.81:hit.solid?.035:severe?.51:hit.water?.78:1)
 p.throttle=p.power=0;p.steer=0;p.stall=false;p.pitchRate=0;p.ground=!state.airborne
 if(!state.airborne)p.vy=0
 return state
}
export function advanceImpact(c,p,dt,surface,brake=false){
 c.elapsed+=dt
 const {hit,report}=c
 const getFloor=()=>surface(p,false)
 const travel=()=>{
  const ds=dt*p.v
  p.x+=Math.sin(c.travel)*ds;p.z-=Math.cos(c.travel)*ds
  report.distance+=ds
 }
 if(c.airborne){
  p.vy=Math.max(-135,p.vy-9.81*dt)
  p.y+=p.vy*dt;p.roll=wrap(p.roll+dt*(c.side||1)*1.25);p.pitch=Math.max(-1.15,p.pitch-dt*.34)
  p.v*=Math.exp(-.085*dt);travel()
  const h=getFloor()
  if(p.y>h)return false
  c.inverted=Math.cos(p.roll)<0
  p.y=h;p.vy=0;p.ground=true;c.airborne=false;c.elapsed=0;c.contact++
  hit.water=h<=-3.99;hit.solid=false;p.v*=.42
  Object.assign(hit,{x:p.x,y:p.y,z:p.z})
  report.type=hit.water?'water':'soil'
 }
 if(c.hit.solid)p.v=Math.max(0,p.v-dt*12)
 const start=getFloor()
 if(!hit.water&&start<=-3.99){
  hit.water=true;report.type='water';c.collapse=true;c.elapsed=0;c.contact++
  Object.assign(hit,{x:p.x,y:start,z:p.z})
 }
 const wet=hit.water,skid=c.collapse,soil=report.type==='soil'
 const decel=wet?1.8+.016*p.v*p.v:soil?3.4+.0026*p.v*p.v:skid?(5.4-1.25*c.wet)+.0013*p.v*p.v:3.8
 p.v=Math.max(0,p.v-dt*(decel+(brake&&!wet&&!skid?1.8:0)))
 const x=p.x,z=p.z
 travel()
 let ground=getFloor()
 // Stop into steep rising rock or a wall. Don't teleport onto the roof.
 if(ground-start>Math.max(.15,p.v*dt*.68)||surface(p)>ground+p.spec.eye){
  p.x=x;p.z=z;report.distance-=dt*p.v;p.v=0;ground=start
 }
 c.spin*=Math.exp(-1.25*dt)
 p.heading+=c.spin*dt;c.travel+=.24*c.spin*dt
 const strain=clamp(c.elapsed/.58,0,1)
 if(skid&&p.spec.gearTime)p.gear=c.extension*(1-strain)
 // Follow the slope under the remaining fuselage instead of burying the
 // nose in rising terrain or hanging the tail over a downhill slide.
 let pitch=wet?.033:skid?-.025:0
 if(soil&&!wet){
  const half=p.spec.nose*.64,dx=half*Math.sin(p.heading),dz=-half*Math.cos(p.heading)
  const rise=surface({x:p.x+dx,z:p.z+dz},false)-surface({x:p.x-dx,z:p.z-dz},false)
  pitch+=clamp(Math.atan2(rise,2*half),-.65,.65)
 }
 const bank=wet?.02:c.severe?.135:.057
 const roll=skid?(c.inverted?(c.side||1)*(Math.PI-bank):c.side*bank):0
 const k=1-Math.exp(-dt*(wet?2.6:5))
 p.pitch+=(pitch-p.pitch)*k;p.roll+=wrap(roll-p.roll)*k
 const depth=wet?p.spec.eye*(.53+.28*(1-Math.exp(-c.elapsed*.46))):skid?p.spec.eye*.46:0
 const target=ground-depth*strain+(wet?Math.sin(c.elapsed*3.3)*.13:0)
 // A damped suspension response follows the terrain and dissipates the rebound.
 c.bounce+=((target-p.y)*130-17*c.bounce)*dt
 p.y=Math.max(ground-depth-.12,p.y+c.bounce*dt)
 if(p.v<.25){p.v=0;c.rest+=dt}
 return c.rest>(c.severe?2.3:1.5)&&c.elapsed>2.3
}
