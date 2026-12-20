import {clamp,wrap} from './flight.js'

// Coordinates are in metres from the west threshold. The same geometry
// drives both the pavement markings and the guided aircraft.
export const alpha=138,gateX=177,holdX=54
export const exits=[-60,-480,-1100,-1830]
const quarter=Math.PI/2
const length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1])
const heading=(a,b)=>Math.atan2(b[0]-a[0],a[1]-b[1])
const along=(p,h,d)=>[p[0]+Math.sin(h)*d,p[1]-Math.cos(h)*d]

// A constant-radius arc with a short linear steering ramp at each end.
// Integrating the tangent by distance gives a continuous heading and
// zero curvature where the bend joins either straight.
const unit=[],steps=80,ramp=.19
function turnAngle(t){
 const u=Math.min(t,1-t)
 const a=quarter*(u<ramp?u*u/(2*ramp):u-ramp/2)/(1-ramp)
 return t<=.5?a:quarter-a
}
let forward=0,side=0
for(let i=0;i<=steps;i++){
 const t=i/steps
 if(i){
  const theta=turnAngle((i-.5)/steps)
  forward+=Math.cos(theta)/steps;side+=Math.sin(theta)/steps
 }
 unit.push([forward,side,turnAngle(t),quarter*Math.min(1,t/ramp,(1-t)/ramp)/(1-ramp)])
}
export function bend(corner,h,dir,radius){
 const s=Math.sin(h),c=Math.cos(h),scale=radius/forward
 return unit.map(([a,b,angle,k])=>({
  x:corner[0]+(a-forward)*scale*s+dir*b*scale*c,
  z:corner[1]-(a-forward)*scale*c+dir*b*scale*s,
  heading:h+dir*angle,curvature:dir*k/scale
 }))
}

export function taxiProfile(spec){
 const heavy=spec.wheelbase>25
 return {radius:heavy?35:spec.jet?29:20,cruise:heavy?8.2:spec.jet?8.8:7.3,
  accel:heavy?.63:spec.jet?.82:1.05,decel:heavy?.78:spec.jet?.95:1.18,
  lateral:heavy?.61:spec.jet?.76:.94,axle:spec.axle}
}

// Points are the main gear track. Interpolate the speed envelope in v²
// so that the aircraft can brake before a curve or a mandatory stop.
export function makeTrack(points,spec,initialHeading){
 const profile=taxiProfile(spec),nodes=[]
 let distance=0
 function append(x,z,h,curvature,cap){
  const prev=nodes.at(-1)
  if(prev){
   const d=Math.hypot(x-prev.x,z-prev.z)
   if(d<1e-6){prev.limit=Math.min(prev.limit,cap);return}
   distance+=d
   h=prev.heading+wrap(h-prev.heading)
  }
  nodes.push({x,z,heading:h,curvature,distance,limit:cap})
 }
 function line(a,b,h){
  const d=length(a,b),n=Math.max(1,Math.ceil(d/2))
  const delta=nodes.length?0:clamp(wrap(initialHeading-h),-.5,.5)
  const run=Math.min(28,d)
  for(let i=0;i<=n;i++){
   const u=d*i/n,t=Math.min(1,u/Math.max(.01,run))
   const v=along(a,h,u)
   // Fade the residual crosswind crab out as the aircraft rolls forward.
   const deflect=Math.tan(delta),cross=run*deflect*t*(1-t)**2
   const yaw=Math.atan(deflect*(1-t)*(1-3*t))
   append(v[0]+cross*Math.cos(h),v[1]+cross*Math.sin(h),h+yaw,0,profile.cruise)
  }
 }
 let start=points[0]
 for(let j=1;j<points.length-1;j++){
  const a=points[j-1],b=points[j],c=points[j+1]
  const h=heading(a,b),dir=Math.sign(wrap(heading(b,c)-h))
  const radius=Math.min(profile.radius,length(start,b),length(b,c)*(j<points.length-2?.5:1))
  const arc=bend(b,h,dir,radius)
  line(start,[arc[0].x,arc[0].z],h)
  const speed=Math.sqrt(profile.lateral/Math.abs(arc[steps/2].curvature))
  for(const pt of arc)append(pt.x,pt.z,pt.heading,pt.curvature,speed)
  start=[arc.at(-1).x,arc.at(-1).z]
 }
 line(start,points.at(-1),heading(points.at(-2),points.at(-1)))
 const last=nodes.at(-1)
 last.speed2=0
 for(let i=nodes.length-2;i>=0;i--){
  const n=nodes[i],next=nodes[i+1]
  n.speed2=Math.min(n.limit**2,next.speed2+2*profile.decel*(next.distance-n.distance))
 }
 return {nodes,profile,length:distance,distance:0,index:0}
}

export function atDistance(track,d){
 const {nodes}=track
 let i=track.index
 while(i<nodes.length-2&&d>nodes[i+1].distance)i++
 while(i>0&&d<nodes[i].distance)i--
 track.index=i
 const a=nodes[i],b=nodes[i+1]
 const t=clamp((d-a.distance)/(b.distance-a.distance),0,1)
 const mix=key=>a[key]+t*(b[key]-a[key])
 return {x:mix('x'),z:mix('z'),heading:mix('heading'),curvature:mix('curvature'),speed:Math.sqrt(Math.max(0,mix('speed2')))}
}

export function taxi(p,track,brake,dt){
 const {profile}=track
 const previous=p.v
 // Limit next speed so the remaining stopping distance also pays for
 // this step's movement. A wheel brake request overrides the speed plan.
 const remaining=track.length-track.distance
 const b=profile.decel
 const safe=Math.sqrt(Math.max(0,(b*dt*.5)**2+2*b*(remaining-previous*dt*.5)))-b*dt*.5
 const target=brake?0:Math.min(Math.max(0,safe),atDistance(track,track.distance).speed)
 p.v+=clamp(target-p.v,-(brake?2.8:profile.decel*1.15)*dt,profile.accel*dt)
 const travel=(previous+p.v)*dt*.5
 track.distance=Math.min(track.length,track.distance+travel)
 if((!brake&&remaining<=previous*dt&&safe<=0)||track.length-track.distance<1e-9)track.distance=track.length
 const pose=atDistance(track,track.distance)
 p.heading=pose.heading
 p.x=pose.x+profile.axle*Math.sin(p.heading)
 p.z=pose.z-profile.axle*Math.cos(p.heading)
 p.steer=Math.atan(p.spec.wheelbase*pose.curvature)
 p.throttle=brake||p.v<previous-.001?0:Math.min(.24,.035+.015*p.v+Math.max(0,p.v-previous)/dt*.066)
 if(track.distance===track.length){
  p.v=p.throttle=p.steer=0
  return true
 }
 return false
}
