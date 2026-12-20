import * as T from '../dist/three.module.min.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
export async function decode(file,decoder){
 const b=readFileSync(file),end=b.readUInt32LE(12)+20,g=JSON.parse(b.subarray(20,end)),parts=[]
 function buffer(i){const v=g.bufferViews[i],off=end+8+(v.byteOffset||0);return b.subarray(off,off+v.byteLength)}
 const D=g.extensionsUsed?.includes('KHR_draco_mesh_compression')?await createRequire(import.meta.url)(decoder)():null
 function attr(i){
  const a=g.accessors[i],v=g.bufferViews[a.bufferView],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],Type={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array}[a.componentType],raw=buffer(a.bufferView)
  const stride=v.byteStride/Type.BYTES_PER_ELEMENT||n
  const arr=new Type(raw.buffer,raw.byteOffset+(a.byteOffset||0),(a.count-1)*stride+n)
  return stride===n?arr:Type.from({length:n*a.count},(_,j)=>arr[Math.floor(j/n)*stride+j%n])
 }
 function visit(index,parent,path){
  const node=g.nodes[index],m=new T.Matrix4()
  if(node.matrix)m.fromArray(node.matrix)
  else m.compose(new T.Vector3(...(node.translation||[])),new T.Quaternion(...(node.rotation||[])),new T.Vector3(...(node.scale||[1,1,1])))
  if(node.name==="Root"&&g.nodes[2].name==="EXTRA330SC")m.multiply(new T.Matrix4().fromArray(g.nodes[2].matrix).invert())
  m.premultiply(parent)
  if(node.mesh!==undefined)for(const p of g.meshes[node.mesh].primitives){
   const geo=new T.BufferGeometry(),dr=p.extensions?.KHR_draco_mesh_compression
   let dec,mesh,db
   if(dr){
    dec=new D.Decoder();mesh=new D.Mesh();db=new D.DecoderBuffer()
    const raw=buffer(dr.bufferView);db.Init(new Int8Array(raw.buffer,raw.byteOffset,raw.length),raw.length)
    if(!dec.DecodeBufferToMesh(db,mesh).ok())throw Error('draco')
    const face=new D.DracoInt32Array(),ix=[]
    for(let i=0;i<mesh.num_faces();i++){dec.GetFaceFromMesh(mesh,i,face);ix.push(face.GetValue(0),face.GetValue(1),face.GetValue(2))}
    geo.setIndex(ix);D.destroy(face)
   }else if(p.indices!=null)geo.setIndex(new T.BufferAttribute(attr(p.indices),1))
   for(const [key,name,n] of [['POSITION','position',3],['NORMAL','normal',3],['TEXCOORD_0','uv',2]]){
    if(p.attributes[key]===undefined)continue
    let array
    if(dr){
     const at=dec.GetAttributeByUniqueId(mesh,dr.attributes[key]),raw=new D.DracoFloat32Array()
     dec.GetAttributeFloatForAllPoints(mesh,at,raw)
     array=Float32Array.from({length:raw.size()},(_,i)=>raw.GetValue(i));D.destroy(raw)
    }else array=attr(p.attributes[key]).slice()
    geo.setAttribute(name,new T.BufferAttribute(array,n))
   }
   if(dr){D.destroy(db);D.destroy(mesh);D.destroy(dec)}
   if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i))
   if(p.mode===5){
    const a=geo.index.array,ix=[]
    for(let j=2;j<a.length;j++){
     const i=a[j-2],k=a[j-1],l=a[j]
     if(i!==k&&i!==l&&k!==l)ix.push(j%2?k:i,j%2?i:k,l)
    }
    geo.setIndex(ix)
   }
   if(m.determinant()<0){const ix=geo.index.array;for(let j=0;j<ix.length;j+=3)[ix[j],ix[j+1]]=[ix[j+1],ix[j]]}
   geo.applyMatrix4(m);if(!geo.attributes.normal)geo.computeVertexNormals()
   const mat=g.materials[p.material]||{},tex=mat.pbrMetallicRoughness?.baseColorTexture
   parts.push({geo,name:node.name,path,mat,id:p.material,tex:tex?g.textures[tex.index].source:null})
  }
  for(const child of node.children||[])visit(child,m,node.name)
 }
 for(const i of g.scenes[g.scene||0].nodes)visit(i,new T.Matrix4(),'')
 return {parts,g,images:(g.images||[]).map(im=>buffer(im.bufferView))}
}
