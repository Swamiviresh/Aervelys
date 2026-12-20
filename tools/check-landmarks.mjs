// Inspect actual instanced geometry in airport-local metres. The airport and
// its landmarks rotate together for runway 27, so these bounds cover both ends.
import assert from 'node:assert/strict'
import * as T from '../dist/three.module.min.js'
import {ports} from '../dist/routes.js'
import {bravo,noseLine,stands} from '../dist/operations.js'

const ctx=new Proxy({},{get:(obj,k)=>obj[k]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const {landmarks}=await import('../dist/scenery.js')
const zones=[
 ['runway and approach lights',-100,100,-2120,220],
 ['taxiways and connectors',0,bravo+50,-2010,110],
 ['apron, tower, terminal and access road',bravo,580,-1760,-125],
 ...stands.map(s=>['A'+s.id,bravo-45,noseLine+45,s.z-62,s.z+62])
]
const overlaps=[]
for(const port of ports){
 const group=new T.Group()
 landmarks(group,port.id)
 group.updateMatrixWorld()
 let roofs=0
 group.traverse(m=>{
  if(!m.isMesh)return
  m.geometry.computeBoundingBox()
  for(let i=0;i<(m.isInstancedMesh?m.count:1);i++){
   const matrix=new T.Matrix4()
   if(m.isInstancedMesh)m.getMatrixAt(i,matrix)
   const b=m.geometry.boundingBox.clone().applyMatrix4(matrix.premultiply(m.matrixWorld))
   for(const [name,left,right,far,near] of zones){
    if(b.min.x<right&&b.max.x>left&&b.min.z<near&&b.max.z>far)overlaps.push(port.code+' '+name)
   }
   if(port.code==='MKEY'&&m.isInstancedMesh){
    const color=new T.Color()
    m.getColorAt(i,color)
    if(color.getHex()===0xc97548)roofs++
   }
  }
 })
 if(port.code==='MKEY')assert.equal(roofs,28,'Retain all resort villas')
}
assert.equal(overlaps.length,0,[...new Set(overlaps)].join(', '))
console.log('Landmarks clear of all '+ports.length+' airports and '+ports.length*stands.length+' stands.')
