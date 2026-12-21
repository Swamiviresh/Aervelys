// A flight strip belongs to one callsign, never to a reused 3-D model.
const orders={
 turnaround:'Turnaround complete',linedUp:'Lined up',ready:'Ready to taxi',connect:'Tug connecting',
 release:'Release brakes',secure:'Set brakes',disconnect:'Tug disconnecting',docking:'Docking',
 taxi:'Taxi via Alpha, hold short',holding:'Hold short',lineup:'Line up and wait',
 roll:'Cleared for takeoff',away:'Climb on runway heading',gone:'Departure handed off',
 approach:'Continue approach',rollout:'Landing roll',vacating:'Vacate runway',
 parked:'At stand',push:'Push and start approved',restart:'Tug clear',
 inbound:'Taxi via Bravo',arrival:'Inbound',departure:'Ready for departure',
 taxiOut:'Taxi to runway',taxiIn:'Taxi to stand',cruise:'En route',goAround:'Go around',
 circuit:'Fly the circuit',landing:'Landing roll',gate:'At stand',stunt:'Aerobatics',
 orbit:'Local circuit',crossing:'Descend across airway',transit:'Maintain cruise'
}
export function flightBoard(){
 const records=new Map(),calls=[]
 let last=null
 function file(key,id,route,priority=1){
  if(!records.has(key))records.set(key,{id,route,priority,history:[],misses:0})
  return records.get(key)
 }
 function issue(f,time,text,broadcast=true){
  if(f.history.at(-1)?.text===text)return
  const call={time,id:f.id,text}
  f.history.push(call)
  if(broadcast){
   calls.unshift(call);calls.length=Math.min(calls.length,60)
   last=call
  }
 }
 function track(f,a,time,state=a.state){
  f.x=a.x;f.y=a.y;f.z=a.z;f.speed=a.v;f.heading=a.heading
  if(state===f.state)return
  f.state=state;f.since=time
  if(state==='goAround')f.misses++
  if(!f.player&&state!=='goAround'){
   issue(f,time,orders[state]||state,['lineup','roll','vacating','push'].includes(state))
  }
 }
 function observe(a,time,sector){
  const state=a.alert||a.id.startsWith('NV')?'crossing':a.jet?'transit':'orbit'
  const key=state==='orbit'?sector+a.id:a.id+(a.cycle??'')
  const f=file(key,a.id,state==='orbit'?sector+' · Local circuit':state==='crossing'?'Crossing airway':'Offshore airway',state==='crossing'?3:1)
  track(f,a,time,state)
 }
 return {file,track,issue,observe,records,calls,get last(){return last}}
}
export function trafficReport(board){
 const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
 const flights=[...board.records.values()].filter(f=>f.state||f.player)
 const row=c=>'<small>'+stamp(c.time)+' · '+c.id+' · '+c.text+'</small>'
 return '<p>Current flight · '+flights.length+' flight records</p><small>Higher priority goes first when runway spacing allows. Open a flight for its instructions.</small>'+
 flights.sort((a,b)=>b.priority-a.priority).map(f=>
  '<details class=flightStrip><summary><b>'+f.id+'</b> · '+(orders[f.state]||f.state||'Ready')+'<small>'+f.route+' · Priority '+f.priority+(f.misses?' · Go-arounds '+f.misses:'')+'</small></summary>'+
  f.history.slice().reverse().map(row).join('')+'</details>').join('')+
  '<p>Recent ATC calls</p>'+board.calls.map(row).join('')
}
