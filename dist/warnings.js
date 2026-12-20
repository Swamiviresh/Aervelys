import {alerts} from './radio/alerts.js'
import {rad,wrap} from './flight.js'
import {altitude} from './routes.js'
import {gearWarning} from './landing.js'

// Game envelopes in metres and seconds. Sample the flight path, not camera pitch.
// A single priority channel prevents delayed height calls after an urgent warning.
const labels={stall:'STALL',bank:'BANK ANGLE',gear:'TOO LOW · GEAR',speed:'OVERSPEED',
 sink:'SINK RATE',glide:'GLIDE SLOPE',pull:'PULL UP',terrain:'TERRAIN AHEAD · PULL UP',
 low:'TOO LOW · TERRAIN',dont:'DON’T SINK',short:'RUNWAY TOO SHORT',minimums:'MINIMUMS',
 above:'100 ABOVE',retard:'RETARD'}
const heights=[[500,'500'],[300,'above'],[200,'200'],[100,'100'],[50,'50'],[40,'40'],[30,'30'],[20,'20'],[10,'10']]
export function warningSystem(surface){
 let previous,peak,armed,cleared,next,playing,until,lastSample,projected,departed
 let context,buffer,source,loading
 function silence(){
  if(source){source.stop();source=null}
 }
 function reset(){
  silence();previous=null;peak=0;armed=new Set();cleared=false;next={}
  playing=null;until=0;lastSample=-1;projected=Infinity;departed=false
 }
 reset()
 function prepare(ctx){
  context=ctx
  if(!buffer&&!loading)loading=fetch(new URL('./radio/alerts.wav',import.meta.url))
   .then(r=>{if(!r.ok)throw Error('Warning audio unavailable');return r.arrayBuffer()})
   .then(b=>ctx.decodeAudioData(b)).then(b=>{buffer=b})
   .catch(()=>{loading=null})
  return loading
 }
 function sound(key){
  if(!buffer||!context)return
  silence()
  const [start,count]=alerts[key]
  const node=source=context.createBufferSource()
  node.buffer=buffer;node.connect(context.destination)
  node.onended=()=>{if(source===node)source=null}
  node.start(0,start/24000,count/24000)
 }
 function check(p,r,mode,t,audible,weather={}){
  if(p.ground){
   if(previous!==null){reset();departed=true}
   else departed=true
   return
  }
  if(t<lastSample+.04)return
  lastSample=t
  const level=surface(p,false),agl=Math.max(0,p.y-level),ft=agl*3.28084
  const left=r.length+p.z,dx=Math.abs(p.x-r.x)
  const final=mode==='arrival'&&left<4500&&left> -1900&&dx<Math.max(32,left*.08)&&Math.abs(wrap(p.heading))<.35
  const climbout=(departed||mode==='cruise'&&-p.z<2600)&&!final&&mode!=='stunt'
  if(agl>240||final)departed=false
  peak=Math.max(peak,p.y)
  const falling=p.vy<-.35
  let event=null
  function offer(key,priority,delay){
   if(!event||event.priority<priority)event={key,priority,delay}
  }
  if(playing&&t>=until)playing=null
  // Re-arm after a real climb, never on small height oscillations in the flare.
  if(!final||left>0&&ft>370)cleared=false
  if(final&&falling){
   for(const [h,key] of heights){
    if(previous!==null&&previous>h&&ft<=h&&!armed.has(key)){
     armed.add(key)
     const minimums=weather.mist||weather.wet>.68
     if(h===300&&!minimums)continue
     offer(h===200&&minimums?'minimums':key,h===200?32:20,0)
    }
   }
   if(previous>20&&ft<=20&&p.spec.jet&&p.throttle>.12)offer('retard',34,0)
   if(left<0&&p.y<46&&!cleared){
    const stopping=p.v*p.v/(2*(p.spec.jet?4.7:5.3))
    if(stopping+Math.max(0,p.y)/Math.max(1,-p.vy)*p.v>1900+left){
     offer('short',78,5)
    }
   }
   if(left>250&&ft>60&&ft<1000&&p.y<altitude(r,left)*.72)offer('glide',46,4)
  }
  for(const [h,key] of heights)if(ft>h+Math.max(24,h*.15))armed.delete(key)
  previous=ft
  const bank=Math.abs(wrap(p.roll))/rad
  if(bank>(ft<150?30:ft<500?40:50))offer('bank',52,3.6)
  if(p.v>p.spec.cruise*1.38)offer('speed',55,4)
  if(gearWarning({...p,y:agl})&&!p.gearDown&&agl<95)offer('gear',68,3.4)
  if(climbout&&ft<700&&peak-p.y>Math.max(4,agl*.09)&&falling)offer('dont',65,3)
  if(falling&&-p.vy>Math.max(5.6,agl*.087+3)&&agl<330)offer('sink',58,2.8)
  if(p.stall)offer('stall',90,2.05)
  const horizontal=Math.sqrt(Math.max(0,p.v*p.v-p.vy*p.vy))
  projected=Infinity
  if(p.y<2400){
   const probe={}
   for(const sec of [.65,1.3,2.1,3,4.2,5.5,7]){
    probe.x=p.x+Math.sin(p.heading)*horizontal*sec
    probe.z=p.z-Math.cos(p.heading)*horizontal*sec
    const high=surface(probe)
    // Exclude only the intended touchdown surface. A ridge or building
    // in front of an aligned aircraft must still trigger a warning.
    if(final&&high<=.1&&Math.abs(probe.x-r.x)<55)continue
    if(high>=p.y+p.vy*sec&&((falling&&!climbout)||high>level+2)){projected=sec;break}
   }
  }
  if(!final&&ft<110&&!climbout&&p.vy<.5)offer('low',60,4)
  if(projected<=7)offer('terrain',84,3.4)
  if(projected<=2.1||falling&&agl< -p.vy*3&&-p.vy>8)offer('pull',100,1.7)
  if(!event||t<(next[event.key]??0)||playing&&playing.priority>=event.priority)return
  playing=event
  until=t+alerts[event.key][1]/24000
  next[event.key]=t+event.delay
  if(event.key==='short')cleared=true
  if(audible)sound(event.key)
  return event.key
 }
 return {prepare,reset,silence,check,get speaking(){return !!source},
  get banner(){return playing&&playing.priority>=45?labels[playing.key]:''}}
}
