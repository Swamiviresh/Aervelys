// Extension is measured from 0 (stowed) to 1 (down and locked). The
// selector and the actual position can differ while the gear is travelling.
export function gearLabel(p){
 if(!p.spec.gearTime)return 'Fixed'
 if(p.gearDown)return p.gear===1?'Down':'Lowering'
 return p.gear===0?'Up':'Raising'
}
export function gearWarning(p){
 return !p.ground&&p.gear<1&&p.vy<-.3&&p.y<Math.max(100,-p.vy*(p.spec.gearTime+5))
}
export function moveGear(p,dt){
 if(!p.spec.gearTime||p.ground){p.gearDown=true;p.gear=1;return}
 p.gear=Math.max(0,Math.min(1,p.gear+(p.gearDown?1:-1)*dt/p.spec.gearTime))
}
export function managedGear(p,r){
 if(!p.spec.gearTime)return
 if(p.ground)p.gearDown=true
 else if(p.circuit)p.gearDown=p.y<45||['Base','Intercept','Final'].includes(p.circuit.points[p.circuit.index].leg)
 else if(p.z+r.length<=5700)p.gearDown=true
 else if(p.y>18&&p.vy>=0||p.y>100)p.gearDown=false
}
// Rotate rigid assemblies around their attachment points, then tuck
// them into the wheel bays. Each leg has its own hinge and travel.
export function hinge(root,leg,[x,y,z],axis,angle,rise,delay=0){
 root.add(leg)
 leg.position.set(x,y,z)
 for(const c of leg.children)c.position.sub(leg.position)
 return (extension,steer=0)=>{
  const t=Math.max(0,Math.min(1,(1-extension-delay)/(1-delay)))
  const ease=t*t*(3-2*t)
  leg.visible=t<.999
  leg.rotation.y=-steer*extension
  leg.rotation[axis]=angle*ease
  leg.position.y=y+rise*ease*ease
 }
}
