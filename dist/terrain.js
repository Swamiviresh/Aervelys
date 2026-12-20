// All ground queries, rendering, and reflections share this relief grid.
import {data} from './elevation.js'
import * as T from './three.module.min.js'
const W=1025,H=769,S=14,halfX=512,halfZ=384
const grid=new Float32Array(W*H),occlusion=new Float32Array(W*H)
const raw=atob(data)
for(let i=0;i<grid.length;i++){
 grid[i]=(raw.charCodeAt(i*3)+raw.charCodeAt(i*3+1)*256)/28-96
 // Reserve a level airport platform, including the smallest island scale.
 const x=(i%W-halfX)*S,z=(Math.floor(i/W)-halfZ)*S-1950
 const edge=Math.max(x-660,-x-65,z-355,-z-2255)
 if(edge<96)grid[i]*=Math.max(0,edge/96)
 occlusion[i]=raw.charCodeAt(i*3+2)/255
}
export function height(x,z){
 const u=x/S+halfX,v=(z+1950)/S+halfZ
 if(u<0||v<0||u>=W-1||v>=H-1)return -88
 let i=Math.floor(u)+W*Math.floor(v),a=u%1,b=v%1
 return (grid[i]*(1-a)+grid[i+1]*a)*(1-b)+(grid[i+W]*(1-a)+grid[i+W+1]*a)*b
}
export function landscape(parent){
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:1})
 material.userData.terrain=true
 // 896 m tiles keep the high resolution mesh out of the draw list behind the pilot.
 for(let row=0;row<H-1;row+=64)for(let col=0;col<W-1;col+=64){
  const vertices=[],colors=[],normals=[],indices=[]
  let highest=-1e3
  for(let j=0;j<=64;j++)for(let i=0;i<=64;i++){
   const x=i+col,z=j+row,k=x+z*W,h=grid[k],ao=occlusion[k]
   const dx=(grid[k-1]??h)-(grid[k+1]??h), dz=(grid[k-W]??h)-(grid[k+W]??h)
   const len=Math.hypot(dx,2*S,dz)
   vertices.push((x-halfX)*S,h,(z-halfZ)*S-1950)
   normals.push(dx/len,2*S/len,dz/len)
   colors.push(ao,ao,ao)
   highest=Math.max(highest,h)
   if(i&&j){
    let t=i+j*65
    if(Math.abs(grid[k-W-1]-h)<Math.abs(grid[k-1]-grid[k-W]))indices.push(t-66,t-1,t,t-66,t,t-65)
    else indices.push(t-66,t-1,t-65,t-1,t,t-65)
   }
  }
  if(highest<-5)continue
  const g=new T.BufferGeometry()
  for(const [name,values] of [['position',vertices],['color',colors],['normal',normals]])g.setAttribute(name,new T.Float32BufferAttribute(values,3))
  g.setIndex(indices);g.computeBoundingSphere()
  const mesh=new T.Mesh(g,material)
  parent.add(mesh)
 }
}

// Keep the original boundary vertices at every level so neighbouring tiles
// always join, even when the two sides choose different sampling intervals.
const variants=new WeakMap()
function reducedIndex(step){
 const ix=[]
 for(let z=0;z<64;z+=step)for(let x=0;x<64;x+=step){
  const a=x+z*65,b=a+65*step,c=b+step,d=a+step
  if(x>0&&z>0&&x+step<64&&z+step<64){ix.push(a,b,c,a,c,d);continue}
  let center=a+33*step
  for(let [from,to,count] of [[a,b,x===0],[b,c,z+step===64],[c,d,x+step===64],[d,a,z===0]]){
   const delta=(to-from)/(count?step:1)
   for(let i=from;i!==to;i+=delta)ix.push(i,i+delta,center)
  }
 }
 return new T.Uint16BufferAttribute(ix,1)
}
const medium=reducedIndex(2),far=reducedIndex(4)
function choices(fine){
 const group=[fine]
 for(const index of [medium,far]){
  const g=new T.BufferGeometry()
  for(const [key,a] of Object.entries(fine.attributes))g.setAttribute(key,a)
  g.setIndex(index)
  g.boundingSphere=fine.boundingSphere
  group.push(g)
 }
 for(const g of group)variants.set(g,group)
 return group
}
export function detailTiles(island,camera,dir,quality){
 const x=(camera.position.x-island.position.x)*dir,z=(camera.position.z-island.position.z)*dir
 const near=[1600,3200,5400,7200][quality],distant=[4000,6300,8200,11200][quality]
 for(const tile of island.children){
  if(!tile.material?.userData.terrain)continue
  const geom=tile.geometry,center=geom.boundingSphere.center
  const d=Math.hypot(center.x*tile.scale.x-x,center.z*tile.scale.z+tile.position.z-z,center.y*tile.scale.y-camera.position.y)
  const group=variants.get(geom)??choices(geom)
  tile.visible=d<(quality===0?9600:14500)
  tile.geometry=group[d<near?0:d<distant?1:2]
 }
}

export function islandHeight(x,z,port){
 const h=height(x/port.sx,(z+950)/port.sz-950)
 return h<0?h:h*port.sy
}
