import {Vector3} from './three.module.min.js'
import {clamp} from './flight.js'

// Independent of the aircraft input set. Orbit follows the aircraft in world
// space. Detached motion is relative to the lens and leaves the flight live.
export function freeCamera(canvas,camera,ready,terrain){
 const keys=new Set(),move=new Vector3(),target=new Vector3()
 const viewKeys=['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight']
 let detached=false,yaw=0,pitch=0,range=0,scale=1,pointer=null
 const sceneHit=e=>e.target===canvas||e.target===document.body||e.target===document.documentElement
 function clear(){keys.clear();pointer=null}
 function orbit(p){
  clear();detached=false;scale=p.spec.zoom
  yaw=-p.heading-1.14;pitch=.14;range=scale*Math.max(16,14/camera.aspect)
 }
 function detach(){
  clear();detached=true
  const dir=camera.getWorldDirection(move)
  yaw=Math.atan2(-dir.x,-dir.z);pitch=Math.asin(clamp(-dir.y,-1,1))
 }
 function key(event){
  if(!detached||!viewKeys.includes(event.code))return false
  keys.add(event.code);event.preventDefault();return true
 }
 function drag(e){
  if(e.button!==0||!ready()||!sceneHit(e))return
  pointer={x:e.clientX,y:e.clientY,id:e.pointerId}
  canvas.setPointerCapture?.(e.pointerId)
  e.preventDefault()
 }
 function pan(e){
  if(!pointer||e.pointerId!==pointer.id||!ready())return
  const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y
  pointer.x=e.clientX;pointer.y=e.clientY
  yaw-=dx*.005
  pitch=clamp(pitch+dy*(detached?.0045:-.0045),-1.52,1.52)
 }
 function release(e){if(pointer?.id===e.pointerId)pointer=null}
 function zoom(e){
  if(!ready()||!sceneHit(e))return
  e.preventDefault()
  const delta=clamp(e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?600:1),-200,200)
  if(detached)camera.translateZ(delta*.026*scale)
  else range=clamp(range*Math.exp(delta*.00165),.7*scale,1800*scale)
 }
 window.addEventListener?.('pointerdown',drag)
 window.addEventListener?.('pointermove',pan)
 window.addEventListener?.('pointerup',release)
 window.addEventListener?.('pointercancel',release)
 window.addEventListener?.('wheel',zoom,{passive:false})
 window.addEventListener?.('keyup',e=>keys.delete(e.code))
 window.addEventListener?.('blur',clear)
 function frame(center,dt){
  if(!ready())clear()
  if(!detached){
   target.copy(center)
   const r=range*Math.cos(pitch)
   camera.position.set(r*Math.sin(yaw),range*Math.sin(pitch),r*Math.cos(yaw)).add(target)
  }else{
   camera.rotation.set(-pitch,yaw,0,'YXZ')
   const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b))
   const speed=(keys.has('ShiftLeft')||keys.has('ShiftRight')?235:11*Math.sqrt(scale))*dt
   move.set(axis('KeyD','KeyA'),0,axis('KeyS','KeyW')).applyQuaternion(camera.quaternion)
   move.y+=axis('KeyE','KeyQ')
   camera.position.addScaledVector(move.normalize(),speed)
  }
  const floor=Math.max(terrain(camera.position),-4)
  camera.position.y=Math.max(camera.position.y,floor+1.1)
  if(!detached)camera.lookAt(target)
 }
 return {orbit,detach,key,clear,frame,get detached(){return detached}}
}
