import * as T from './three.module.min.js'
import {paintMap} from './finish.js'
import {complete} from './assemblies.js'
import {hinge} from './landing.js'
const assetURL=file=>new URL('./fleet/'+file,import.meta.url)
export async function unpack(buffer){
 const stream=new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))
 const bytes=await new Response(stream).arrayBuffer()
 const view=new DataView(bytes)
 let cursor=view.getUint32(0,true)+4
 const header=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,cursor-4)))
 const parts=[]
 for(const chunk of header.chunks){
  const {n,count,uv}=chunk
  const pos=new Float32Array(n*3),normal=new Int8Array(n*3)
  for(let i=0;i<n;i++){
   for(let j=0;j<3;j++){
    pos[i*3+j]=view.getInt16(cursor+j*2,true)/640
    normal[i*3+j]=view.getInt8(cursor+6+j)
   }
   cursor+=9
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.BufferAttribute(normal,3,true))
  const Type=n>65535?Uint32Array:Uint16Array,end=cursor+count*Type.BYTES_PER_ELEMENT
  geo.setIndex(new T.BufferAttribute(new Type(bytes.slice(cursor,end)),1))
  cursor=end
  if(uv){
   geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(bytes.slice(cursor,cursor+n*8)),2))
   cursor+=n*8
  }
  geo.computeBoundingBox()
  parts.push({...chunk,geo})
 }
 if(cursor!==bytes.byteLength)throw Error('Mesh length mismatch')
 return {parts,images:header.images}
}
function project(geo,a,side){
 const pos=geo.attributes.position,uv=new Float32Array(pos.count*2)
 for(let i=0;i<pos.count;i++){
  const u=(pos.getZ(i)+a.nose)/a.length
  uv[2*i]=side==='R'?1-u:u
  uv[2*i+1]=(544-2048*pos.getY(i)/a.length)/768
 }
 geo.setAttribute('uv',new T.BufferAttribute(uv,2))
}
// Estimate the leading edge of a moving panel across its span. Use the
// near and far thirds to avoid folding the whole wing around a single X axis.
function panelHinge(obj,box,mid){
 const bins=Array.from({length:8},()=>null)
 for(const mesh of obj.children){
  const pos=mesh.geometry.attributes.position
  for(let i=0;i<pos.count;i++){
   const pt=new T.Vector3().fromBufferAttribute(pos,i)
   const j=Math.min(7,Math.floor(8*(pt.x-box.min.x)/Math.max(.001,box.max.x-box.min.x)))
   if(!bins[j]||pt.z<bins[j].z)bins[j]=pt
  }
 }
 const pts=bins.filter(Boolean)
 if(pts.length<2){mid.z=box.min.z;return new T.Vector3(1,0,0)}
 const left=pts[0],right=pts.at(-1)
 mid.lerpVectors(left,right,.5)
 const axis=right.clone().sub(left)
 if(axis.x<.12||Math.abs(axis.z)>axis.x*1.3){mid.z=box.min.z;return new T.Vector3(1,0,0)}
 return axis.normalize()
}
export function imported(a){
 const body=new T.Group()
 let pending,ready=false,tint='#ea481d',action=[],palette,colour
 function paint(value){
  if(ready&&tint===value&&palette[0]?.map)return
  tint=value
  if(!ready)return
  colour.color.set(a.asset==='emirates'?'#ebedf1':value)
  for(const m of palette){
   m.map?.dispose()
   m.map=paintMap(a,m.userData.side,value)
   m.needsUpdate=true
  }
 }
 async function build(){
  const response=await fetch(assetURL(a.asset+'.bin'))
  if(!response.ok)throw Error('Missing aircraft '+a.asset)
  const {parts,images}=await unpack(await response.arrayBuffer())
  const groups=new Map(),materials=new Map()
  const group=name=>{
   if(!groups.has(name))groups.set(name,new T.Group())
   return groups.get(name)
  }
  palette=[];action=[]
  colour=new T.MeshStandardMaterial({side:T.DoubleSide,metalness:.17,roughness:.34})
  materials.set('accent',colour)
  for(const {geo,group:name,mat,color} of parts){
   const decal=mat==='sideL'||mat==='sideR'||mat==='fin',side=mat==='sideR'?'R':mat==='fin'?'fin':'L'
   if(!materials.has(mat)){
    const metal=mat==='alloy'||mat==='metal',glass=mat==='glass'
    const m=new T.MeshStandardMaterial({side:T.DoubleSide,color:decal||images[mat]?0xffffff:parseInt(color,16),roughness:glass?.16:metal?.27:.43,metalness:metal?.5:glass?.24:.11})
    if(decal){palette.push(m);m.userData.side=side}
    if(mat==='canopy'){
     Object.assign(m,{transparent:true,opacity:.44,roughness:.09,metalness:.15,depthWrite:false,side:T.FrontSide})
     m.color.set(0x709cbb)
    }
    if(mat==='glass'){m.roughness=.16;m.color.set(0x173247)}
    if(mat==='falcon'){
     m.normalMap=new T.TextureLoader().load(assetURL(images.normal).href)
     m.normalMap.flipY=false;m.normalScale.set(.74,.74)
     m.roughnessMap=m.metalnessMap=new T.TextureLoader().load(assetURL(images.surface).href)
     m.roughnessMap.flipY=false;m.metalness=.66;m.roughness=.95
    }
    if(images[mat]){
     m.map=new T.TextureLoader().load(assetURL(images[mat]).href)
     m.map.flipY=false;m.map.colorSpace=T.SRGBColorSpace;m.map.anisotropy=4
     m.map.wrapS=m.map.wrapT=T.RepeatWrapping
    }
    materials.set(mat,m)
   }
   if(name.startsWith('spin')&&mat==='graphite'){
    if(!materials.has('blades'))materials.set('blades',new T.MeshStandardMaterial({color:0x6b7985,side:T.DoubleSide,roughness:.39,metalness:.32}))
   }
   if(decal)project(geo,a,side)
   const m=new T.Mesh(geo,materials.get(name.startsWith('spin')&&mat==='graphite'?'blades':mat));m.castShadow=m.receiveShadow=true
   group(name).add(m)
  }
  complete(a,group('fixed'),group,colour)
  for(const [name,obj] of groups){
   obj.name=name
   if(name==='fixed'){body.add(obj);continue}
   if(name==='closed'){
    body.add(obj)
    action.push(p=>obj.visible=p.gear<.001)
    continue
   }
   const box=new T.Box3().setFromObject(obj),mid=box.getCenter(new T.Vector3())
   if(name==='tailGear'){
    const fold=hinge(body,obj,[0,box.max.y,mid.z],'x',-1.4,.45)
    action.push(p=>fold(p.gear));continue
   }
   if(name==='nose'||name.startsWith('main')){
    const nose=name==='nose',sign=name==='mainL'?-1:1
    const pivot=[nose?0:mid.x,box.max.y,nose?a.axle-a.wheelbase:mid.z]
    // Extend short imported struts down to runway level without moving the mount.
    const depth=box.max.y-box.min.y
    if(depth>.1&&a.eye+box.min.y>.015&&a.eye+box.min.y<.65)
     obj.scale.y=(a.eye+box.max.y)/depth
    const fold=hinge(body,obj,pivot,nose?'x':'z',nose?1.42:-sign*1.42,a.eye*.25,nose?.08:0)
    action.push((p)=>fold(a.gearTime?p.gear:1,nose?p.steer:0))
    continue
   }
   if(name.startsWith('spin')){
    if(a.asset==='otter')mid.set(name==='spinL'?-2.86:2.86,.79,-2.28)
    if(a.asset==='atr')mid.set(name==='spinL'?-3.86:3.86,1.17,-2.3)
    if(a.asset==='extra')mid.set(0,.135,-2.23)
    let last=0
    action.push((p,t)=>{
     const dt=Math.min(.1,Math.max(0,t-last));last=t
     if(p.power)obj.rotation.z=(obj.rotation.z+dt*(a.jet?12+54*p.throttle:29+109*p.throttle))%(Math.PI*2)
    })
   }else{
    const axis=panelHinge(obj,box,mid)
    let last,angle=0
    action.push((p,t,bank,elev)=>{
     const target=name.startsWith('elev')?elev*.29:name.startsWith('ail')?(name.startsWith('ailL')?-1:1)*bank*.27:p.flaps?.29:0
     const delta=last===undefined||t<last?1:Math.min(1,(t-last)*(name.startsWith('flap')?.8:8))
     angle+=(target-angle)*delta;last=t
     obj.quaternion.setFromAxisAngle(axis,angle)
    })
   }
   obj.position.copy(mid)
   for(const m of obj.children)m.position.sub(mid)
   body.add(obj)
  }
  ready=true;paint(tint)
 }
 return {body,paint,get ready(){return ready},
  load(){return pending??=build().catch(e=>{pending=null;throw e})},
  update(p,t,bank,elev){for(const fn of action)fn(p,t,bank,elev)}
 }
}
