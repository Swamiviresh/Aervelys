import {knots} from './fleet.js'
import {rad,wrap} from './flight.js'

// Local runway coordinates are relative to the approach threshold on either heading.
export function touchdown(p,r,impact,clock,cleared,crossing){
 const speed=p.v*1.944,ref=knots(p.spec.ref)
 const distance=-(p.z+r.length)
 const heading=wrap(p.heading)/rad
 const hard=impact< -3.6
 const issues=[]
 if(hard)issues.push('High descent rate. Start the flare a little earlier and ease the nose up gradually.')
 if(Math.abs(p.roll)>.19)issues.push('Excessive bank. Level the wings before contact.')
 if(p.pitch<-.08)issues.push('Nose low. Aim to touch down on the main wheels first.')
 if(p.v>p.spec.ref*1.38)issues.push('High speed. Reduce power earlier on final.')
 else if(Math.abs(speed-ref)>10)issues.push('Stabilise closer to '+ref+' kt on short final.')
 if(Math.abs(p.x-r.x)>6)issues.push('Track the centreline through the flare.')
 if(Math.abs(heading)>5)issues.push('Align the nose with the runway using rudder.')
 if(distance>650)issues.push('Long landing. Aim closer to the threshold to leave more braking distance.')
 if(!cleared)issues.push('Read back landing clearance with T before touchdown.')
 return {sink:impact,x:p.x-r.x,speed,ref,hard,issues,cleared,rwy:r.rwy,clock,distance,
  pitch:p.pitch/rad,bank:p.roll/rad,heading,flaps:p.flaps?20:0,power:100*p.throttle,
  crossing,roll:0,elapsed:0,remaining:Math.max(0,1900-distance),brake:null}
}
export function rollout(t,p,r,clock,braking){
 if(t.complete)return
 const d=-(p.z+r.length)
 t.roll=Math.max(t.roll,d-t.distance)
 t.remaining=Math.max(0,1900-d)
 t.elapsed=clock-t.clock
 if(braking&&t.brake==null)t.brake=t.elapsed
 if(p.v<.2||Math.abs(p.x-r.x)>26||r.gate&&p.v<14)t.complete=p.v<.2?'Stopped':Math.abs(p.x-r.x)>26?'Runway exit':'Taxi speed'
}
const fpm=t=>Math.round(-196.85*t.sink)
const direction=(n,unit)=>Math.abs(n)<.05?'Centred':Math.abs(n).toFixed(1)+unit+(n<0?' left':' right')
export function analysis(e,log=false){
 const t=e.touch,c=e.incident
 const safe=value=>String(value).replace(/[<>&]/g,'')
 const incident=c?'<details class="debrief"'+(log?'':' open')+'><summary>'+safe(c.damage)+' · '+safe(c.part)+'</summary>'+
  '<p>'+Number(c.speed)+' kt · '+Number(c.sink)+' fpm down · '+Number(c.pitch)+'° pitch · '+Number(c.bank)+'° bank</p>'+
  '<p>'+Math.round(c.distance)+' m from first contact · '+safe(c.type)+'</p></details>':''
 if(!t)return incident||(log?'':'<p>No runway touchdown recorded</p>')
 const grade=t.hard||t.sink< -3.6?'Hard landing':t.sink< -2?'Firm landing':t.sink< -1?'Normal landing':'Soft landing'
 const brief=grade+' · '+fpm(t)+' fpm descent · '+Math.round(t.speed)+' kt'
 const row=(name,value)=>'<div class="line"><span>'+name+'</span><b>'+value+'</b></div>'
 const rows=t.issues?[
  ['Runway '+t.rwy,t.cleared?'Cleared':'No clearance'],
  ...(t.crossing?[['At 50 ft',t.crossing.speed+' kt · '+fpm(t.crossing)+' fpm down']]:[]),
  ['Touchdown speed',Math.round(t.speed)+' kt · target '+t.ref+' kt'],
  ['Pitch / bank',t.pitch.toFixed(1)+'° / '+t.bank.toFixed(1)+'°'],
  ['Heading error',direction(t.heading,'°')],
  ['Flaps / power',t.flaps+'° / '+Math.round(t.power)+'%'],
  ['Centreline',direction(t.x,' m')],
  ['Past threshold',Math.round(t.distance)+' m'],
  ['First braking',t.brake==null?'None':t.brake.toFixed(1)+' s'],
  [t.complete||'Rollout',Math.round(t.roll)+' m · '+t.elapsed.toFixed(1)+' s'],
  ['Runway remaining',Math.round(t.remaining)+' m']
 ]:[['Centreline',direction(t.x,' m')]]
 if(e.result==='Off runway'&&t.remaining===0)
  rows.push(['Runway overrun',t.brake==null?'No wheel braking':'Brake earlier'])
 const detail=rows.map(a=>row(...a)).join('')+(t.issues||[]).map(s=>'<p>'+s+'</p>').join('')
 const breakdown='<small>Softness '+e.points[0]+'/35 · Center '+e.points[1]+'/25 · Speed '+e.points[2]+'/20 · ATC '+e.points[3]+'/20</small>'
 return incident+'<details class="debrief"'+(log?'':' open')+'><summary>'+brief+'</summary>'+detail+breakdown+'</details>'
}
