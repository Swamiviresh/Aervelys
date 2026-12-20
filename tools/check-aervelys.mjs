import assert from 'node:assert/strict'
import {ports,plan,engage,assist} from '../dist/routes.js'
import {fleet} from '../dist/fleet.js'
import {spawn,step} from '../dist/flight.js'
import {islandHeight} from '../dist/terrain.js'
import {readFileSync} from 'node:fs'
import {decodeAirbus} from '../dist/a380.js'
import {airframe} from '../dist/airframes.js'
assert.equal(ports.length,9);assert.equal(fleet.length,21)
const parts=await decodeAirbus(readFileSync(new URL('../dist/a380.bin',import.meta.url)))
assert.equal(parts.length,13)
for(const part of parts){
 const a=part.attributes.position
 assert.ok(a.array.every(Number.isFinite)&&part.index.array.every(i=>i<a.count))
 part.computeBoundingBox()
}
const airbusBox=parts[0].boundingBox
assert.ok(airbusBox.max.x-airbusBox.min.x>79)
for(const leg of parts.slice(1,6))assert.ok(Math.abs(leg.boundingBox.min.y+fleet[5].eye)<.15)
for(let n=2;n<5;n++){
 const model=airframe(n);assert.ok(model.body.children.length>5)
 model.body.traverse(m=>{
  if(m.isMesh)assert.ok(m.geometry.attributes.position.array.every(Number.isFinite))
 })
}
for(let n=0;n<fleet.length;n++)for(const key of ['KeyS','KeyW','KeyD','KeyA']){
 const p=spawn(false,n)
 p.v=p.spec.cruise;p.vy=0;p.throttle=1;p.flaps=false;p.y=13000;p.freestyle=true
 let sum=0,prev=0
 const keys=new Set([key])
 for(let t=0;t<120*90;t++){
  step(p,keys,1/120)
  const matrix=p.attitude
  const angle=key==='KeyS'||key==='KeyW'?2*Math.atan2(matrix.x,matrix.w):2*Math.atan2(matrix.z,matrix.w)
  sum+=Math.atan2(Math.sin(angle-prev),Math.cos(angle-prev))
  prev=angle
  if(Math.abs(sum)>2*Math.PI)break
 }
 assert.ok(Math.abs(sum)>2*Math.PI,'full rotation '+n+' '+key)
}
let count=0
import {handoff,canEngage} from '../dist/routes.js'
import {managedGear,moveGear} from '../dist/landing.js'
for(let model=0;model<fleet.length;model++)for(let from=0;from<9;from++)for(let to=0;to<9;to++)for(const via of (process.argv.includes('--all')&&Math.abs(ports[from].east-ports[to].east)>=21500?[-1,0,1]:[0])){
 const r=plan(from,to,1,via),p=spawn(from!==to,model)
 assert.ok(!engage(p,r))
 if(from===to)continue
 Object.assign(p,{ground:false,v:p.spec.ref*1.22,x:0,z:-1850,y:152,vy:5,pitch:.17})
 assert.ok(engage(p,r))
 const dt=.16,near=ports.map(a=>({a,x:(ports[from].north-a.north)*r.sign,z:-(a.east-ports[from].east)*r.sign+(r.sign<0?-1900:0)}))
 const leg=fleet[model].name+' '+from+' to '+to+' via '+via
 let done=false
 for(let t=0;t<60000;t++){
  const wx={wind:2.2+Math.sin(t*dt)*.6}
  managedGear(p,r);moveGear(p,dt)
  assist(p,r,wx,dt)
  p.x+=dt*wx.wind
  if(t%4===0)for(const {a,x,z} of near){
   if(Math.abs(z-p.z)>8300||Math.abs(x-p.x)>8500)continue
   const floor=islandHeight((p.x-x)*r.sign,(p.z-z)*r.sign,a)
   assert.ok(p.y>=floor,leg+' terrain '+a.name+' '+p.y+' / '+floor)
  }
  if(!canEngage(p,r)){
   assert.ok(Math.abs(p.y-222)<5&&Math.abs(p.x-r.x)<12&&Math.abs(p.v-p.spec.ref)<1&&p.gear===1&&p.flaps&&p.z+r.length<=handoff,leg+' handoff '+[p.x-r.x,p.y,p.z+r.length,p.v])
   const frozen={...p}
   assist(p,r,wx,dt);assert.deepEqual(p,frozen)
   done=true;count++;break
  }
 }
 assert.ok(done,leg+' timed out')
}
console.log(count,'departure-to-manual-final captures passed. All aircraft completed rotations in both axes.')
