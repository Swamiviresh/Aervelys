import assert from 'node:assert/strict'
import {apronTraffic} from '../dist/apron-traffic.js'
import {occupied} from '../dist/traffic.js'
import {plan} from '../dist/routes.js'
import {stands,atStand,pushTrack,pushStep} from '../dist/operations.js'
import {spawn} from '../dist/flight.js'

let cases=0,min=Infinity
const times=[0,65,210,240,285,1800]
if(process.argv.includes('--all'))times.push(...Array.from({length:35},(_,i)=>i*10).filter(t=>!times.includes(t)))
for(const sign of [1,-1])for(const stand of stands)for(const wait of times){
 const r=sign===1?plan(1,2):plan(2,1)
 r.stand=stand.id
 const sim=apronTraffic(r,'gate',false,((wait+stand.id*13)%100)/100),p=spawn(true,5)
 atStand(p,r)
 const path=pushTrack(p,r),dt=.1,states=new Set()
 const start=sim.list()
 assert.equal(start.length,11)
 assert.ok(start.every(a=>Math.hypot(p.x-a.x,p.z-a.z)>60))
 let mode='gate',changed=0,cleared=false,release=null
 for(let i=0;i<((wait===1800?wait:wait+550)/dt);i++){
  const t=i*dt
  if(mode==='gate'&&t>=wait&&release===null&&!sim.pushBlocker())release=t+8
  if(release!==null&&t>=release&&mode==='gate')mode='push'
  if(mode==='push'&&pushStep(p,path,false,dt)){mode='ready';changed=t}
  if(mode==='ready'&&t>changed+7&&!sim.taxiBlocker())mode='taxiOut'
  if(mode==='taxiOut'){
   const e=sign===1?-60:-70
   if(p.z<e)p.z=Math.min(e,p.z+dt*7)
   else p.x=sign*Math.max(94,p.x*sign-dt*6)
  }
  const list=sim.step(dt,p,mode)
  assert.ok(list.filter(a=>a.blocking).length<=1,'overlapping runway reservations')
  for(const a of list){
   states.add(a.state)
   assert.ok(Number.isFinite(a.x+a.z+a.y+a.heading+a.pitch+a.gear))
   const d=Math.hypot(p.x-a.x,p.z-a.z,a.y)
   if(d<47)throw Error(JSON.stringify([sign,stand.id,wait,t,mode,'pilot',d,p.x,p.z,a]))
   for(const b of list)if(a.slot<b.slot){
    const distance=Math.hypot(a.x-b.x,a.z-b.z,a.y-b.y)
    min=Math.min(min,distance)
    if(distance<40)throw Error(JSON.stringify([sign,stand.id,wait,t,mode,distance,a,b]))
   }
  }
  if(p.x*sign===94&&!occupied(list)){cleared=true;break}
 }
 if(wait===1800){
  for(const type of ['taxi','holding','approach','rollout','vacating','parked','lineup','roll','away','push'])assert.ok(states.has(type),[sign,stand.id,type].join())
 }else assert.ok(cleared)
 cases++
}
for(const sign of [1,-1])for(const phase of ['departure','arrival'])for(const load of [0,.31,.32,.6,.99]){
 const r=plan(1,1,sign),p=spawn(phase==='departure',5)
 const sim=apronTraffic(r,phase,false,load)
 assert.equal(occupied(sim.list()),phase==='departure'||load>=.32)
 for(let j=0;j<600;j++){
  const c=sim.step(.1,p,phase)
  if(j>=365)assert.ok(!occupied(c))
 }
}
console.log(cases,'stand, queue and departure tests passed. Minimum AI centre spacing',min.toFixed(1),'m.')
