import * as T from './three.module.min.js'
import {hinge} from './landing.js'

// The uploaded OBJ is stored as welded indexed batches in aircraft space.
// Per vertex: 3 signed 16-bit positions, 3 signed normals, linear RGB,
// plus a pair of signed 16-bit UVs for the two door decal batches.
export function unpackAirbus(data){
 const view=new DataView(data),parts=[]
 if(view.getUint32(0)!==0x41333830)throw Error('Invalid A380 geometry')
 let cursor=4
 while(cursor<data.byteLength){
  const id=view.getUint32(cursor,true),count=view.getUint32(cursor+4,true),indices=view.getUint32(cursor+8,true)
  cursor+=12
  const uv=id>=11?new Float32Array(count*2):null
  const xyz=new Float32Array(count*3),normals=new Int8Array(count*3),rgb=new Uint8Array(count*3)
  for(let v=0;v<count;v++){
   for(let c=0;c<3;c++){
    xyz[v*3+c]=view.getInt16(cursor+2*c,true)/800
    normals[v*3+c]=view.getInt8(cursor+6+c)
    rgb[v*3+c]=view.getUint8(cursor+9+c)
   }
   cursor+=12
   if(uv){
    uv[v*2]=view.getInt16(cursor,true)/16384
    uv[v*2+1]=view.getInt16(cursor+2,true)/16384
    cursor+=4
   }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(xyz,3))
  geometry.setAttribute('normal',new T.BufferAttribute(normals,3,true))
  geometry.setAttribute('color',new T.BufferAttribute(rgb,3,true))
  if(uv)geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
  const ix=count<=65535?new Uint16Array(data,cursor,indices):new Uint32Array(data,cursor,indices)
  geometry.setIndex(new T.BufferAttribute(ix,1))
  cursor=(cursor+ix.byteLength+3)&~3
  geometry.computeBoundingSphere()
  parts[id]=geometry
 }
 if(parts.length!==13||parts.includes(undefined))throw Error('Incomplete A380 geometry')
 return parts
}
export async function decodeAirbus(bytes){
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
 return unpackAirbus(await new Response(stream).arrayBuffer())
}
const scale=79.75/245.014
const local=(x,y,z)=>[(x-.29)*scale,(y-6)*scale,(z+1.047)*scale]
const pivots=[
 [[8.56,-8,2.75],'x',-1.29,1.35,.04],
 [[-7.81,-8,2.75],'x',-1.29,1.35,.04],
 [[.24,-4.82,-97.8],'x',1.53,.84,0],
 [[-17.2,-3.65,-11.3],'z',1.49,.83,.1],
 [[17.7,-3.65,-11.3],'z',-1.49,.83,.1]
]
const fans=[[-78.31,-1.15,-17.5],[-44.87,-4.59,-41.53],[45.38,-4.59,-41.53],[78.82,-1.15,-17.5]]
// Project the two Aervelys tail stripes onto the fin. Nacelles and the
// rest of the fin take the paint colour selected in the hangar.
function livery(){
 const pixels=new Uint8Array(256*4)
 const map=new T.DataTexture(pixels,256,1)
 map.magFilter=T.LinearFilter
 map.minFilter=T.LinearFilter
 map.colorSpace=T.SRGBColorSpace
 function set(tint){
  const rgb=new T.Color(tint).convertLinearToSRGB().toArray().map(c=>Math.round(c*255))
  for(let i=0;i<256;i++){
   const c=i>=83&&i<99?[18,41,64]:i>=102&&i<138?[247,250,252]:rgb
   pixels.set([...c,255],4*i)
  }
  map.needsUpdate=true
 }
 function project(g){
  const pos=g.attributes.position,uv=new Float32Array(pos.count*2)
  for(let j=0;j<pos.count;j++){
   const z=pos.getZ(j)
   uv[j*2]=z>14?(pos.getY(j)-.67*(z-24))/10:0
   uv[j*2+1]=.5
  }
  g.setAttribute('uv',new T.BufferAttribute(uv,2))
 }
 set('#ea481d')
 return {set,project,map}
}
export function airbus(){
 const body=new T.Group(),legs=[],spools=[]
 const stripes=livery()
 const paint=new T.MeshStandardMaterial({map:stripes.map,side:T.DoubleSide,roughness:.3,metalness:.13})
 let ready=false,pending
 const surface=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.42,metalness:.12})
 function mount(parts){
  stripes.project(parts[10])
  parts.forEach((geometry,id)=>{
   const material=id===10?paint:id>10?new T.MeshStandardMaterial({
    map:new T.TextureLoader().load(id===11?'door2.png':'door9.png'),
    side:T.DoubleSide,alphaTest:.32,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
   }):surface
   const mesh=new T.Mesh(geometry,material)
   mesh.castShadow=id<=10;mesh.receiveShadow=true
   if(id>=1&&id<=5){
    const [pivot,axis,angle,rise,delay]=pivots[id-1]
    const gear=new T.Group()
    gear.add(mesh);gear.name=['Body R','Body L','Nose','Wing L','Wing R'][id-1]
    legs.push(hinge(body,gear,local(...pivot),axis,angle,rise,delay))
   }else if(id>=6&&id<=9){
    const hub=new T.Group()
    hub.position.set(...local(...fans[id-6]))
    mesh.position.sub(hub.position)
    hub.add(mesh);body.add(hub);spools.push(hub)
   }else body.add(mesh)
  })
  ready=true
 }
 function load(){
  if(ready)return Promise.resolve()
  if(!pending)pending=fetch(new URL('./a380.bin',import.meta.url)).then(r=>{
   if(!r.ok)throw Error('A380 download failed')
   return r.arrayBuffer()
  }).then(decodeAirbus).then(mount).catch(e=>{pending=null;throw e})
  return pending
 }
 let lastRotor=0
 return {body,load,paint:stripes.set,get ready(){return ready},
  update(p,t){
   legs.forEach((leg,i)=>leg(p.gear,i===2?p.steer:0))
   const dt=Math.min(.1,Math.max(0,t-lastRotor));lastRotor=t
   if(p.power)for(const hub of spools)hub.rotation.z=(hub.rotation.z+dt*(8+60*p.throttle))%(2*Math.PI)
  }}
}
