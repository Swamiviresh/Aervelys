// From the project root run node tools/import-upgrades.mjs <folder of GLBs> <absolute Draco decoder .cjs>
// The 737 archive must be extracted first. Draco is only needed during conversion.
import {mkdtempSync,rmSync,globSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {execFileSync} from 'node:child_process'
import {decode} from './glb.mjs'
import {dimensions} from '../dist/fleet/dimensions.js'
import * as T from '../dist/three.module.min.js'
const dir='dist/fleet/', files=globSync(process.argv[2]+'/**/*.glb')
const palette={white:'f4f6f9',wing:'cdd6df',silver:'afbcca',alloy:'aab6bf',rubber:'171b22',metal:'627383',dark:'354452',glass:'152c41',navy:'163759',canopy:'7396ad',ruby:'bd2336',blue:'0a4d91'}
const layouts={
 // Scale and coordinate conversions retain each source's handedness.
 b738:[/737|3116828/,20.47,(x,y,z)=>[3.31975-x,y-1.23,1.89-z]],
 f16:[/f-16_/,.1,(x,y,z)=>[z,y,21-x]],
 g650:[/c0e6a3/,30.41/626.906,(x,y,z)=>[11.402-x,z-93,y+8]],
 neo:[/a320neo/,.504,(x,y,z)=>[-x,y,2.45-z],4.39],
 qatar:[/airbus_a350/,67.02/2686.68,(x,y,z)=>[-x,y,105-z],6.34],
 extra:[/extra_330/,1,(x,y,z)=>[-x*.758,y*.8,(.05-z)*.8]]
}
function classify(key,p,i){
 const id=p.id
 if(key==='b738'){
  if(i<=155)return [i<=66||i>=151?'nose':'legs',id===2?'rubber':[5,7].includes(id)?'dark':'alloy']
  if(i===277||i===278||i===279)return ['fixed','side']
  if(i>=285&&i<=287)return ['fixed','fin']
  if(i===192||i===280||i===281||i===282)return ['fixed','glass']
  if([247,251,156,159].includes(i))return ['fixed','accent']
  if([289,290,303,304].includes(i))return ['spin',id===51?'dark':'metal']
  if([271,273].includes(i))return ['elev','wing']
  if([291,297].includes(i))return ['flap','wing']
  if([157,160,191].includes(i))return ['fixed','alloy']
  return ['fixed',[7,18,17,54,55,56,57,58].includes(id)?'dark':id===4?'metal':id===3?'white':'wing']
 }
 if(key==='neo'){
  if(i===0)return ['fixed','side']
  const motion=([11,12,46].includes(i)?'spin':i===7?'ail':i===16?'elev':[35,41].includes(i)?'flap':'fixed')
  return [motion,['white','white','navy','alloy','blue','dark','metal','glass','metal','alloy','metal','metal','dark','rubber','wing','glass'][id]]
 }
 if(key==='qatar')return ['fixed','atlas']
 if(key==='g650'){
  const group=i>=19&&i<=22||i>=32&&i<=35||i>=44?'nose':i>=36||i===27?'legs':'fixed'
  if(i<=1)return ['fixed','gulf']
  return [group,id===15?'rubber':id===6||id===5?'glass':id===2?'gulfengine':id===8?'dark':id===7&&group==='fixed'?'navy':id===1?'metal':id===4?'ruby':'alloy']
 }
 if(key==='f16')return [i===5?'closed':i===6||i===7?'legs':'fixed',id===0?'falcon':id===1?'canopy':id===2?'3eb397':'white']
 if(key==='extra'){
  if(p.name.startsWith('Gouverne'))return ['fixed','accent']
  const motion=p.name.startsWith('Pale')?'spin':p.name.startsWith('Aileron')?'ail':p.name.startsWith('Profondeur')?'elev':'fixed'
  return [motion,['white','accent','accent','navy','dark','dark','navy','white','metal','rubber','dark','metal','c39c6b','canopy','rubber'][id]]
 }
}
for(const [key,[pattern,scale,transform,eye]] of Object.entries(layouts)){
 const file=files.find(f=>pattern.test(f.split('/').at(-1)))
 if(!file)throw Error('Missing '+key)
 const {parts,g,images}=await decode(file,process.argv[3])
 const batches=new Map(),all=new T.Box3(),textures={}
 const mat=new T.Matrix4(),to=v=>new T.Vector3(...transform(...v)).multiplyScalar(scale),offset=to([0,0,0])
 mat.makeBasis(...[[1,0,0],[0,1,0],[0,0,1]].map(a=>to(a).sub(offset))).setPosition(offset)
 for(const [i,p] of parts.entries()){
  // Use fitted text on the demonstrator. The floating type in the source
  // intersects the windows and duplicates its glyphs on both sides.
  if(key==='neo'&&[3,4,5,6,8,9,36,37,38,39,49,50].includes(i))continue
  const geo=p.geo.applyMatrix4(mat),[base,m]=classify(key,p,i)
  const {position:pos,normal,uv}=geo.attributes
  const texture=['gulf','gulfengine','atlas','falcon'].includes(m)
  if(texture)textures[m]=key+p.tex+(key==='g650'?'.webp':'.jpg')
  const ix=geo.index.array
  for(let j=0;j<ix.length;j+=3){
   const ids=[ix[j],ix[j+1],ix[j+2]]
   const x=ids.reduce((a,k)=>a+pos.getX(k),0)/3,z=ids.reduce((a,k)=>a+pos.getZ(k),0)/3
   const side=x<0?'L':'R'
   let group=base
   if(group==='legs')group=key==='f16'&&z< -1?'nose':'main'+side
   if(['ail','flap','elev','spin'].includes(group)&&key!=='extra')group+=side+(base==='flap'?i:'')
   if(key==='extra'&&group==='ail')group+=side
   const material=m==='side'?m+side:m,tag=group+':'+material
   if(!batches.has(tag))batches.set(tag,{group,mat:material,points:[],norm:[],uv:[],idx:[],lookup:new Map()})
   const b=batches.get(tag)
   const tri=ids.map(k=>{
    const v=new T.Vector3().fromBufferAttribute(pos,k),hash=key==='extra'?v.toArray().map(n=>Math.round(n/.011)).join(','):i+':'+k
    if(!b.lookup.has(hash)){
     b.lookup.set(hash,b.points.length);b.points.push(v);all.expandByPoint(v)
     b.norm.push(new T.Vector3().fromBufferAttribute(normal,k).normalize())
     if(texture)b.uv.push(uv.getX(k),uv.getY(k))
    }
    return b.lookup.get(hash)
   })
   if(new Set(tri).size===3)b.idx.push(...tri)
  }
 }
 const chunks=[],data=[],tips=new T.Box3()
 for(const {group,mat,points,norm,uv,idx} of batches.values()){
  if(!idx.length)continue
  const n=points.length,bytes=Buffer.alloc(n*9)
  for(let i=0;i<n;i++){
   if(points[i].x>all.max.x*.996)tips.expandByPoint(points[i])
   for(let j=0;j<3;j++){
    bytes.writeInt16LE(Math.round(points[i].getComponent(j)*640),i*9+j*2)
    bytes.writeInt8(Math.round(norm[i].getComponent(j)*127),i*9+6+j)
   }
  }
  const Index=n>65535?Uint32Array:Uint16Array
  data.push(bytes,Buffer.from(new Index(idx).buffer))
  if(uv.length)data.push(Buffer.from(new Float32Array(uv).buffer))
  chunks.push({group,mat,color:palette[mat]||(/^[a-f0-9]{6}$/.test(mat)?mat:'ffffff'),n,count:idx.length,uv:!!uv.length})
 }
 if(key==='f16'){textures.normal='f162.jpg';textures.surface='f161.jpg'}
 for(const path of Object.values(textures)){
  const raw=images[+path[key.length]]
  if(path.endsWith('.webp'))writeFileSync(dir+path,raw)
  else {
   const tmp=mkdtempSync('/tmp/aervelys-texture-')
   try{
    writeFileSync(tmp+'/source.png',raw)
    execFileSync('sips',['-s','format','jpeg','-s','formatOptions','93','-Z',path==='f161.jpg'?'1024':'2048',tmp+'/source.png','--out',dir+path])
   }finally{rmSync(tmp,{recursive:true})}
  }
 }
 const header=Buffer.from(JSON.stringify({chunks,images:textures,credits:g.asset.extras||{}})),length=Buffer.alloc(4)
 length.writeUInt32LE(header.length)
 const compressed=gzipSync(Buffer.concat([length,header,...data]),{level:9})
 writeFileSync(dir+key+'.bin',compressed)
 const tip=tips.getCenter(new T.Vector3()),size=all.getSize(new T.Vector3())
 dimensions[key]={eye:eye||-all.min.y,nose:-all.min.z,span:size.x,length:size.z,tip:[all.max.x,tip.y,tip.z],tail:all.max.z,height:all.max.y}
 console.log(key,Math.round(compressed.length/1024),chunks.reduce((s,c)=>s+c.count/3,0),JSON.stringify(dimensions[key],(_,x)=>typeof x==='number'?+x.toFixed(3):x))
}
writeFileSync(dir+'dimensions.js','export const dimensions='+JSON.stringify(dimensions,(_,v)=>typeof v==='number'?+v.toFixed(3):v,1)+'\n')
