import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {fleet} from '../dist/fleet.js'
import {imported} from '../dist/imported.js'
import * as T from '../dist/three.module.min.js'
globalThis.fetch=async url=>new Response(readFileSync(url))
globalThis.document={createElement(){return {getContext:()=>new Proxy({},{get:(x,k)=>x[k]||(()=>{})})}}}
T.TextureLoader.prototype.load=function(){return new T.Texture()}
let count=0
for(const a of fleet){
 if(!a.asset)continue
 const plane=imported(a)
 await plane.load()
 assert.ok(plane.ready)
 plane.paint('#5f8afe')
 for(const gear of [1,.5,0]){
  plane.update({gear,power:1,throttle:.5,flaps:true,steer:.3},10,1,.25)
  plane.body.updateMatrixWorld(true)
  const box=new T.Box3()
  plane.body.traverseVisible(m=>{
   if(!m.isMesh)return
   assert.ok(m.matrixWorld.elements.every(Number.isFinite))
   box.expandByObject(m,true)
  })
  if(gear===1)assert.ok(Math.abs(box.min.y+a.eye)<.12,a.name+' wheel height '+box.min.y)
  if(a.gearTime){
   for(const id of ['nose','mainL','mainR']){
    const leg=plane.body.getObjectByName(id)
    assert.equal(leg?.visible,gear!==0,a.name+' '+id)
    if(gear===1){
     const b=new T.Box3().setFromObject(leg,true)
     assert.ok(Math.abs(b.min.y+a.eye)<.12,a.name+' '+id+' not on runway')
     if(id!=='nose')assert.ok(Math.max(Math.abs(b.min.x),Math.abs(b.max.x),Math.abs(b.min.z),Math.abs(b.max.z))<10,a.name+' oversized '+id)
    }
   }
  }
 }
 count++
}
assert.equal(count,18)
console.log(count+' imported aircraft passed assembly, paint, undercarriage and animation checks.')
