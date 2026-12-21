import {flightBoard,trafficReport} from './dispatch.js'
import {firstVisit,instructor,lessons} from './tutorial.js'
import {touchdown,rollout} from './debrief.js'
import {apronTraffic} from './apron-traffic.js'
import {simulationClock} from './clock.js'
import {fleet,knots} from './fleet.js'
import {gearLabel,gearWarning,managedGear,moveGear} from './landing.js'
import {freeCamera} from './freecam.js'
import {inputs} from './input.js'
import {stand,atStand,pushTrack,pushStep,airportPoint,dockable,aligned,entry,holding,pavement} from './operations.js'
import {serviceScene} from './services.js'
import {aircraftSound} from './sound.js'
import {strike,beginImpact,advanceImpact,excursion} from './impact.js'
import {impactView} from './impact-view.js'
import {warningSystem} from './warnings.js'
import {duckRadio,transmit,stopRadio,digits,onAir} from './radio.js'
import {minimap} from './minimap.js'
import {lobby} from './lobby.js'
import {missionPlan,load,save} from './career.js'
import * as T from './three.module.min.js'
import {panel} from './panel.js'
import {contacts,occupied,airspace} from './traffic.js'
import {plan,ports,climate,guidance,assist,engage,canEngage,handoff,apFloor} from './routes.js'
import {leftCircuit,circuitTarget,rejoined} from './circuit.js'
import {setup} from './planner.js'
import {scene,renderer,quality,customize,locate,atmosphere,surface,animateFlight,camera,plane,shadow,draw,height} from './world.js'
import {step,spawn,rad} from './flight.js'
const $=id=>document.getElementById(id),k=new Set(),menu=$('menu'),call=$('call'),fmt=Math.round
let free=false,priorView='Chase'
let auto=false,progress=0,stunt=false,expanded=false,lightMode='Auto'
const services=serviceScene(scene,plane)
const warnings=warningSystem(surface),effects=impactView(scene,plane,camera,surface)
let crash=null
let route=plan(1,1),weather='Clear',hour=12,cycle=false,wx,sector=0
const planner=$('planner')
function tower(i){
 const a=ports[i]
 $('station').textContent='●  '+a.name.toUpperCase()+' TOWER'
 $('freq').textContent=a.freq+' MHz'
}
let path,timeline,board,pilotStrip
let mission=-1,crossing=null,touch=null,assisted=false,legal=true
let lesson=null,signals={}
function start(r,w,h,c,local,m=-1,quiet=false){
 leaveTraining()
 try{if(!quiet&&!sound&&!load('muted',false))enableSound()}catch{}
 ui.leave();mission=m;stunt=!!r.stunt;route=r;weather=w;hour=h;cycle=c;reset(!local)
}
setup(start,()=>ui.user().model,()=>!ui.home&&p?{route,p}:null)
const ui=lobby({start,teach,trafficLog:()=>trafficReport(board),quality,paint:customize,reset:()=>{
 leaveTraining()
 setView('Chase')
 route=plan(1,1);stunt=false;mission=-1;reset(false);engine?.mute()
 stopRadio()
}})
let clock=0,traffic=[],waiting=false,readback=false,braking=false
let p,active=false,ended=false,inside=false,mode,clearance=false,audio,engine,sound=false,notice='',until=0
$('stats').innerHTML=['IAS','ALT','V/S','PWR','FLAP','PITCH'].map((n,i)=>'<div><label>'+n+'</label><strong><span id="n'+i+'"></span><em>'+['KT','FT','FPM','%','°','°'][i]+'</em></strong></div>').join('')
$('guide').innerHTML=[['Menu · Autopilot','H · R'],['Fine pitch up / down','X / Z'],['Landing gear · Flaps','G · F'],['Free camera','V'],['Orbit / Free fly','Space'],['Graphics · Engine start','Shift G · I'],['Pitch up / down','S / W'],['Bank left / right','A / D'],['Rudder & steering','Q / E'],['Power up / down','↑ / ↓'],['Wheel brakes','Hold B'],['Flight plan','P'],['Expand map · Lights','M · L'],['ATC reply · Camera · Pause','T · C · Esc']].map(([a,b])=>'<div class=line>'+a+'<kbd>'+b+'</kbd></div>').join('')+'<p>Flight continues when you switch tabs. Use Esc to pause or turn off Run in background in the menu. ATC calls automatically. Press T to acknowledge each clearance. During a traffic climb, fly the assigned altitude manually or let an engaged autopilot follow it after readback. At a stand, use T to confirm readiness and again to release brakes. I starts the engines. When the tug stops, T sets the parking brake. Read back the taxi route with T after disconnect. Use 12–18% power and ease off before turns. Follow the gold line on the map. Give way to moving jets. Stop at the runway hold line. Tower will call once traffic clears. Confirm line-up with T. Line up manually and read back takeoff clearance with T.</p><p>Fly takeoff by hand. Use R above 400 ft for route and approach guidance. Take control at 400 ft. After a go-around, climb on runway heading and follow the updated map. Press R above 400 ft to fly the circuit. ATC calls automatically. Press T to accept the landing clearance. After touchdown, reduce power, brake and acknowledge taxi below 27 kt. Stop nose-in at your stand and press T. Use L for Auto, All or Off. Hold S or W for a loop, A or D for a roll. Combine pitch and roll for a barrel roll. Tap X or Z to trim. Watch airspeed during vertical climbs.</p><p>Use G after liftoff and again well before landing. Wait for GEAR DOWN. Route mode extends gear and flaps before handoff. The Cessna, Kestrel, Twin Otter and Extra have fixed wheels.</p><p>V opens the free camera. Drag to orbit and scroll to zoom. Space switches to free flight for the camera. Drag to look, move with WASD, use Q / E to descend or rise, and hold Shift for speed. Space returns to the aircraft. Flying continues in both views.</p><p>On a standard controller use the left stick to fly, triggers for power, A for radio, B to brake, X for flaps Y for camera and the left bumper for landing gear.</p>'
for(let i=-6;i<=6;i++)$('scale').append(document.createElement('i'))
let groundFlow,holdFor='',groundWait='',trafficId='',missed=false
let lastCall=[],pending='',skyTraffic,lastFix='',vectorTime=0
function promptReply(kind,text,label,...keys){
 pending=kind
 say(text,label,...keys)
}
function monitor(text){
 pending=''
 call.disabled=true
 call.textContent=text
}
function groundHold(stage,id,reason){
 if(groundWait!==stage||trafficId!==id){
  groundWait=stage;trafficId=id
  say('Aervelys 21, hold position. '+reason,'Stand by','holdPosition')
  monitor('Stand by · '+id)
 }
}
function requestPush(){
 const id=groundFlow.pushBlocker()
 if(id)return groundHold('push',id,'Give way to '+id+' on Bravo. Expect pushback.')
 groundWait=trafficId=''
 transition('connect');active=true
 say('Aervelys 21, push and start approved. Stand by for the tug.','Connecting','push')
}
function startup(){
 if(p.power){
  const id=groundFlow.taxiBlocker(p)
  if(id)return groundHold('taxi',id,'Give way to '+id+' on Bravo.')
  groundWait=trafficId=''
  const right=route.sign>0
  promptReply('taxi','Aervelys 21, taxi via Bravo, '+(right?'right':'left')+' on Alpha '+(right?'one':'four')+'. Hold short runway 09.','Read back taxi','taxi'+route.rwy)
 }else{
  say('Tug clear. Start engines.','Start engines · I','tugOff')
  monitor('Start engines · I')
 }
}
function routeLabel(){
 $('routeText').textContent=(p.circuit?'Go around · ':'Plan · '+(route.length?ports[route.from].code+' → ':''))+ports[route.to].code+' · RWY '+route.rwy
}
function orderGoAround(reason){
 mode='arrival';waiting=clearance=readback=false;pending=trafficId='';crossing=null
 missed=true;p.circuit=leftCircuit(route)
 routeLabel()
 say('Aervelys 21, go around. '+reason+' Climb and fly a left circuit.','Go around','go')
 monitor('Go around')
}
function runwayCall(){
 if(missed){
  circuitTarget(p)
  if(!rejoined(p,route))return
  p.circuit=null;missed=false
  routeLabel()
 }
 if(clearance||pending)return
 const land=mode==='arrival',left=p.z+route.length
 if(land&&(left<0||left>4800||Math.abs(p.x-route.x)>Math.max(90,left*.23)||Math.cos(p.heading)<.93)){
  if(waiting){waiting=false;trafficId='';monitor('Rejoin final')}
  return
 }
 const busy=traffic.find(a=>a.surfaceJet&&a.blocking)
 const id=busy?.id||(!land&&groundFlow.departureBlocker())
 if(id){
  if(land&&left<Math.max(320,p.v*7)){
   orderGoAround('Runway occupied by '+id+'.')
   return
  }
  if(!waiting||trafficId!==id){
   waiting=true;trafficId=id
   if(land){
    const reason=busy.state==='approach'?'Number two behind '+id:
     busy.state==='vacating'||busy.state==='rollout'?id+' vacating':id+' departing'
    say('Aervelys 21, continue approach. '+reason+'. Expect late clearance.','Stand by','traffic')
   }
   else if(busy)say('Aervelys 21, hold position. '+id+(busy.state==='approach'?' on final.':' on the runway.'),'Stand by',id==='NB42'?'hold':'standby')
   else say('Aervelys 21, hold position. Departure spacing behind '+id+'.','Stand by','holdPosition')
   monitor('Stand by · '+id)
  }
  return
 }
 waiting=false;trafficId=''
 promptReply('runway',land?'Aervelys 21, wind calm. Runway 09, cleared to land.':'Aervelys 21, wind calm. Runway 09, cleared for takeoff.','Read back to confirm','wind'+windKnots(),(land?'land':'takeoff')+route.rwy)
}
function vector(){
 const g=guidance(p,route),f=g.next
 lastFix=f.id;vectorTime=clock+9
 promptReply('vector','Aervelys 21, fly heading '+degrees(g.bearing)+', cross '+f.id+' at '+feet(f.h)+' feet.','Read back vector','hdg',...digits(degrees(g.bearing)),'cross'+f.id,'alt'+feet(f.h))
}
function levelKey(level){return (level%1000?'half':'level')+Math.floor(level/1000)}
function controlTraffic(){
 const {planes,event}=skyTraffic.step(p,clock,mode==='cruise',point=>surface(point,false))
 traffic.push(...planes)
 const c=skyTraffic.conflict
 if(event==='climb'){
  const dir=c.sign>0?'left to right':'right to left'
  promptReply('climb','Aervelys 21, climb and maintain '+c.level+' ft. '+c.id+' crossing '+dir+', descending.','Accept climb','up',levelKey(c.level),c.sign>0?'crossLeft':'crossRight')
 }else if(event==='clear'){
  say('Traffic clear. Resume planned altitude.','Monitoring','trafficClear')
  monitor('Monitoring');lastFix='';vectorTime=clock+5
 }else if(mode==='cruise'&&!c&&clock>=vectorTime&&route.length+p.z>handoff+8*p.v&&guidance(p,route).next.id!==lastFix)vector()
}

