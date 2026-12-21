import {Quaternion,Euler,Vector3} from './three.module.min.js'
import {fleet} from './fleet.js'
export const rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
export function spawn(ground,model=0){
 const spec=fleet[model],range=spec.jet?3900:3100
 return {spec,power:spec.power,x:0,y:ground?0:(range+70)*.052,z:ground?-65:range,
  v:ground?0:spec.ref,vy:ground?0:-spec.ref*.052,heading:0,pitch:0,roll:0,throttle:ground?0:(spec.gearTime?1.44:1.25)/spec.power,
  pitchRate:0,steer:0,gear:1,gearDown:true,flaps:!ground,ground,stall:false,pitchTime:0,rollTime:0,attitude:new Quaternion(),aero:false}
}
const euler=new Euler(),delta=new Quaternion(),up=new Vector3(0,1,0)
export function pose(p){
 return p.attitude.setFromEuler(euler.set(p.pitch,-p.heading,-p.roll,'YXZ'))
}
// Pitch angular velocity lags elevator commands. A neutral stick damps
// rotation without commanding a return to level flight.
function elevatorRate(p,command,dt){
 const a=p.spec,heavy=a.wheelbase>25
 const authority=a.agile?.68:a.jet?(heavy?.076:.126):(.25+(a.pitch-.25)*clamp((p.pitchTime-.45)*1.7,0,1))
 const tau=a.agile?.16:heavy?.78:a.jet?.4:.07
 p.pitchRate+=(command*authority-p.pitchRate)*(1-Math.exp(-dt/(command?tau:tau*.54)))
 return p.pitchRate
}
function rotate(p,elevator,aileron,rudder,dt){
 const a=p.spec
 p.pitchTime=elevator?p.pitchTime+dt:0
 p.rollTime=aileron?p.rollTime+dt:0
 const pitchRate=elevatorRate(p,elevator,dt)
 const rollRate=aileron*(.83+(a.roll-.83)*clamp((p.rollTime-.22)*3,0,1))
 // Body axes remain continuous through vertical flight.
 const turn=9.81*Math.sin(p.roll)*Math.cos(p.pitch)/Math.max(18,p.v)
 const q=pose(p)
 q.multiply(delta.setFromEuler(euler.set(pitchRate*dt,-rudder*.32*dt,-rollRate*dt,'YXZ')))
 q.premultiply(delta.setFromAxisAngle(up,-turn*dt)).normalize()
 // Preserve the bank/heading branch at very slow crossings of vertical.
 // The default Euler conversion snaps bank to zero near 90 degrees.
 const {x,y,z,w}=q
 p.pitch=Math.asin(clamp(2*(w*x-y*z),-1,1))
 p.heading=-Math.atan2(2*(x*z+w*y),1-2*(x*x+y*y))
 p.roll=-Math.atan2(2*(x*y+w*z),1-2*(x*x+z*z))
 if(!aileron&&Math.abs(p.roll)<.16)p.roll*=Math.exp(-dt*1.8)
 if(!elevator&&Math.abs(p.pitch)<.42&&Math.abs(p.roll)<.75)p.aero=false
 if(p.freestyle||Math.abs(p.pitch)>.48||Math.abs(p.roll)>.86)p.aero=true
}
export function step(p,k,dt,floor=0){
 const a=p.spec,axis=(l,r)=>Number(k.has(l))-Number(k.has(r))
 p.throttle=clamp(p.throttle+dt*.42*(axis('Equal','Minus')||axis('ArrowUp','ArrowDown')||p.stick?.power||0),0,1)
 if(p.power===0)p.throttle=0
 if(p.taxi)p.throttle=Math.min(p.throttle,.31)
 const pitch=axis('KeyS','KeyW')||axis('KeyX','KeyZ')*.16||p.stick?.pitch||0
 const bank=axis('KeyD','KeyA')||p.stick?.roll||0,yaw=axis('KeyE','KeyQ')||p.stick?.yaw||0
 if(p.ground){
  const nose=clamp((p.v/a.rotate-.74)/.26,0,1)
  const rate=elevatorRate(p,pitch*nose,dt)
  p.pitch=clamp(p.pitch+dt*(rate-(pitch&&nose?0:1.6*p.pitch)),0,.19)
  p.roll=0
  const steerLimit=Math.min(.87,Math.atan(2.35*a.wheelbase/Math.max(1,p.v*p.v)))
  const requested=(yaw||bank)*steerLimit
  p.steer=clamp(p.steer+clamp(requested-p.steer,-dt*1.08,dt*1.08),-steerLimit,steerLimit)
  const turn=dt*p.v*Math.tan(p.steer)/a.wheelbase
  // Rotate about the main wheels, retaining their non-slip ground track.
  p.x+=a.axle*(Math.sin(p.heading+turn)-Math.sin(p.heading))
  p.z-=a.axle*(Math.cos(p.heading+turn)-Math.cos(p.heading))
  p.heading+=turn
 }else {p.steer=0;rotate(p,pitch,bank,yaw,dt)}
 const speedRatio=p.v/a.ref
 const taxiDrag=p.taxi?.071*p.v:0
 const drag=((p.flaps?1.76:1.04)+(a.gearTime&&!p.ground?.19*p.gear:0))*speedRatio*speedRatio
 const rolling=p.ground?.3+(k.has('KeyB')||p.stick?.brake?(a.jet?4.4:5):0):9.81*p.vy/Math.max(12,p.v)
 p.v=clamp(p.v+dt*(p.power*p.throttle-drag-rolling-taxiDrag),0,a.cruise*1.8)
 if(p.ground&&p.v>a.rotate&&p.pitch>(a.jet?.118:.085)){p.ground=false;p.vy=a.jet?2.2:1.6}
 if(!p.ground){
  const gamma=Math.asin(clamp(p.vy/Math.max(1,p.v),-1,1))
  const alpha=p.pitch-gamma
  p.stall=p.v<a.ref*(p.flaps?.63:.72)
  if(p.aero){
   const sink=p.stall?10:1.3*(1-Math.cos(p.roll))
   p.vy+=(p.v*Math.sin(p.pitch)-sink-p.vy)*(1-Math.exp(-dt*5))
  }else{
   let lift=9.81*speedRatio**2*clamp((p.flaps?.83:.71)+alpha*3.25,-1.4,1.7)
   if(p.stall)lift*=.48
   p.vy+=dt*(lift*Math.cos(p.roll)-9.81)
  }
  if(p.stall&&!pitch&&p.pitch>-.35&&Math.abs(p.roll)<.7)p.pitch-=dt*.27
  p.vy=clamp(p.vy,-Math.max(12,p.v),p.v)
  p.y+=p.vy*dt
 }
 const speed=p.aero?p.v*Math.cos(p.pitch):Math.sqrt(Math.max(0,p.v*p.v-p.vy*p.vy))
 p.x+=Math.sin(p.heading)*speed*dt;p.z-=Math.cos(p.heading)*speed*dt
 if(!p.ground&&p.y<=floor){p.y=floor;p.ground=true;const impact=p.vy;p.vy=0;return impact}
}
