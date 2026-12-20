import * as T from './three.module.min.js'
import {mergeGeometries} from './merge.js'

const ivory=0xf0f2ee,navy=0x18314a,amber=0xf4ac16,steel=0x8394a1,
 glass=0x274657,tire=0x191e26,red=0xd63126,chrome=0xc2cdd3
const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.44})
// Bake trim and bodywork into one vertex-coloured draw per vehicle type.
function builder(){
 const parts=[]
 function add(g,color,x,y,z,rx=0,ry=0,rz=0){
  if(g.index)g=g.toNonIndexed()
  g.deleteAttribute('uv')
  g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z)
  const array=new Float32Array(g.attributes.position.count*3),rgb=new T.Color(color)
  for(let i=0;i<array.length;i+=3)rgb.toArray(array,i)
  g.setAttribute('color',new T.BufferAttribute(array,3));parts.push(g)
 }
 function box(c,x,y,z,w,h,d,rx,ry,rz){add(new T.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz)}
 // Chamfered sections along the length allow swept glass and curved bodywork.
 function shell(c,sections){
  const points=[],indices=[]
  sections.forEach(([z,x,lo,hi,b],i)=>{
   for(const [u,v] of [[-x+b,lo],[x-b,lo],[x,lo+b],[x,hi-b],[x-b,hi],[-x+b,hi],[-x,hi-b],[-x,lo+b]])points.push(u,v,z)
   const k=i*8
   if(i)for(let j=0;j<8;j++){
    const a=k+j,l=k+(j+1)%8
    indices.push(a-8,l-8,a,a,l-8,l)
   }
  })
  const k=points.length/3-8
  for(let j=1;j<7;j++)indices.push(0,j+1,j,k,k+j,k+j+1)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(indices)
  const geo=g.toNonIndexed();geo.computeVertexNormals();add(geo,c,0,0,0)
 }
 function wheels(x,z,r,width,detail=false){
  for(const s of [-1,1]){
   const cyl=(c,rad,w,offset)=>add(new T.CylinderGeometry(rad,rad,w,detail?22:10),c,s*(x+offset),r,z,0,0,Math.PI/2)
   cyl(tire,r,width,0)
   cyl(steel,r*.57,.04,width/2)
   cyl(detail?navy:chrome,r*.34,.05,width/2+.022)
   if(detail){
    cyl(chrome,r*.2,.05,width/2+.046)
    for(let i=0;i<8;i++){
     const a=i*Math.PI/4
     add(new T.CylinderGeometry(.028,.028,.04,6),tire,s*(x+width*.5+.026),r+.43*r*Math.cos(a),z+.43*r*Math.sin(a),0,0,Math.PI/2)
    }
    for(let j=-1;j<=1;j++)add(new T.TorusGeometry(r-.014,.017,4,22),0x30363b,s*x+j*.12,r,z,0,Math.PI/2)
   }
  }
 }
 function mesh(){
  const result=new T.Mesh(mergeGeometries(parts),mat)
  result.castShadow=result.receiveShadow=true
  return result
 }
 return {box,add,shell,wheels,mesh}
}
export function tractor(){
 const root=new T.Group(),{box,shell,wheels,mesh,add}=builder()
 const section=[[-2.54,1.18,.38,1.04,.14],[-2.15,1.43,.28,1.12,.12],[1.98,1.43,.28,1.15,.12],[2.34,1.28,.38,1.04,.12]]
 shell(amber,section)
 shell(ivory,[[-2.26,1.26,1.02,1.26,.06],[-1.94,1.43,1.02,1.32,.1],[1.88,1.43,1.02,1.32,.1],[2.23,1.28,1,1.19,.06]])
 box(navy,0,.43,-2.54,2.27,.19,.16)
 box(tire,0,.76,-2.55,1.25,.42,.07)
 for(let i=-2;i<=2;i++)box(steel,0,.76+i*.074,-2.6,1.19,.022,.035)
 shell(glass,[[-1.94,1.12,1.3,1.38,.03],[-1.69,1.11,1.3,2.14,.07],[-.33,1.11,1.3,2.14,.07],[-.2,1.12,1.3,1.4,.03]])
 box(ivory,0,2.15,-1,2.44,.12,1.64)
 box(navy,0,1.33,-1,2.37,.09,1.95)
 box(steel,0,1.15,1,2.29,.47,1.92)
 for(let k=0;k<12;k++)box(navy,0,1.39,.18+.145*k,1.72,.04,.072)
 box(ivory,0,1.73,-1.83,.061,.85,.07,.315)
 for(const s of [-1,1]){
  for(const [z,angle] of [[-1.82,.31],[-1.02,0],[-.259,-.15]])box(ivory,s*1.11,1.75,z,.087,.86,.078,angle)
  box(navy,s*1.28,1.78,-1.68,.36,.045,.055)
  box(tire,s*1.48,1.86,-1.68,.14,.28,.1)
  box(chrome,s*1.48,1.86,-1.62,.113,.22,.03)
  box(navy,s*1.448,.74,0,.056,.69,1)
  for(let i=0;i<3;i++)box(chrome,s*1.485,.45+i*.18,0,.15,.048,.91)
  for(const k of [-1,1]){
   box(tire,s*1.22,1.2,k*1.42,.64,.11,1.3)
   box(tire,s*.93,.77,k*2.43-(k<0?.15:.1),.47,.27,.13)
   for(const j of [-1,1])add(new T.CylinderGeometry(.081,.081,.115,14),k<0?0xfff7cc:red,s*.93+j*.112,.77,k<0?-2.62:2.39,Math.PI/2)
  }
  for(let k=0;k<4;k++)box(0x22262b,s*(.43+k*.21),.57,2.353,.115,.36,.038,0,0,-s*.52)
  box(amber,s*1.11,1.21,2,.23,.11,.34)
 }
 for(const z of [-1.42,1.42])wheels(1.28,z,.572,.49,true)
 box(tire,0,.53,2.36,.48,.29,.34)
 add(new T.CylinderGeometry(.12,.14,.12,18),navy,.78,2.26,-.65)
 root.add(mesh())
 const light=new T.Mesh(new T.CylinderGeometry(.091,.123,.19,16),new T.MeshStandardMaterial({color:amber,emissive:0xff8500}))
 light.position.set(.78,2.39,-.65);root.add(light)
 const tow=builder()
 tow.box(amber,0,.56,3.59,.18,.17,2.32)
 for(const s of [-1,1]){
  tow.box(steel,s*.135,.56,4.57,.07,.14,.49,0,s*.4)
  tow.box(navy,0,.56,3.51+s*.91,.19,.182,.09)
 }
 tow.wheels(.205,3.24,.16,.1)
 tow.box(steel,0,.34,3.24,.12,.43,.12)
 const bar=tow.mesh();root.add(bar)
 return {root,bar,light}
}
function makeCar(color,kind){
 const {box,wheels,shell,mesh}=builder()
 if(kind==='bus'){
  shell(ivory,[[-5.6,1.25,.36,2.71,.25],[-5.28,1.36,.31,3.06,.22],[5.31,1.36,.31,3.06,.22],[5.58,1.28,.4,2.86,.21]])
  box(glass,0,2.09,0,2.75,1.32,10.84)
  box(glass,0,1.92,-5.62,2.36,1.42,.05)
  box(navy,0,1.12,0,2.77,.35,10.98)
  box(color,0,.87,0,2.79,.135,11.01)
  box(steel,0,3.14,0,1.84,.24,3.5)
  for(let i=-4;i<=4;i++)box(tire,0,2.06,i*1.25,2.77,1.39,.09)
  for(const z of [-4,0,4]){
   box(tire,0,1.56,z,2.8,2.39,1.18)
   box(glass,0,1.65,z,2.81,2.05,1.03)
   box(amber,0,1.6,z,2.82,2.26,.061)
  }
  for(const z of [-2.83,2.84])wheels(1.27,z,.52,.31)
  for(const s of [-1,1]){
   box(red,s*1.04,.93,5.59,.18,.64,.08)
   box(0xfff9da,s*.94,.84,-5.61,.47,.18,.08)
  }
 }else if(kind==='cart'){
  box(amber,0,.59,0,1.8,.18,3.37)
  shell(0xb5bdc2,[[-1.47,.85,.7,2.14,.18],[1.47,.85,.7,2.14,.18]])
  for(const s of [-1,1]){
   box(navy,s*.86,1.35,0,.05,1.16,2.4)
   for(const z of [-1.34,-.63,.02,.63,1.34])box(chrome,s*.9,1.38,z,.06,1.28,.063)
  }
  box(steel,0,.38,1.78,.14,.14,.8)
  for(const z of [-1.11,1.11])wheels(.79,z,.274,.2)
 }else{
  shell(color,[[-2.32,.76,.23,.71,.13],[-1.89,.91,.18,.91,.12],[1.76,.92,.18,.96,.13],[2.28,.83,.23,.79,.09]])
  shell(glass,[[-1.37,.84,.77,.9,.05],[-.55,.73,.82,1.48,.09],[.82,.73,.84,1.48,.09],[1.69,.83,.78,.94,.05]])
  box(color,0,1.47,.14,1.37,.07,1.49)
  box(tire,0,.48,-2.32,.95,.22,.04)
  for(const z of [-1.47,1.43])wheels(.81,z,.347,.248)
  for(const s of [-1,1]){
   box(color,s*.778,1.14,.16,.076,.63,.108,0,0,s*.18)
   box(0xfff4cf,s*.594,.62,-2.32,.33,.115,.055)
   box(red,s*.54,.66,2.28,.46,.135,.045)
  }
 }
 return mesh()
}
const prototypes=new Map()
export function vehicles(parent,kind,list){
 if(!list.length)return
 if(!prototypes.has(kind))prototypes.set(kind,makeCar(kind==='bus'?0x32b8b6:kind,kind))
 const {geometry,material}=prototypes.get(kind)
 const instance=new T.InstancedMesh(geometry,material,list.length)
 const node=new T.Object3D()
 list.forEach(([x,y,z,yaw],i)=>{
  node.position.set(x,y,z);node.rotation.y=yaw;node.updateMatrix()
  instance.setMatrixAt(i,node.matrix)
 })
 instance.castShadow=instance.receiveShadow=true
 parent.add(instance)
 return instance
}
