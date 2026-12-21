import {stands} from './operations.js'
import {ports,plan,track} from './routes.js'
import {fleet,knots} from './fleet.js'
const $=id=>document.getElementById(id)
export function setup(start,model,current){
 const from=$('origin'),to=$('dest'),dlg=$('planner'),chart=$('chart')
 from.innerHTML=to.innerHTML=ports.map(a=>'<option value="'+a.id+'">'+a.name+'</option>').join('')
 from.value='1';to.value='2'
 const stand=$('stand'),via=$('via'),level=$('level')
 stand.innerHTML=stands.map(s=>'<option value="'+s.id+'">A'+s.id+(s.bridge?' · Contact':' · Remote')+'</option>').join('')
 stand.value='4';via.value=level.value='0'
 const build=()=>plan(+from.value,+to.value,1,+via.value,+level.value)
 let selecting='to'
 const X=e=>225+e*.00252,Y=n=>97-n*.00368
 function preview(){
  const short=Math.abs(ports[+from.value].east-ports[+to.value].east)<21500
  if(short)via.value='0'
  via.disabled=short
  const r=build(),a=ports[r.from],b=ports[r.to],spec=fleet[model()]
  const nodes=ports.map(p=>{
   const start=p===a,end=p===b
   const x=X(p.east),y=Y(p.north)
   const color=end?'#ffce85':start?'#9affd8':'#e2f1f6'
   return '<g data-port="'+p.id+'" transform="translate('+x+' '+y+')" style="cursor:pointer"><title>'+p.name+' · '+p.landmark+'</title><path d="M-14 5L-12-5 -6-9 3-6 9-11 14-7 12 2 7 6 4 4 -6 9Z" fill="#63968d" opacity=".65" transform="scale('+p.sz+' '+p.sx+')"/><circle r="5" fill="'+color+'" stroke="#0b2531" stroke-width="2"/><text y="'+(p.id%2===0?-15:22)+'" text-anchor="middle" font-family="Cabinet Grotesk" font-size="11" fill="'+color+'">'+p.code+'</text><circle r="15" fill="transparent"/></g>'
  })
  const flight=current?.(),same=flight&&flight.route.from===r.from&&flight.route.to===r.to&&flight.route.via===r.via&&flight.route.level===r.level
  const circuit=same&&flight.p.circuit
  const path=circuit?[flight.p,...circuit.points.slice(circuit.index),{x:r.x,z:-r.length}].map((f,i)=>
   (i?'L':'M')+X(a.east-flight.route.sign*f.z)+' '+Y(a.north-flight.route.sign*f.x)
  ).join(' '):Array.from({length:81},(_,i)=>{
   const s=r.length*i/80
   return (i?'L':'M')+X(a.east+r.sign*s)+' '+Y(a.north-track(r,s)*r.sign)
  }).join(' ')
  chart.innerHTML='<defs><pattern id="grid" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M0 25V0H25" fill="none" stroke="#a9d2de" opacity=".2"/></pattern></defs><rect width="450" height="200" fill="url(#grid)"/><path d="'+path+'" fill="none" stroke="#96ffdb" stroke-width="2"/>'+nodes.join('')+'<text x="420" y="20" fill="#b4d6e1" font-size="11">N ↑</text>'
  const index=same?r.fixes.findIndex(f=>f.s>Math.max(0,-flight.p.z+30)):-1
  const fixes=circuit?[]:r.fixes.slice(1,-1)
  chart.innerHTML+=fixes.map(f=>'<circle cx="'+X(a.east+r.sign*f.s)+'" cy="'+Y(a.north-f.x*r.sign)+'" r="2" fill="#ffce85"/>').join('')
  $('legs').innerHTML='<table><thead><tr><th>FIX</th><th>PHASE</th><th>HDG</th><th>FT</th><th>NM</th></tr></thead><tbody>'+r.fixes.slice(1).map((f,i)=>'<tr class="'+(index===i+1?'nextLeg':'')+'"><td>'+f.id+'</td><td>'+f.phase+'</td><td>'+String(Math.round(f.hdg)%360).padStart(3,'0')+'°</td><td>'+Math.round(f.h*3.281)+'</td><td>'+(f.leg/1852).toFixed(1)+'</td></tr>').join('')+'</tbody></table>'
  $('gate').textContent='Start at stand A'+stand.value+(spec.jet&&!spec.remote&&+stand.value<=6?' · Jet bridge':' · Apron')
  $('brief').textContent=(r.distance/1852).toFixed(1)+' NM   /   '+Math.ceil(r.distance/(spec.cruise*60)+1)+' min   /   RWY '+r.rwy
  $('summary').textContent=b.landmark+' · '+spec.name+' · Rotate at '+knots(spec.rotate)+' kt'
  if(circuit){
   const legs=[...new Set(circuit.points.slice(circuit.index).map(f=>f.leg))]
   $('legs').textContent=legs.join(' → ')
   $('brief').textContent='Go around · '+b.code+' · RWY '+flight.route.rwy
   $('summary').textContent='Left circuit · Read back the new landing clearance with T'
  }
  $('finalOnly').textContent='Practice landing at '+b.name
 }
 chart.onclick=e=>{
  const dot=e.target.closest('[data-port]');if(!dot)return
  const pick=dot.dataset.port
  if(selecting==='to'){to.value=pick;to.onchange();selecting='from'}
  else{from.value=pick;from.onchange();selecting='to'}
 }
 from.onchange=()=>{if(from.value===to.value)to.value=String((+from.value+1)%ports.length);preview()}
 to.onchange=()=>{if(from.value===to.value)from.value=String((+to.value+ports.length-1)%ports.length);preview()}
 $('swap').onclick=()=>{const t=from.value;from.value=to.value;to.value=t;preview()}
 stand.onchange=via.onchange=level.onchange=preview
 $('routeButton').onclick=$('replan').onclick=()=>{
  const flight=current?.(),r=flight?.route
  if(flight?.p.circuit&&!r.length){
   from.value=to.value=String(r.to);via.value=level.value='0'
  }
  if(r?.length){from.value=String(r.from);to.value=String(r.to);via.value=String(r.via);level.value=String(r.level);stand.value=String(r.stand||4)}
  selecting='to';preview();dlg.showModal()
 }
 $('closePlan').onclick=()=>dlg.close()
 function begin(local,gate=false){
  let r=build()
  if(local)r=plan(r.to,r.to,r.sign)
  r.stand=+stand.value;r.gate=gate;dlg.close();start(r,$('wx').value,+$('tod').value,$('cycle').checked,local)
 }
 $('gate').onclick=()=>begin(false,true);$('fly').onclick=()=>begin(false);$('finalOnly').onclick=()=>begin(true)
}
