import {clamp,wrap} from './flight.js'
import {circuitTarget} from './circuit.js'
// Airport positions in metres east and north of Nova Bay.
export const ports=[
 ['Vela','VELA','120.35',-12,0,.85,.89,.63,'Wind coast'],
 ['Nova Bay','NVBA','118.70',0,0,1,1,1,'Harbour city'],
 ['Koralis','KORA','123.45',14,0,.78,1.09,.29,'Palm coves'],
 ['Glacier Point','GLAC','124.15',-36,16,.86,1.14,1.12,'Alpine observatory'],
 ['Port Sol','PSOL','119.40',-51,16,1.12,.9,.32,'Container harbour'],
 ['Mirage Key','MKEY','122.30',-75,2,.69,.81,.085,'Coral resort'],
 ['Cinder Peak','CIND','126.75',38,-16,.95,1.12,.91,'Summit radio station'],
 ['Solstice','SOLS','121.35',53,-16,.78,.87,.21,'Solar coast'],
 ['Northstar','NSTR','118.25',77,1,1.1,1.07,.72,'Cape lighthouse']
].map(([name,code,freq,e,n,sx,sz,sy,landmark],id)=>({name,code,freq,east:e*1000,north:n*1000,sx,sz,sy,landmark,id}))
export const handoff=4200
export function plan(from,to,signOverride=1,via=0,level=0){
 const a=ports[from],b=ports[to],delta=b.east-a.east,sign=delta?Math.sign(delta):signOverride
 const length=Math.abs(delta),x=(a.north-b.north)*sign
 const r={from,to,sign,length,x,rwy:sign===1?'09':'27',course:sign===1?90:270,
  cruise:0,begin:6600,end:length-6100,distance:0,via,level,fixes:[]}
 if(!length)return r
 const corridor=Math.max(0,r.end-r.begin)
 r.offset=via*sign*Math.min(4800,corridor*.085)
 const short=length<21500
 const ceiling=short?Math.min(980,Math.floor((length-4000)*.075)):Math.min(3960,Math.floor((length-3000)*.087))
 const base=Math.min(ceiling,short?420:x?2460:1320)
 r.cruise=Math.round(base+Math.min(ceiling-base,700)*level/2)
 const profile=s=>Math.max(0,Math.min(r.cruise,Math.max(0,s-600)*.178,328+Math.max(0,r.end-s)*.196,(length-s+200)*.052+Math.max(0,r.end-s)*.145))
 function fix(id,s,phase,h=profile(s)){
  const prev=r.fixes.at(-1),x=track(r,s),start=prev?.s||0
  const hdg=(r.course+Math.atan2(x-(prev?.x||0),s-start)*180/Math.PI+360)%360
  let leg=0,prevX=prev?.x||0
  for(let i=1;i<=48;i++){
   const next=track(r,start+(s-start)*i/48)
   leg+=Math.hypot(next-prevX,(s-start)/48);prevX=next
  }
  r.distance+=leg
  r.fixes.push({id,s,x,hdg,leg,h,phase,distance:r.distance})
 }
 fix(a.code,0,'RWY '+r.rwy,0)
 fix(sign>0?'DELTA':'WESTA',2400,'Climb')
 if(short){
  fix('LUMEN',Math.floor(r.end*.73),'Level')
 }else{
  fix('CIRRA',r.begin,'Climb')
  fix(via>0?'SOLAR':via<0?'POLAR':'VISTA',r.begin+corridor*.29,'En route')
  fix('MARIS',r.begin+corridor*.56,'En route')
  fix('BAYES',r.begin+corridor*.81,'Descent')
 }
 fix('ISLET',r.end,'Arrival',328)
 fix('FIN'+r.rwy,length-handoff,'Final',(.052*(handoff+70)))
 fix(b.code,length,'RWY '+r.rwy,0)
 r.cruise=Math.max(...r.fixes.map(f=>f.h))
 for(let i=1;i<r.fixes.length-2;i++){
  const f=r.fixes[i],dh=f.h-r.fixes[i-1].h
  f.phase=dh>25?'Climb':dh< -25?'Descend':'Level'
 }
 return r
}
export function track(r,s){
 if(!r.x&&!r.offset)return 0
 const t=clamp((s-r.begin)/Math.max(1,r.end-r.begin),0,1)
 return r.x*t*t*(3-2*t)+r.offset*Math.sin(Math.PI*t)**2
}
export function altitude(r,left){
 if(!r.length||left<=handoff)return Math.max(0,(left+70)*.052)
 const s=r.length-left,i=r.fixes.findIndex(f=>f.s>=s)
 if(i<=0)return 0
 const a=r.fixes[i-1],b=r.fixes[i]
 return a.h+(b.h-a.h)*(s-a.s)/(b.s-a.s)
}
export function guidance(p,r){
 const left=r.length+p.z,dx=r.x-p.x
 // Keep the final fix active right up to the tower handoff.
 const next=r.fixes.find(f=>f.s> -p.z+(f.phase==='Final'?0:30)&&f.s>0)??{s:r.length,x:r.x,h:0,id:ports[r.to].code}
 const ahead=left>handoff?Math.min(left,Math.max(400,p.v*7)):left
 const x=left>handoff?track(r,ahead-p.z)-p.x:dx
 const bearing=(r.course+Math.atan2(x,ahead)*180/Math.PI+360)%360
 return {remaining:left,bearing,next,fixNm:Math.hypot(next.x-p.x,next.s+p.z)/1852,alt:Math.round(altitude(r,left)*3.281),nm:Math.hypot(left,dx)/1852}
}
export function climate(preset,start,cycle,t){
 const hour=(start+(cycle?t/30:0))%24
 const day=Math.max(0,Math.min(1,.5+1.65*Math.sin((hour-6)*Math.PI/12)))
 const wet=preset==='Auto'?.5-.5*Math.cos(t*Math.PI/90):preset==='Rain'?1:preset==='Mist'?.48:0
 const wind=wet*(1.65+.6*Math.sin(t*.21)+.3*Math.cos(.56*t))
 return {hour,day,wet,wind,mist:preset==='Mist',label:wet>.68?'Rain':wet>.15?'Mist':'Clear'}
}
// All Asteria runway thresholds are at y=0. Radio handoff is independent of AP.
export const apFloor=400*.3048
export const canEngage=(p,r)=>!p.ground&&p.y>apFloor&&(
 !!p.circuit||r.length+p.z>0&&(r.length+p.z>handoff||Math.cos(p.heading)>.85)
)
export function engage(p,r){
 if(!canEngage(p,r))return false
 p.ap={phase:'Capture',speed:p.v,alt:p.y}
 p.steer=p.pitchTime=p.rollTime=p.pitchRate=0
 return true
}
export function assist(p,r,wx,dt,assigned=null){
 if(!canEngage(p,r))return
 const a=p.spec,ap=p.ap
 const move=(old,next,rate)=>old+clamp(next-old,-rate*dt,rate*dt)
 const left=r.length+p.z,along=-p.z
 p.stall=p.aero=false
 const look=Math.max(280,p.v*6),dx=track(r,along+look)-p.x
 let desired=Math.atan2(dx,look),target=altitude(r,left)
 if(assigned!==null)target=assigned
 let speed=a.cruise,phase='Cruise'
 const final=left<6100
 if(final){
  phase='Localizer'
  speed=a.ref;desired=Math.atan2(r.x-p.x,look)
 }else{
  if(p.y<target-40)phase='Climb'
  else if(p.y>target+40||target<r.cruise)phase='Descent'
  if(Math.abs(dx)>look*.15&&p.y>=target-40)phase='Intercept'
  speed=Math.min(speed,a.ref+Math.max(0,left-5200)*.009)
  if(r.x&&r.length<31000)speed=Math.min(speed,a.ref*1.22)
 }
 if(p.circuit){
  const fix=circuitTarget(p)
  desired=Math.atan2(fix.x-p.x,p.z-fix.z)
  target=fix.h;phase=fix.leg;speed=a.ref*1.06
 }
 ap.phase=phase;ap.speed=speed;ap.alt=target
 p.flaps=!!p.circuit||final
 const wind=Math.asin(clamp(-wx.wind*Math.cos(desired)/Math.max(18,p.v),-.25,.25))
 const err=wrap(desired+wind-p.heading)
 const cmd=clamp(err*.61,-.31,.31)
 const limit=p.circuit?.54:.75
 const bank=clamp(Math.atan(cmd*p.v/9.81),-limit,limit)
 p.roll=wrap(p.roll+clamp(wrap(bank-p.roll)*3,-1.5,1.5)*dt)
 p.heading=wrap(p.heading+9.81*Math.tan(clamp(p.roll,-.78,.78))/Math.max(16,p.v)*dt)
 const slope=p.circuit||assigned!==null?0:(target-altitude(r,left-20))/20
 const feed=-slope*p.v*Math.cos(p.heading)
 const climbLimit=Math.max(5,p.v*.215)
 let vertical=clamp(feed+clamp((target-p.y)*.31,-climbLimit,climbLimit),-climbLimit,climbLimit)
 p.vy=move(p.vy,vertical,Math.max(5,p.v*.12))
 const accel=clamp((speed-p.v)*.4,-2.8,a.power*.56)
 p.throttle=move(p.throttle,clamp((accel+((p.flaps?1.76:1.04)+(a.gearTime?.19*p.gear:0))*(p.v/a.ref)**2+9.81*p.vy/Math.max(20,p.v))/a.power,.08,1),.61)
 p.v+=accel*dt
 const trim=clamp((1/Math.max(.45,(p.v/a.ref)**2)-(p.flaps?.83:.71))/3.25,-.035,.16)
 const attitude=Math.atan2(p.vy,Math.max(20,p.v))+trim
 p.pitch=move(p.pitch,clamp(attitude,-.28,.31),a.wheelbase>25?.076:a.jet?.126:.51)
 const speedH=Math.sqrt(Math.max(0,p.v*p.v-p.vy*p.vy))
 p.x+=Math.sin(p.heading)*speedH*dt;p.z-=Math.cos(p.heading)*speedH*dt;p.y+=p.vy*dt
}
