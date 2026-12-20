// Run from the project root after applying the integration patch.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {fleet} from '../dist/fleet.js'
import {unpack} from '../dist/imported.js'
import {spawn,step} from '../dist/flight.js'
assert.equal(fleet.length,21)
assert.equal(new Set(fleet.map(a=>a.name)).size,fleet.length)
for(const [id,a] of fleet.entries()){
 if(!a.asset)continue
 const {parts,images}=await unpack(readFileSync('dist/fleet/'+a.asset+'.bin'))
 for(const image of Object.values(images))assert.ok(readFileSync('dist/fleet/'+image).length>250)
 if(a.asset==='qatar'){assert.equal(parts.length,1);assert.ok(images.atlas&&parts[0].geo.attributes.uv)}else assert.ok(parts.length>1)
 for(const {geo} of parts){
  const pos=geo.attributes.position
  assert.ok(pos.array.every(Number.isFinite))
  assert.ok(geo.index.array.every(i=>i<pos.count))
  assert.ok(geo.boundingBox.min.y>=-a.eye-.06,a.name+' geometry below ground')
 }
 const p=spawn(true,id),keys=new Set(['ArrowUp'])
 for(let i=0;i<9000&&p.y<125;i++){
  if(p.v>=a.rotate&&p.pitch<.15)keys.add('KeyS')
  else keys.delete('KeyS')
  step(p,keys,1/120)
  if(p.ground&&p.z< -1900)throw Error(a.name+' runway overrun')
 }
 assert.ok(!p.ground&&p.y>=125,a.name+' positive climb')
 console.log(a.name,parts.length,'mesh batches')
}