const feet=m=>Math.round(m*3.281/10)*10
const windKnots=()=>Math.round(wx.wind*1.944)
function say(text,action,...clips){
 lastCall=clips
 const wind=windKnots()
 text=text.replace(/(runway )09/gi,(_,prefix)=>prefix+route.rwy)
  .replace('heading 090','heading '+degrees(route.course)).replace('west of',route.sign>0?'west of':'east of')
  .replace('Nova Tower',ports[route.from].name+' Tower')
  .replace(/wind calm/gi,word=>wind?(word[0]==='W'?'Crosswind ':'crosswind ')+wind+(wind===1?' knot':' knots'):word)
 $('msg').textContent=text
 if(pilotStrip)board.issue(pilotStrip,clock,text,false)
 const busy=['push','connect','disconnect','docking','parked'].includes(mode)
 call.disabled=busy;call.innerHTML=action+(busy?' …':' <kbd>T</kbd>')
 if(sound&&!timeline?.catchingUp)transmit(clips,audio)
}
function reset(ground){
 timeline?.reset()
 crash=null;effects.clear();warnings.reset();duckRadio(false)
 document.body.classList.toggle('impact',false)
 if(free)setView('Chase')
 if(!ground&&route.length)route=plan(route.to,route.to,route.sign)
 if(!inside)camera.rotation.set(0,0,0,'YXZ')
 crossing=null;touch=null;assisted=false;legal=true;auto=false;progress=0;path=null;stopRadio();locate(route);sector=0;wx=climate(weather,hour,cycle,0);tower(route.from)
 $('runway').textContent='Restart on runway '+route.rwy
 pending='';lastFix='';vectorTime=0;skyTraffic=airspace(route)
 clock=0;traffic=contacts(0);waiting=readback=braking=false
 menu.close();k.clear();p=spawn(ground,ui.user().model);if(mission===6){p.power=0;p.throttle=0;p.y=p.spec.jet?430:260;p.flaps=false;p.v=p.spec.ref*1.16;}active=ended=clearance=false;notice='';until=0;mode=ground?'departure':'arrival'

 routeLabel()
 board=flightBoard()
 pilotStrip=board.file('player','Aervelys 21',ports[route.from].code+' → '+ports[route.to].code+' · RWY '+route.rwy,3)
 pilotStrip.player=true
 groundFlow=apronTraffic(route,ground&&route.gate?'gate':mode,false,undefined,board)
 $('otherCall').textContent=''
 holdFor=groundWait=trafficId='';missed=false
 traffic.push(...groundFlow.list())
 if(stunt&&!ground){
  if(p.spec.gearTime){p.gear=0;p.gearDown=false}
  p.y=1780;p.z=4100;p.v=p.spec.cruise;p.throttle=1.04*(p.v/p.spec.ref)**2/p.power;p.vy=0;p.flaps=false;p.freestyle=true
  mode='stunt';active=true;traffic=[]
  say('Stunt area open. Hold A or D to roll. Hold S to loop. Call Tower to return.','Join circuit','stunt')
  flash('Free aerobatics · S + D for a barrel roll')
  return
 }
 stunt=false
 if(ground&&route.gate){
  mode='gate';active=true;braking=true;atStand(p,route)
  groundRadio(route.from)
  promptReply('push','Stand '+standName()+' · Aervelys 21, confirm ready for pushback.','Confirm ready','ready')
  return
 }
 active=!ui.home
 braking=ground
 runwayCall()

}
function groundRadio(index){
 $('station').textContent=ports[index].name.toUpperCase()+' GROUND'
 $('freq').textContent='121.80 MHz'
}
function flash(t){notice=t;until=performance.now()+4500}
function takeControl(){
 if(!auto)return
 auto=false;k.clear()
 if(mode==='landing')braking=false
 flash('Autopilot off · Manual control')
}
function autopilot(){
 if(auto)return takeControl()
 if(mission>=5)return flash('Manual flight required for this mission')
 if(ended)return
 if(!['cruise','arrival'].includes(mode)||!engage(p,route)){
  return flash(p.ground||p.y<=apFloor?'AP available above 400 ft':'AP unavailable · Check route alignment')
 }
 k.clear();braking=false;auto=active=assisted=true
 flash('Route active · R or flight controls to disconnect')
}
$('autoPilot').onclick=autopilot
function ignition(){
 if(!['gate','connect','release','push','secure','disconnect','ready'].includes(mode))return
 if(p.power)return flash('Engines running')
 if(mode==='gate'||mode==='connect')return flash('Wait for ground crew to clear the stand')
 p.power=p.spec.power
 if(mode==='ready')startup()
 flash('Engines running · Idle')
}
const standName=()=> 'A'+stand(route).id
function transition(state){mode=state;progress=0}
// Only a pilot response changes permission. Eligibility and radio calls
// are driven by the flight loop, including when sound is muted.
function radio(){
 if(lesson&&mode==='stunt')return
 if(menu.open||planner.open||$('sheet').open||ended)return
 if(mode==='stunt'){
  mode='arrival';p.freestyle=stunt=false
  say('Aervelys 21, join the circuit. Report final runway 09.','Monitoring','join'+route.rwy)
  monitor('Monitoring');return
 }
 if(!pending)return
 const kind=pending
 pending=''
 if(kind==='push'){
  requestPush()
 }else if(kind==='release'){
  braking=false;path=pushTrack(p,route);transition('push')
  say('Brakes released. Pushing back, facing '+(route.sign>0?'west':'east')+'.','Pushing','push'+route.rwy)
 }else if(kind==='secure'){
  braking=true;transition('disconnect')
  say('Parking brake set. Disconnecting tow bar.','Disconnecting','disconnect')
 }else if(kind==='runway'){
  if(occupied(traffic)){runwayCall();return}
  clearance=readback=active=true;braking=false
  const land=mode==='arrival'
  say(land?'Cleared to land, runway 09, Aervelys 21.':'Cleared for takeoff, runway 09, Aervelys 21.','Confirmed',(land?'readLand':'readTakeoff')+route.rwy)
  monitor('Clearance confirmed')
 }else if(kind==='park'){
  if(!dockable(p,route))return monitor('Stop at '+standName())
  p.throttle=p.v=p.power=0;braking=true;transition('docking')
  say('Parking brake set. Engines off. Chocks in.','At stand','park')
 }else{
  if(kind==='taxi'||kind==='resumeTaxi'){mode='taxiOut';braking=false}
  if(kind==='line'){
   if(occupied(traffic)||!holding(route,airportPoint(route,p))||p.v>1)return monitor('Hold short')
   mode='lineup';braking=false
  }
  if(kind==='vacate'){mode='taxiIn';braking=false}
  if(kind==='climb'&&skyTraffic.conflict){skyTraffic.conflict.accepted=true;signals.trafficRead=true}
  monitor('Acknowledged')
  if(sound)transmit(kind==='climb'&&skyTraffic.conflict?['rogerClimb',levelKey(skyTraffic.conflict.level),'call']:['confirm'],audio)
 }
}
call.onclick=radio
function show(title,done=false){
 warnings.silence();duckRadio(false)
 $('report').innerHTML=''
 $('courseNext').hidden=true
 if(done&&lesson){
  $('coach').hidden=true
  if(!crash&&((lesson.id===6&&touch&&clearance&&mode==='landing'&&p.v<.2)||(lesson.id===8&&mode==='parked'))){
   ui.completeLesson(lesson.id)
   $('courseNext').hidden=false
   $('courseNext').textContent='Next · '+lessons[lesson.id+1][0]
   if(lesson.id===8)title='Stand secured · Lesson complete'
  }
 }
 if(done&&!ended&&lesson?.id!==8)ui.finish({touch,incident:crash?.report,seconds:clock,route,mission,assisted,authorized:legal&&clearance,result:title,stopped:(mode==='landing'||mode==='parked')&&p.v<.2&&!!touch},!!lesson)
 $('approach').textContent=lesson?'Restart lesson':mission>=0?'Retry mission':'Restart on final approach'
 $('runway').style.display=lesson||mission>=0?'none':'flex'
 ended=done;engine?.mute();k.clear();$('title').textContent=title;$('start').hidden=done;$('start').style.display=done?'none':'flex';$('guide').style.display=done?'none':'block';menu.showModal()
}
$('start').onclick=()=>menu.close();$('pause').onclick=()=>show('Flight paused');$('help').onclick=()=>{k.clear();ui.controls()}
$('approach').onclick=()=>lesson?teach(lesson.id):mission>=0?start(...missionPlan(mission)):reset(false);$('runway').onclick=()=>reset(true)
menu.oncancel=e=>{if(ended)e.preventDefault()}
$('map').onclick=$('mapButton').onclick=()=>{
 expanded=!expanded;document.body.classList.toggle('expanded',expanded)
 $('mapButton').setAttribute('aria-pressed',String(expanded))
}
$('lights').onclick=()=>{
 signals.lights=true
 lightMode=lightMode==='Auto'?'All':lightMode==='All'?'Off':'Auto'
 $('lights').setAttribute('aria-pressed',String(lightMode==='All'))
 $('lights').title='Exterior lights · '+lightMode+' (L)'
 flash('Exterior lights · '+lightMode)
}
$('power').oninput=()=>{takeControl();p.throttle=Number($('power').value)/100;active=true}
$('flap').onclick=()=>{takeControl();p.flaps=!p.flaps}
$('brake').onclick=()=>{takeControl();if(p.ground){if(['gate','connect','release','secure','disconnect','ready','docking'].includes(mode))return flash('Use T for the ground crew');braking=!braking;active=true}else flash('Wheel brakes available on the ground')}
$('gear').onclick=()=>{
 if(!p.spec.gearTime)return flash('This aircraft has fixed landing gear')
 if(p.ground)return flash('Landing gear locked on the ground')
 takeControl()
 p.gearDown=!p.gearDown
 flash(p.gearDown?'Extending landing gear':'Retracting landing gear')
}
const ready=()=>!menu.open&&!planner.open&&!ui.paused
const lens=freeCamera(renderer.domElement,camera,()=>free&&ready(),position=>surface(position,false))
function freeTools(){
 $('freeHint').textContent=lens.detached?'Drag to look · WASD move · Q / E height':'Drag to orbit · Scroll to zoom'
 $('detach').innerHTML=(lens.detached?'Follow aircraft':'Free fly')+' <kbd>Space</kbd>'
}
function setView(name){
 if(name==='Free'&&!free)priorView=inside?'Pilot':'Chase'
 if(free&&name==='Chase')camera.rotation.set(p.pitch,-p.heading,0,'YXZ')
 free=name==='Free';inside=name==='Pilot'
 lens.clear()
 if(free){lens.orbit(p);freeTools()}
 $('freeTools').hidden=!free
 document.body.classList.toggle('pilot',inside)
 document.body.classList.toggle('freeCam',free)
 $('cam').textContent=name;$('nose').hidden=!inside
}
$('view').onclick=()=>setView(inside?'Free':free?'Chase':'Pilot')
$('exitFree').onclick=()=>setView(free?priorView:'Free')
$('detach').onclick=()=>{
 if(!free)return
 k.clear()
 if(lens.detached)lens.orbit(p)
 else lens.detach()
 freeTools()
 renderer.domElement.focus?.({preventScroll:true})
}
function enableSound(){
 if(!window.AudioContext)return
 if(!audio){audio=new AudioContext();engine=aircraftSound(audio)}
 warnings.prepare(audio)
 audio.resume().catch(()=>{})
 sound=true
 $('wave').setAttribute('d','M16 8q4 4 0 8M19 5q7 7 0 14')
 $('sound').setAttribute('aria-pressed','true')
}
$('sound').onclick=()=>{
 if(sound){
  engine.mute();warnings.silence();duckRadio(false);sound=false;stopRadio()
  $('wave').setAttribute('d','m16 10 5 5m0-5-5 5')
  $('sound').setAttribute('aria-pressed','false')
 }else{
  enableSound()
  if(sound&&!ui.home&&lastCall.length)transmit(lastCall,audio)
 }
 save('muted',!sound)
}
onkeydown=e=>{
 if(menu.open||planner.open||$('sheet').open||e.metaKey||e.altKey)return
 if(crash&&!ui.home&&!['Escape','KeyB'].includes(e.code))return
 if(e.code==='KeyH'&&!e.repeat){k.clear();ui.drawer();return}
 if(e.code==='KeyG'&&(e.shiftKey||ui.home)&&!e.repeat){k.clear();ui.settings();return}
 if(ui.home){if(e.code==='KeyP')$('free').click();return}
 if(e.code==='Escape'){e.preventDefault();show('Flight paused');return}
 if(free&&e.code==='Space')e.preventDefault()
 if(e.repeat)return
 if(lesson){signals.key=e.code;if(!sound&&!load('muted',false))try{enableSound()}catch{}}
 if(lesson?.done)return
 if(e.code==='KeyV')return $('exitFree').click()
 if(free&&e.code==='Space')return $('detach').click()
 if(free&&lens.key(e))return
 if(e.code==='KeyG')return $('gear').click()
 if(e.code==='KeyI')return ignition()
 if(e.code==='KeyL')return $('lights').click()
 if(e.code==='KeyR')return autopilot()
 if(e.code==='KeyP'){k.clear();return $('routeButton').click()}
 if(e.code==='KeyM')return $('mapButton').click()
 if(e.code==='KeyT')return radio()
 if(e.code==='KeyC')return $('view').click()
 if(e.code==='KeyF'){takeControl();p.flaps=!p.flaps;return}
 if(['KeyX','KeyZ','KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','KeyB','Equal','Minus','ArrowUp','ArrowDown'].includes(e.code)){
 takeControl();e.preventDefault();k.add(e.code);active=true}
}
onkeyup=e=>k.delete(e.code)
function collide(hit,local){
 crash=beginImpact(p,hit,local,wx.wet)
 auto=false;active=true;mode='impact';lastCall=[];pending='';call.disabled=true
 stopRadio();warnings.reset();duckRadio(false);setView('Chase')
 document.body.classList.toggle('impact',true)
}
function update(dt){
 clock+=dt;wx=climate(weather,hour,cycle,clock)
 if(crash){
  // Keep traffic moving during the incident, without another clearance.
  traffic=contacts(clock)
  if(sector)traffic=traffic.map(a=>({...a,x:a.x+route.x,z:a.z-sector}))
  if(stunt)traffic=[]
  else traffic.push(...groundFlow.step(dt,p,mode),...skyTraffic.step(p,clock,false,point=>surface(point,false)).planes)
  if(advanceImpact(crash,p,dt,surface,k.has('KeyB')||p.stick?.brake))show(crash.report.reason,true)
  return
 }
 if(mode==='cruise'&&route.length+p.z<=handoff){
  sector=route.length;mode='arrival'
  for(const f of board.records.values())if(f.route.startsWith(ports[route.from].code+' · ')&&!f.player)f.state='Handed off'
  groundFlow=apronTraffic(route,mode,true,undefined,board,clock);holdFor=trafficId='';missed=false
  pending='';clearance=readback=waiting=false;tower(route.to)
  flash(auto?'AP approach · Manual at 400 ft':'Contact Tower')
 }
 if(auto&&!canEngage(p,route))takeControl()
 traffic=contacts(clock)
 if(sector)traffic=traffic.map(a=>({...a,x:a.x+route.x,z:a.z-sector}))
 if(stunt)traffic=[]
 if(!stunt){
  traffic.push(...groundFlow.step(dt,p,groundWait==='crossing'||pending==='resumeTaxi'?'holdTurn':mode,mode==='arrival'&&(clearance||pending==='runway')))
  controlTraffic()
  for(const a of traffic)if(!a.surfaceJet)board.observe(a,clock,ports[sector?route.to:route.from].code)
 }
 board.track(pilotStrip,p,clock,missed?'goAround':mode)
 if(groundWait==='push')requestPush()
 else if(groundWait==='taxi')startup()
 if(mode==='taxiOut'&&!pending){
  // Keep Bravo traffic upstream of the turn while a departure crosses
  // Alpha. Release it by radio once the conflicting tail is clear.
  const e=entry(route),a=airportPoint(route,p),distance=(e-a.z)*route.sign
  const cross=groundFlow.turnBlocker()
  if(groundWait==='crossing'){
   if(!cross){
    groundWait=trafficId=''
    promptReply('resumeTaxi','Aervelys 21, continue via Bravo. Hold short runway 09.','Read back taxi','taxi'+route.rwy)
   }
  }else if(cross&&a.x>183&&distance>55&&distance<80+p.v*p.v/8){
   braking=true
   groundHold('crossing',cross,'Hold on Bravo. '+cross+' crossing ahead.')
  }
 }
 if(mode==='departure'||mode==='arrival')runwayCall()
 if(mode==='taxiOut'&&holding(route,airportPoint(route,p))&&p.v<=1&&!pending){
  tower(route.from);braking=true
  const busy=traffic.find(a=>a.surfaceJet&&a.blocking)
  if(busy){
   if(holdFor!==busy.id){
    holdFor=trafficId=busy.id
    say('Aervelys 21, hold position. Runway 09 traffic · '+busy.id+'.','Hold short','standby')
    monitor('Hold short · '+busy.id)
   }
  }else{
   holdFor=trafficId=''
   promptReply('line','Aervelys 21, runway 09, line up and wait.','Read back line-up','line'+route.rwy)
  }
 }
 if(mode==='landing'&&route.gate&&p.v<14&&!pending){
  groundRadio(route.to)
  promptReply('vacate','Aervelys 21, vacate '+(route.sign>0?'right':'left')+', taxi via Bravo to stand '+standName()+'.','Read back taxi','vacate'+route.rwy,standName())
 }
 if(mode==='taxiIn'&&dockable(p,route)&&!pending){
  braking=true
  promptReply('park','Aervelys 21, set parking brake and shut down engines.','Confirm shutdown','parkNow')
 }
 if(['gate','connect','release','push','secure','disconnect','ready','docking','parked'].includes(mode)){
  p.throttle=0
  if(mode==='push'){
   if(pushStep(p,path,braking||p.stick?.brake||k.has('KeyB'),dt)){
    transition('secure');promptReply('secure','Pushback complete. Set parking brake.','Set park brake','complete')
   }
  }else if(['connect','disconnect','docking'].includes(mode)){
   progress=Math.min(1,progress+dt/(mode==='disconnect'?5:8))
   if(progress===1){
    if(mode==='connect'){
     mode='release';promptReply('release','Tow bar connected, area clear. Release brakes.','Release brakes','connect')
    }else if(mode==='disconnect'){
     mode='ready';startup()
    }else{
     mode='parked';return show('Parked at stand '+standName(),true)
    }
   }
  }
  return
 }
 if((mode==='departure'&&!clearance)||holdFor||groundWait==='crossing'||pending==='resumeTaxi'||pending==='line'||pending==='park'){
  p.throttle=0;braking=true
 }
 if(braking&&!p.ground)braking=false
 if(auto)managedGear(p,route)
 moveGear(p,dt)
 p.taxi=['taxiOut','lineup','taxiIn'].includes(mode)
 if(mode==='arrival'&&!p.ground){
  if(p.y>15.24)crossing=null
  else if(!crossing)crossing={speed:knots(p.v),sink:p.vy}
 }
 let impact
 if(auto)assist(p,route,wx,dt,skyTraffic.conflict?.accepted?skyTraffic.conflict.target:null)
 else step(p,braking?new Set([...k,'KeyB']):k,dt,-Infinity)
 if(auto&&p.y<=apFloor){
  takeControl();p.pitchRate=0;flash('400 ft · Your controls')
 }
 if(!p.ground){p.x+=wx.wind*dt;p.vy+=wx.wet*Math.sin(clock*2.27)*.64*dt}
 const a=airportPoint(route,p,!!sector)
 const hit=strike(p,a,surface,traffic)
 if(hit&&!hit.landing)return collide(hit,a)
 if(hit?.landing){
  impact=p.vy;p.y=0;p.ground=true;p.vy=0;p.stall=false
 }
 warnings.check(p,route,missed?'goAround':mode,clock,sound&&!timeline?.catchingUp&&!timeline?.away,wx)
 if(p.ground&&mode==='departure'&&p.v>1&&occupied(traffic)){legal=false;flash('Runway occupied · Brake now')}
 if(p.ground){
  if(p.taxi||mode==='landing'&&route.gate){
   if(a.x>375||a.x< -42||a.z>110||a.z< -2010)return collide(excursion(p,a),a)
   if(!pavement(a))p.v=Math.max(0,p.v-dt*.52)
   if(mode==='taxiOut'&&a.x<49){legal=false;return show('Runway incursion · Hold short for clearance',true)}
   if(mode==='lineup'&&aligned(p)&&p.v<1){mode='departure';braking=true;runwayCall()}
  }else if(Math.abs(a.x)>26||a.z>10||a.z< -1910)return collide(excursion(p,a),a)
 }
 const east=ports[route.from].east+(route.sign<0?1900:0)-p.z*route.sign,north=ports[route.from].north-p.x*route.sign
 if(Math.abs(north)>58000||Math.abs(east)>103000||p.y>20500)return show('Outside Asteria airspace',true)
 if(impact!==undefined){
  waiting=missed=false;trafficId='';p.circuit=null;routeLabel()
  pending='';touch=touchdown(p,route,impact,clock,clearance,crossing)
  mode='landing';p.pitchRate=0
  p.roll=0;p.pitch=Math.max(0,Math.min(p.pitch,.075))
  say((clearance?'Aervelys 21, welcome to '+ports[route.to].name+'.':'Landed without clearance.')+(route.gate?' Contact Ground when able.':' Reduce power and brake to a stop.'),route.gate?'Slow to 27 kt':'Brake to stop',clearance?'welcome'+route.to:'noClear',route.gate?'ground':'stop')
  monitor(route.gate?'Slow to 27 kt':'Brake to stop')
 }
 if(mode==='landing'&&p.ground&&touch)rollout(touch,p,route,clock,braking||k.has('KeyB')||p.stick?.brake)
 if(mode==='landing'&&!p.ground)orderGoAround('Airborne again.')
 if(mode==='landing'&&p.v<.2&&!route.gate)return show(clearance?'Landing complete':'Stopped without clearance',true)
 if(!p.ground&&mode==='departure'){
  if(!clearance)legal=false
  mode=route.length?'cruise':'arrival';pending='';waiting=readback=false;vectorTime=clock+9;lastFix=route.fixes[1]?.id
  say((clearance?'Aervelys 21, airborne. ':'Unauthorized departure. ')+(route.length?'Proceed to '+route.fixes[1].id+'. Climb to '+feet(route.cruise)+' feet.':'Fly a left circuit. Report final runway 09.'),route.length?'Read back climb':'Monitor tower',clearance?'airborne':'illegal',...(route.length?[route.fixes[1].id,'alt'+feet(route.cruise)]:['circuit'+route.rwy]))
  if(route.length){
   pending='vector'
   $('station').textContent='●  ASTERIA CENTER'
   $('freq').textContent='125.40 MHz'
  }else monitor('Fly circuit')
  clearance=false
 }
 if(mode==='arrival'&&!missed&&p.z+route.length<0&&(clearance||pending==='runway'||waiting)&&p.y>38)orderGoAround('Threshold passed high.')
}
function degrees(a){return String((fmt(a)%360+360)%360).padStart(3,'0')}
function hint(g){
 const a=airportPoint(route,p,!!sector)
 const spec=p.spec
 if(p.stall&&!p.ground)return 'STALL · Lower nose and add power'
 if(groundWait)return (groundWait==='push'?'Pushback':'Taxi')+' on hold · '+trafficId
 if(missed&&mode==='arrival'){
  const f=p.circuit.points[p.circuit.index]
  const heading=route.course+Math.atan2(f.x-p.x,p.z-f.z)/rad
  return 'GO AROUND · '+(auto?'AP · ':p.y>apFloor&&mission<5?'R AP · ':'')+f.leg+' '+degrees(heading)+'° · '+feet(f.h)+' ft'
 }
 if(holdFor)return 'Hold short · '+holdFor+' · Wait for Tower'
 if(pending==='resumeTaxi')return 'T read back · Continue taxi'
 if(pending==='line')return 'T confirm line-up'
 if(p.ground&&(mode==='taxiIn'||mode==='taxiOut')){
  const ahead=traffic.find(a=>{
   if(!a.surfaceJet||a.parked||a.y>10)return false
   const dx=a.x-p.x,dz=a.z-p.z
   const forward=dx*Math.sin(p.heading)-dz*Math.cos(p.heading)
   return forward>0&&forward<75+p.spec.nose&&Math.abs(dx*Math.cos(p.heading)+dz*Math.sin(p.heading))<34
  })
  if(ahead)return 'B brake · Give way to '+ahead.id
 }
 if(waiting)return trafficId+(p.ground?' · Hold position':' · Continue approach')
 if(mode==='arrival'&&p.y<5&&p.vy<0)return 'Flare gently · S nose up · ↓ idle'
 if(pending==='runway')return 'T read back · '+(p.ground?'Takeoff':'Landing')+' RWY '+route.rwy
 const c=skyTraffic.conflict
 if(c)return (c.accepted?'':'T confirm · ')+(p.y*3.281<c.level-60?'Climb':'Maintain')+' '+c.level+' ft · '+c.id
 if(performance.now()<until)return notice
 if(mode==='gate')return 'Stand '+standName()+' · T confirm ready'
 if(mode==='connect')return (spec.jet&&!spec.remote&&stand(route).bridge?'Bridge retracting':'Tug approaching')+' · Brakes set'
 if(mode==='release')return 'T release parking brake · I start engines'
 if(mode==='push')return (k.has('KeyB')||braking?'Paused':'Pushback · '+Math.ceil(path.length-path.distance)+' m')+(p.power?' · B hold':' · I start engines')
 if(mode==='secure')return 'T set parking brake for disconnect'
 if(mode==='disconnect')return 'Hold · Tug disconnecting'
 if(mode==='ready')return p.power?'T read back taxi':'I start engines'
 if(mode==='docking'||mode==='parked')return spec.jet&&!spec.remote&&stand(route).bridge?'Engines off · Bridge docking':'Engines off · Ground crew arriving'
 if(mode==='taxiIn'||mode==='taxiOut'||mode==='lineup'){
  if(mode==='taxiIn'&&dockable(p,route))return 'T set brakes and shut down'
  if(!pavement(a))return 'Off pavement · Return to the yellow line'
  if(mode==='taxiOut'&&holding(route,a))return p.v>1?'B stop · '+Math.max(0,fmt(a.x-54-spec.nose))+' m to hold line':'Hold short · Wait for Tower'
  if(mode==='lineup')return 'Line up · '+degrees(route.course)+'° · B stop'
  if(knots(p.v)>20)return 'Slow down · B brake'
  if(mode==='taxiIn'&&a.x>235){
   const off=stand(route).z-a.z
   if(Math.abs(off)>5)return standName()+' · '+fmt(Math.abs(off))+' m '+(off>0?'right':'left')+' of nose'
   if(a.x+spec.nose>337)return 'B stop · T secure at '+standName()
   return standName()+' · '+fmt(344-spec.nose-a.x)+' m to nose stop'
  }
  if(mode==='taxiOut'&&Math.abs(a.z-entry(route))<90){
   if(a.x<190)return 'B hold short · '+Math.max(0,fmt(a.x-54-spec.nose))+' m to line'
   return (route.sign>0?'Right':'Left')+' to runway '+route.rwy+' · '+fmt(Math.abs(a.z-entry(route)))+' m'
  }
  return (mode==='taxiIn'?'To '+standName():'Bravo')+' · ↑ ↓ power · Q E steer · B brake'
 }
 if(mode==='departure'){
  if(!readback)return 'Wait for Tower'
  return p.v>=spec.rotate?'S rotate · Aim for 10° nose up':'Full power · Rotate at '+knots(spec.rotate)+' kt'
 }
 if(mode==='landing')return route.gate&&p.v<14?'T taxi to '+standName():'↓ Idle · Hold B to brake'
 if(mode==='stunt')return fmt(p.pitch/rad)+'° pitch · '+fmt(p.roll/rad)+'° bank'+(lesson?'':' · T return')
 if(mode==='cruise'){
  if(pending==='vector'&&p.y>122&&g.remaining>5400)return 'T read back · '+g.next.id+' · '+degrees(g.bearing)+'°'
  if(auto&&g.remaining<5400)return 'AP approach · Manual at 400 ft · '+knots(spec.ref)+' KT'
  if(p.y<122)return 'Climb to 400 ft'+(spec.gearTime&&p.gearDown?' · G gear up':'')
  return (auto?'AP · ':mission<5?'R route · ':'')+g.next.id+'  '+degrees(g.bearing)+'° · '+g.fixNm.toFixed(1)+' NM · '+fmt(g.next.h*3.281)+' FT'
 }
 if(auto)return 'AP approach · Manual at 400 ft · '+knots(spec.ref)+' KT'
 if(!active)return 'Approach · '+knots(spec.ref)+' KT'
 if(g.remaining< -100)return 'Fly circuit · Return '+degrees(g.bearing)+'°'
 const delta=fmt(p.y*3.281-g.alt)
 const slope=Math.abs(delta)<19?'On slope':Math.abs(delta)+' ft '+(delta>0?'high':'low')
 return (mission===6?'Glide · ':!clearance?'Await Tower · ':!readback?'T read back · ':'')+slope+' · '+knots(spec.ref)+' KT · '+degrees(g.bearing)+'°'
}
const vec=new T.Vector3(),chase=new T.Quaternion(),back=new T.Vector3(0,0,1)
function render(dt=1/60){
 if(ui.home){
  services()
  const t=performance.now()/1000
  plane.visible=true;shadow.visible=false;plane.position.set(0,295,1850)
  const model=ui.user().model,spec=fleet[model],portrait=camera.aspect<=1.05
  const a=.87+.085*Math.sin(t*.12)
  plane.rotation.set(.055,spec.jet?3.215:3.325,-.057+.035*Math.sin(t*.3),'YXZ')
  animateFlight({...p,spec,ground:false,y:295,gear:spec.gearTime?0:1,flaps:false,throttle:.46},k,[],t)
  const zoom=(model===5?14.25:spec.jet?13.7:model===4?13.2:15.1)*spec.zoom*Math.max(.9,(portrait?1.03:1.58)/camera.aspect)
  camera.position.set(zoom*Math.sin(a),295+zoom*.315,1850+zoom*Math.cos(a))
  camera.lookAt(plane.position)
  camera.rotateY(portrait?-.012:Math.min(.28,camera.aspect*.133))
  if(portrait)camera.rotateX(-.204)
  atmosphere(climate('Clear',15.6,false,t),t);draw();return
 }

 services(p,route,!!sector,mode,progress,crash?'Off':lightMode,wx,clock)
 animateFlight(p,k,traffic,clock);plane.visible=!inside
 plane.position.set(p.x,p.y+p.spec.eye,p.z);plane.rotation.set(p.pitch,-p.heading,-p.roll,'YXZ')
 shadow.visible=!crash&&!renderer.shadowMap.enabled&&p.y<20&&(p.ground||p.z+sector<0&&p.z+sector>-1900);shadow.position.set(p.x+p.y*.55,.22,p.z+p.y*.28)
 const ang=p.heading
 if(crash)effects.frame(crash,p,ended||!ready()?0:dt,wx.wet)
 else if(free)lens.frame(plane.position,dt)
 else if(inside){
  camera.position.copy(plane.position).add(vec.fromArray(p.spec.deck??[0,p.spec.jet?1.2:.64,p.spec.jet?-15:-.65]).applyQuaternion(plane.quaternion))
  camera.quaternion.copy(plane.quaternion);camera.rotateX(-.095)
 }else if(['gate','connect','release','push','secure','disconnect','parked','docking'].includes(mode)){
  // Left rear quarter keeps both the forward door and the tug in view.
  const d=Math.max(17,15/camera.aspect)*p.spec.zoom
  camera.position.copy(plane.position).add(vec.set(-.81*d,.47*d,.7*d).applyQuaternion(plane.quaternion))
  camera.lookAt(vec.set(0,0,-p.spec.nose*.12).applyQuaternion(plane.quaternion).add(plane.position))
 }else{
  // Transport the chase camera through the loop. Horizon correction fades
  // near vertical so the camera never changes sides at the top of a climb.
  if(p.ground)camera.rotation.set(0,-p.heading,0,'YXZ')
  const behind=vec.set(0,0,1).applyQuaternion(plane.quaternion)
  const camBack=back.set(0,0,1).applyQuaternion(camera.quaternion)
  camera.quaternion.premultiply(chase.setFromUnitVectors(camBack,behind))
  const rollError=new T.Euler().setFromQuaternion(camera.quaternion,'YXZ').z
  camera.rotateZ(-rollError*.13*Math.cos(p.pitch)**2)
  const d=Math.max(17,13.2/camera.aspect)*p.spec.zoom
  // Raise the ground chase view near the terminal to clear the hangar roof.
  const apron=p.ground?Math.min(1,Math.max(0,(Math.abs(p.x-(sector?route.x:0))-55)/100)):0
  const lift=.22+apron*.26
  camera.position.copy(plane.position).add(vec.set(0,lift*d,d).applyQuaternion(camera.quaternion))
  camera.rotateX(.08155-Math.atan(lift))
 }
 atmosphere(wx,clock);draw()
 const g=guidance(p,route)
 const mins=Math.floor(wx.hour*60)
 $('met').textContent=String(Math.floor(mins/60)).padStart(2,'0')+':'+String(mins%60).padStart(2,'0')+' · '+wx.label+' · '+fmt(wx.wind*1.944)+' KT'+(wx.wind>.1?' →':'')
 let heading=(route.course+ang/rad%360+360)%360
 $('hdg').textContent=String(fmt(heading)%360).padStart(3,'0')+'°'
 if(inside){
 panel(p,$('hdg').textContent)
 $('brake').textContent=(braking||k.has('KeyB'))?'BRAKE ON':'BRAKE'
 }
 const recent=board.last
 const other=recent&&clock-recent.time<8?recent.id+' · '+recent.text:''
 if($('otherCall').textContent!==other)$('otherCall').textContent=other
 minimap($('scope'),p,traffic,route,mode,expanded,!!sector,trafficId)
 Array.from($('scale').children).forEach((el,i)=>{let a=Math.floor(heading/5)*5+(i-6)*5;el.style.left=160+(a-heading)*6+'px';el.textContent=a%10?'╷':(({0:'N',90:'E',180:'S',270:'W'})[(a+360)%360]??(a+360)%360)+'\n│'})
 ;[fmt(p.v*1.944),fmt(p.y*3.281),fmt(p.vy*19.685)*10,fmt(p.throttle*100),p.flaps?20:0,fmt(p.pitch/rad)].forEach((v,i)=>$('n'+i).textContent=v)
 $('marker').hidden=true
 let msg=crash?'':hint(g)
 const label=gearLabel(p),warn=gearWarning(p)
 const gear=$('gear')
 $('gearText').textContent='GEAR '+label.toUpperCase()
 gear.setAttribute('data-state',warn?'warning':label.toLowerCase())
 gear.setAttribute('aria-label','Landing gear '+label)
 gear.setAttribute('aria-pressed',String(p.gearDown))
 if(warn)msg=p.gearDown?'GEAR IN TRANSIT · Check before landing':'GEAR UP · Press G to lower landing gear'
 $('autoPilot').setAttribute('aria-pressed',String(auto))
 $('autoPilot').textContent=auto?'AP ON':'AP'
 $('autoPilot').setAttribute('aria-disabled',String(!auto&&(!['cruise','arrival'].includes(mode)||mission>=5||!canEngage(p,route))))
 $('lights').style.opacity=lightMode==='Off'?'.48':'1'

 if(!ready())warnings.silence()
 duckRadio(warnings.speaking)
 if(warnings.banner)msg=warnings.banner
 if(crash)msg=crash.report.reason+' · '+(crash.airborne?'Airborne':Math.round(crash.report.distance)+' m')
 $('banner').setAttribute('data-alert',String(!!warnings.banner||!!crash))
 $('banner').hidden=!msg;$('banner').textContent=msg
 engine?.frame(p,mode,inside,camera.position.distanceTo(plane.position),traffic,onAir()||warnings.speaking,clock,sound&&active&&ready()&&!ended,crash)
}
function leaveTraining(){
 if(!lesson)return
 lesson=null
 $('coach').hidden=$('planHelp').hidden=true
 document.body.classList.toggle('training',false)
 document.body.classList.toggle('drill',false)
 if(expanded)$('mapButton').click()
}
function teach(id,initial=false){
 leaveTraining()
 if(expanded)$('mapButton').click()
 setView('Chase')
 const r=plan(1,[2,5].includes(id)?8:[3,4].includes(id)?2:1)
 r.stand=4;r.gate=id===3||id===8;r.stunt=[0,1,9].includes(id)
 start(r,'Clear',14,false,![2,3,4,5].includes(id),-1,initial)
 lesson=instructor(id);signals={}
 if(id===0)p.throttle=.6
 if(r.stunt)stopRadio()
 if(id===2||id===5){
  mode='cruise';braking=waiting=clearance=false;pending=trafficId='';vectorTime=90
  Object.assign(p,{ground:false,z:-19900,y:r.cruise,v:p.spec.cruise,gearDown:!p.spec.gearTime,gear:p.spec.gearTime?0:1})
  p.throttle=1.04*(p.v/p.spec.ref)**2/p.power
  $('station').textContent='●  ASTERIA CENTER';$('freq').textContent='125.40 MHz'
  say('Maintain cruise altitude. Monitor traffic.','Monitoring');monitor('Monitoring')
 }
 if(id===6){
  p.flaps=false
  if(p.spec.gearTime){p.gearDown=false;p.gear=0}
 }
 if([4,6,7,8].includes(id)){
  board=flightBoard();board.records.set('player',pilotStrip)
  groundFlow=apronTraffic(route,'arrival',false,0,board)
  traffic=groundFlow.list();waiting=false;pending=trafficId=''
  if(id===7){
   Object.assign(p,{z:500,y:90,vy:3,pitch:.14,throttle:.85})
   orderGoAround('Runway occupied.')
  }else if(id===8){
   mode='landing';clearance=readback=true
   Object.assign(p,{ground:true,z:-200,y:0,vy:0,v:0,throttle:0})
  }else runwayCall()
 }
 until=0
 document.body.classList.toggle('training',true)
 document.body.classList.toggle('drill',id<=2||id===9)
 $('coach').hidden=false;$('planHelp').hidden=id!==2
 $('nextLesson').hidden=true
 coachFrame()
}
function nextTraining(){
 const next=lesson.id+1
 if(next<lessons.length)teach(next)
 else{$('toHome').click();ui.tutorials()}
}
$('nextLesson').onclick=$('courseNext').onclick=nextTraining
$('skipLesson').onclick=()=>$('toHome').click()
$('restartLesson').onclick=()=>teach(lesson.id)
function coachFrame(){
 if(!lesson||lesson.done||ended||crash)return
 if(planner.open){signals.planned=true;return}
 const {id}=lesson
 const task=lesson.read({p,mode,auto,pending,r:route,missed,wait:groundWait||holdFor||waiting?trafficId:'',inbound:!!sector,cleared:clearance,expanded,inside,free,detached:free&&lens.detached,...signals})
 signals.key=''
 if(!task){
  ui.completeLesson(id);k.clear();active=false;engine?.mute();warnings.silence()
  $('nextLesson').hidden=false
  $('nextLesson').textContent=id+1<lessons.length?'Next · '+lessons[id+1][0]:'Review tutorials'
 }
 const [keys,title,text]=task||['✓','Lesson complete',lessons[id][0]]
 if($('objective').textContent===title&&$('instruction').textContent===text&&$('keyCaps').textContent===keys)return
 $('lessonName').textContent=(id+1)+' · '+lessons[id][0]+'  '+lesson.step
 $('keyCaps').textContent=keys;$('objective').textContent=title;$('instruction').textContent=text
}
if(firstVisit(document,window.location?.protocol==='https:',window.self!==window.top))teach(0,true)
else reset(false)
const poll=inputs(ready,code=>onkeydown({code,preventDefault(){}}))
timeline=simulationClock({
 ready:()=>ready()&&!ended,
 running:()=>active&&!ended&&!lesson?.done&&(!lesson||lesson.id>2||k.size>0||!!p.stick),
 background:()=>ui.background,
 update,
 idle:dt=>moveGear(p,dt),
 release(){k.clear();p.stick=null;lens.clear();warnings.silence();duckRadio(false)},
 pause:()=>show('Flight paused')
})
let prev=0,frames=0,lastFPS=0
function loop(t){
 timeline.advance()
 if(!document.hidden){
  p.stick=timeline.away||timeline.catchingUp?null:poll()
  if(p.stick){takeControl();active=true}
  coachFrame()
  frames++
  if(t-lastFPS>800){$('fps').textContent=Math.round(frames*1000/(t-lastFPS))+' FPS';lastFPS=t;frames=0}
  render(Math.min(.1,(t-prev)/1000))
 }
 prev=t
 requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
