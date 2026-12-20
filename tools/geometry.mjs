import {readFileSync,readdirSync} from 'node:fs'
import {join,basename} from 'node:path'
import {Matrix4,Vector3,Quaternion,Color} from '../dist/three.module.min.js'
export const filenames=[
 '01-Boeing-737-800.ac','01-Boeing-737-800.glb','02-Airbus-A320neo-Airframe.ac','02-Airbus-A320neo-LEAP-Engine.ac','02-Airbus-A320neo-PW1100G-Engine.ac','03-Cessna-172-Skyhawk.ac','04-Boeing-747-8i.ac','05-Boeing-777-300ER-Alternate.ac','05-Boeing-777-300ER.ac','06-Airbus-A350-900.ac','07-Boeing-787-9.ac','08-Airbus-A330-300.ac','10-DHC-6-Twin-Otter.ac','11-Gulfstream-G650.glb','12-Airbus-A380-Emirates-Airframe.ac','12-Airbus-A380-Emirates-Cowling.ac','12-Airbus-A380-Emirates-Wings.ac','13-F-16-visual-mesh.glb','15-Concorde.ac','15-Concorde.glb','atr_72_-_600.glb','extra_330sc_-_aerobatic_aircraft.glb']
export function bounds(pos){
 const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x)
 for(const p of pos)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],p[j]);hi[j]=Math.max(hi[j],p[j])}
 return {lo,hi,mid:hi.map((x,i)=>(x+lo[i])*.5),size:hi.map((x,i)=>x-lo[i])}
}
const num=l=>l.trim().split(/\s+/).map(Number)
function ac(buf){
 const pieces=[],lines=buf.toString().split(/\r?\n/),names=[]
 let i=0
 function node(parent){
  let pos=[],tri=[],name='',loc=parent
  while(i<lines.length){
   const s=lines[i++].trim(),key=s.split(' ',1)[0],val=s.slice(key.length+1)
   if(key==='MATERIAL')names.push(val.split('"')[1])
   if(key==='name')name=val.replaceAll('"','')
   if(key==='loc')loc=num(val).map((v,j)=>v+parent[j])
   if(key==='rot')throw Error('Unexpected rotation')
   if(key==='numvert')for(let n=0;n<+val;n++)pos.push(num(lines[i++]).slice(0,3).map((v,j)=>v+loc[j]))
   if(key==='refs'){
    const verts=[]
    for(let n=0;n<+val;n++)verts.push(parseInt(lines[i++]))
    for(let n=2;n<verts.length;n++)tri.push([verts[0],verts[n-1],verts[n]])
   }
   if(key==='kids'){
    if(tri.length)pieces.push({name,pos,tri})
    for(let j=0;j<+val;j++)node(loc)
    return
   }
  }
 }
 node([0,0,0]);return pieces
}
function glb(buf){
 const l=buf.readUInt32LE(12),data=JSON.parse(buf.subarray(20,20+l)),bin=buf.subarray(28+l)
 function view(id){const b=data.bufferViews[id];return bin.subarray(b.byteOffset||0,(b.byteOffset||0)+b.byteLength)}
 function attr(id){
  const a=data.accessors[id],b=view(a.bufferView),n={SCALAR:1,VEC2:2,VEC3:3}[a.type],read={5121:'readUInt8',5123:'readUInt16LE',5125:'readUInt32LE',5126:'readFloatLE'}[a.componentType]
  const w={5121:1,5123:2,5125:4,5126:4}[a.componentType],stride=data.bufferViews[a.bufferView].byteStride||w*n
  return Array.from({length:a.count},(_,i)=>Array.from({length:n},(_,j)=>b[read]((a.byteOffset||0)+stride*i+j*w)))
 }
 const pieces=[]
 function node(id,parent){
  const a=data.nodes[id]
  const matrix=a.matrix?new Matrix4().fromArray(a.matrix):new Matrix4().compose(new Vector3(...(a.translation||[])),new Quaternion(...(a.rotation||[])),new Vector3(...(a.scale||[1,1,1])))
  if(a.name==='Root')matrix.multiply(new Matrix4().fromArray(data.nodes[2].matrix).invert())
  matrix.premultiply(parent)
  for(const child of a.children||[])node(child,matrix)
  if(a.mesh==null)return
  for(const part of data.meshes[a.mesh].primitives){
   const pos=attr(part.attributes.POSITION).map(p=>new Vector3(...p).applyMatrix4(matrix).toArray())
   const ix=part.indices==null?pos.map((_,i)=>i):attr(part.indices).flat()
   const mat=data.materials[part.material],surface=mat.pbrMetallicRoughness||mat.extensions?.KHR_materials_pbrSpecularGlossiness
   const color=new Color().fromArray(surface?.baseColorFactor||surface?.diffuseFactor||[1,1,1]).getHexString()
   const tex=surface?.baseColorTexture?.index
   const image=tex!=null?view(data.images[data.textures[tex].source].bufferView):null
   const uv=part.attributes.TEXCOORD_0!=null?attr(part.attributes.TEXCOORD_0):null
   const tri=[];for(let j=0;j<ix.length;j+=3)tri.push(ix.slice(j,j+3))
   pieces.push({name:a.name+'~'+mat.name,pos,tri,color,tex,image,uv,material:part.material})
  }
 }
 for(const id of data.scenes[data.scene||0].nodes)node(id,new Matrix4())
 pieces.credit=data.asset.extras
 return pieces
}
export function read(index,root){
 const path=readdirSync(root,{recursive:true}).find(p=>basename(p)===filenames[index])
 const b=readFileSync(join(root,path))
 const parts=path.endsWith('.ac')?ac(b):glb(b)
 for(const p of parts){p.file=index;p.box=bounds(p.pos)}
 return parts
}
