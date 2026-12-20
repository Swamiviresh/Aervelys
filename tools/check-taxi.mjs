import assert from 'node:assert/strict'
import {fleet} from '../dist/fleet.js'
import {spawn,step,wrap} from '../dist/flight.js'
import {plan,ports} from '../dist/routes.js'
import {islandHeight} from '../dist/terrain.js'
import {atStand,airportPoint,worldPoint,stand,stands,pushTrack,pushStep,bravo,dockable,holding,aligned,entry} from '../dist/operations.js'

let runs=0
for(const port of ports)for(let x=0;x<421;x+=9)for(let z=45;z> -1950;z-=12){
 assert.ok(islandHeight(x,z,port)<.018,port.name+' apron')
}
for(const sign of [1,-1])for(let model=0;model<fleet.length;model++)for(const s of stands){
 const r=sign===1?plan(3,2):plan(2,3)
 r.stand=s.id
 const p=spawn(true,model)
 atStand(p,r)
 const a=airportPoint(r,p)
 assert.equal(a.z,stand(r).z)
 const t=pushTrack(p,r)
 let n=0,done=false
 while(!done&&n++<15000){
  const {x,z,heading}=p
  done=pushStep(p,t,n>600&&n<960,1/60)
  assert.ok(Math.abs(wrap(p.heading-heading))<.006&&Math.hypot(x-p.x,z-p.z)<.05)
  if(n===950)assert.equal(p.v,0)
 }
 assert.ok(done&&Math.abs(p.x-bravo*sign)<.05&&Math.cos(p.heading)<-.999)
 p.power=p.spec.power;p.taxi=true
 const idle=new Set(),initial=p.z
 for(let i=0;i<600;i++)step(p,idle,1/60)
 assert.equal(p.z,initial)
 p.throttle=.145
 for(let i=0;i<650;i++)step(p,idle,1/60)
 assert.ok(p.z>initial+5&&Math.abs(p.x-bravo*sign)<.01)
 const h=p.heading
 for(let i=0;i<60;i++)step(p,new Set(['KeyE']),1/60)
 assert.ok(p.heading>h)
 for(let i=0;i<180;i++)step(p,new Set(['KeyB']),1/60)
 assert.equal(p.v,0)
 assert.ok(holding(r,{x:75,z:entry(r)}))
 assert.ok(aligned({x:7,z:-73,heading:.09}))
 ;[p.x,p.z]=worldPoint(r,344-p.spec.nose,s.z,true)
 p.heading=sign*Math.PI/2;assert.ok(dockable(p,r))
 p.z+=12;assert.ok(!dockable(p,r))
 runs++
}
console.log(runs,'pushbacks, manual taxi and stand checks passed. All nine aprons are level.')
