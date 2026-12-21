// Node integration tests. Use the real scene graph and flight loop with a
// minimal DOM and no GPU. Browser graphics require a separate WebGL 2 check.
import {readFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import * as T from '../dist/three.module.min.js'
import {plan,ports} from '../dist/routes.js'
import {fleet} from '../dist/fleet.js'
// Deterministic frame and timer scheduling for browser lifecycle tests.
const listeners={},timers=new Set()
let now=0,frame
Object.defineProperty(globalThis,'performance',{value:{now:()=>now},configurable:true})
globalThis.setInterval=fn=>{timers.add(fn);return fn}
globalThis.clearInterval=fn=>timers.delete(fn)
globalThis.addEventListener=(name,fn)=>(listeners[name]??=[]).push(fn)
const dispatch=(name,e)=>listeners[name].forEach(fn=>fn(e))
globalThis.fetch=async url=>new Response(readFileSync(url))
T.TextureLoader.prototype.load=function(){return new T.Texture()}
const elements={},lookup=id=>elements[id]??=node()
function node(){
 return {style:{},children:[],setAttribute(k,v){this[k]=v},showModal(){this.open=true},close(){this.open=false},
  append(el){this.children.push(el)},click(){this.onclick?.()},getContext(){return new Proxy({},{get:(o,k)=>o[k]??(()=>{})})}}
}
const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8')
for(const found of html.matchAll(/\bid=([\w-]+)/g))lookup(found[1])
Object.assign(globalThis,{window:globalThis,onkeydown:null,onkeyup:null,onblur:null,onresize:null,devicePixelRatio:1,innerWidth:1420,innerHeight:800,document:{cookie:"",hidden:false,addEventListener:globalThis.addEventListener,body:{classList:{add(){},remove(){},toggle(){}},prepend(){}},createElement:node,getElementById:lookup},requestAnimationFrame(fn){frame=fn}})
registerHooks({load(url,context,next){
 const module=next(url,context)
 if(url.endsWith('/world.js'))return {...module,source:String(module.source).replace('new T.WebGLRenderer({antialias:true})','{domElement:{},shadowMap:{},setPixelRatio(){},setSize(){},render(scene,camera){scene.updateMatrixWorld();camera.updateMatrixWorld()}}')+'\nexport {jumbo}'}
 if(url.endsWith('/apron-traffic.js'))return {...module,source:String(module.source).replace('load=Math.random()', 'load=globalThis.testLoad')}
 if(url.endsWith('/main.js'))return {...module,source:String(module.source)+'\nexport {lesson,teach,coachFrame,groundWait,trafficId,missed,crash,warnings,lastCall,pending,skyTraffic,traffic,p,start,mode,render,update,auto,ui,active,route,clearance,readback,ended,clock,touch,k,free,inside,lens,braking}'}
 return module
}})
globalThis.testLoad=.55
const sim=await import('../dist/main.js')
const {jumbo,renderer,camera,plane}=await import('../dist/world.js')
await jumbo.load()
assert.ok(jumbo.ready)
const el=elements,key=code=>onkeydown({code,preventDefault(){}})
sim.render()
assert.equal(sim.ui.user().model,5)
assert.equal(sim.lesson.id,0)
assert.match(document.cookie,/aervelys_visited=1/)
const trainTick=()=>{sim.update(1/60);sim.coachFrame()}
for(const code of ['KeyS','KeyW','KeyA','KeyD','ArrowUp','ArrowDown','KeyX','KeyZ','KeyQ','KeyE']){
 const title=el.objective.textContent
 key(code)
 for(let i=0;i<150&&title===el.objective.textContent;i++)trainTick()
 onkeyup({code})
 assert.notEqual(el.objective.textContent,title,code)
}
assert.ok(sim.lesson.done)
el.nextLesson.click()
for(const code of ['KeyC','KeyV','Space','KeyV','KeyL','KeyM','KeyM']){key(code);sim.coachFrame()}
assert.ok(sim.lesson.done)
el.nextLesson.click()
key('KeyP');sim.coachFrame();el.closePlan.click();sim.coachFrame()
key('KeyM');sim.coachFrame();key('KeyM');sim.coachFrame()
assert.ok(sim.lesson.done)
for(let i=3;i<=9;i++){
 sim.teach(i);trainTick();sim.render()
 assert.equal(sim.mode,['gate','departure','cruise','arrival','arrival','landing','stunt'][i-3])
 if(i===5){
  key('KeyR');key('KeyM');trainTick();key('KeyM')
  for(let j=0;j<3500&&sim.pending!=='climb';j++)trainTick()
  assert.equal(sim.pending,'climb');key('KeyT');trainTick();assert.ok(sim.lesson.done)
 }
 if(i===7)assert.ok(sim.missed)
 if(i===8)assert.equal(sim.pending,'vacate')
 if(i===9){
  key('KeyD')
  for(let j=0;j<1200&&!sim.lesson.done;j++)trainTick()
  onkeyup({code:'KeyD'});assert.ok(sim.lesson.done)
 }
}
el.skipLesson.click()
assert.ok(sim.ui.home&&!sim.lesson)
assert.equal(sim.ui.user().flights,0)
console.log('All training scenarios started, four drills and traffic readback completed.')
el.stunts.click()
const pointer={button:0,target:renderer.domElement,clientX:30,clientY:20,pointerId:5,preventDefault(){}}
function drag(){
 dispatch('pointerdown',pointer);dispatch('pointermove',{...pointer,clientX:150,clientY:90})
 dispatch('pointerup',pointer)
}
drag();sim.update(.1);assert.ok(sim.p.pitch===0&&sim.p.roll===0)
assert.equal(sim.p.gear,0);key('KeyG');assert.equal(sim.p.gearDown,true)
sim.update(.25);sim.render();assert.equal(el.gearText.textContent,'GEAR LOWERING')
assert.ok(sim.p.gear>0&&sim.p.gear<1)
key('KeyG');sim.update(.5);assert.equal(sim.p.gear,0)
key('KeyR');key('KeyV');sim.render();assert.ok(sim.free&&!sim.auto)
const v=camera.position.clone();drag();sim.render()
assert.ok(camera.position.distanceTo(v)>1)
assert.ok(sim.p.pitch===0&&sim.p.roll===0)
const before=camera.position.length()
dispatch('wheel',{...pointer,deltaY:120});sim.render()
assert.notEqual(camera.position.length(),before)
key('Space');assert.ok(sim.lens.detached)
const position=camera.position.clone()
key('KeyW');sim.render(.1);dispatch('keyup',{code:'KeyW'})
assert.ok(!sim.auto&&!sim.k.size&&position.distanceTo(camera.position)>1)
key('Space');assert.ok(!sim.lens.detached);key('KeyV');assert.ok(!sim.free)
for(let n=0;n<fleet.length;n++){
 sim.ui.user().model=n
 sim.start(plan(1,1),'Clear',12,false,false)
 key('KeyG');assert.equal(sim.p.gear,1);assert.ok(sim.p.gearDown)
 el.stunts.click();key('KeyG')
 for(let i=0;i<1100;i++)sim.update(1/120)
 assert.equal(sim.p.gear,1);sim.render()
 key('KeyG')
 for(let i=0;i<1100;i++)sim.update(1/120)
 assert.equal(sim.p.gear,fleet[n].gearTime?0:1)
}
sim.ui.user().model=5
sim.start(plan(1,1),'Clear',12,false,true)
Object.assign(sim.p,{z:-10,y:.01,vy:-4,gear:0,gearDown:false})
for(let j=0;j<360&&!sim.crash;j++)sim.update(1/120)
assert.ok(sim.crash&&!sim.ended&&sim.p.v>40)
sim.render()
for(let j=0;j<3600&&!sim.ended;j++){sim.update(1/120);if(j%36===0)sim.render()}
assert.ok(sim.ended);assert.match(el.title.textContent,/gear not locked/)
assert.ok(sim.ui.user().history[0].incident.distance>100)
assert.match(el.report.innerHTML,/underside damage/)
// Damage to the live model must never leak into a new flight.
sim.start(plan(1,1),'Clear',12,false,true)
sim.render()
const pristine=new Map()
plane.traverseVisible(m=>{if(m.isMesh)pristine.set(m,m.geometry)})
Object.assign(sim.p,{y:1,z:-150,roll:.58,vy:-17})
sim.update(1/120);sim.render()
assert.ok(!sim.ended&&sim.crash?.hit.part==='Right wing')
assert.ok([...pristine].some(([m,geo])=>m.geometry!==geo))
for(let j=0;j<120;j++){sim.update(1/120);if(j%6===0)sim.render()}
assert.ok(sim.crash.report.distance>0&&Number.isFinite(camera.position.length()))
sim.start(plan(1,1),'Clear',12,false,true)
sim.render()
assert.ok(!sim.crash&&[...pristine].every(([m,geo])=>m.geometry===geo))
// A hard but gear-down touchdown is flyable until the pilot finishes rollout.
for(const sign of [1,-1]){
 sim.start(plan(1,1,sign),'Clear',12,false,true)
 key('KeyT')
 const p=sim.p
 Object.assign(p,{x:1.25,z:-240,y:.01,vy:-5.7,pitch:.04,throttle:0})
 sim.update(1/120)
 assert.ok(!sim.ended&&sim.touch.hard&&sim.mode==='landing'&&p.v>50)
 assert.equal(sim.touch.x,1.25)
 const firstZ=p.z
 key('KeyB')
 for(let j=0;j<3000&&!sim.ended;j++)sim.update(1/120)
 onkeyup({code:'KeyB'})
 assert.ok(sim.ended&&p.z<firstZ-80)
 const e=sim.ui.user().history[0]
 assert.ok(e.touch.hard&&e.touch.roll>80&&e.touch.complete==='Stopped')
 assert.ok(e.points[0]===0&&e.score>0&&e.touch.brake!=null)
 assert.match(el.report.innerHTML,/Hard landing/)
}
console.log('Hard landing, manual braking and saved debrief passed on both runway headings.')
sim.start(plan(1,1),'Clear',12,false,true)
key('KeyT')
Object.assign(sim.p,{x:0,z:-1690,y:.01,vy:-5.5,throttle:.33})
for(let j=0;j<4900&&!sim.ended;j++)sim.update(1/120)
const overrun=sim.ui.user().history[0]
assert.equal(overrun.result,'Off runway')
assert.ok(overrun.touch.hard&&overrun.points[1]===25&&overrun.xp===0&&!overrun.passed)
assert.match(el.report.innerHTML,/Runway overrun/)
el.log.click();assert.match(el.content.innerHTML,/Hard landing/);el.closeSheet.click()
el.toHome.click();el.hamburger.click();assert.equal(el.sheetTitle.textContent,'Menu')
el.navsettings.click();el.level3.click();el.done.click()
el.hangar.click();el.air3.click();assert.equal(sim.ui.user().model,3);el.returnHangar.click()
el.free.click();el.origin.value=3;el.dest.value=7;el.swap.click()
assert.equal(el.origin.value,7);el.closePlan.click()
el.stunts.click();assert.equal(sim.mode,'stunt')
key('KeyH');el.navcontrols.click();assert.equal(el.sheetTitle.textContent,'Controls')
el.backSheet.click();el.navresume.click()
for(let i=0;i<1200;i++)sim.update(1/120)
assert.equal(sim.p.y,1780)
assert.equal(sim.p.v,sim.p.spec.cruise)
sim.render();key('KeyR');assert.ok(!sim.auto)
key('KeyR');key('KeyS');assert.ok(!sim.auto);onkeyup({code:'KeyS'})
el.view.click();sim.render();el.view.click()
for(const id of [5,6]){
 el['mission'+id]??=lookup('mission'+id)
 sim.start(plan(1,1),'Clear',13,false,true,id);key('KeyR');assert.ok(!sim.auto)
}
import {airportPoint,worldPoint,stand,entry} from '../dist/operations.js'
const {digits}=await import('../dist/radio.js')
import {handoff} from '../dist/routes.js'
assert.deepEqual(digits('090'),['d0','d9','d0'])
const release=code=>onkeyup({code})
const tick=(seconds,dt=1/120)=>{for(let j=0;j<Math.round(seconds/dt)&&!sim.ended;j++)sim.update(dt)}
function waitForCall(kind,limit){
 for(let j=0;j<limit*10&&!sim.pending&&!sim.ended;j++)tick(.1,1/30)
 assert.equal(sim.pending,kind,[kind,sim.mode,el.msg.textContent,sim.clock,sim.p.z].join())
}
// A runway hold cannot be cleared early. A climb is offered automatically
// and only coupled to the route controller once the pilot reads it back.
sim.ui.user().model=5
sim.start(plan(1,8),'Clear',13,false,false)
assert.ok(!sim.clearance&&!sim.pending)
key('KeyT');assert.ok(!sim.clearance);waitForCall('runway',40)
assert.equal(sim.pending,'runway');assert.ok(!sim.clearance)
key('KeyT');assert.ok(sim.clearance)
Object.assign(sim.p,{ground:false,y:440,z:-5500,v:114,vy:0,heading:0,pitch:0,flaps:false})
tick(.05);key('KeyR');assert.ok(sim.auto)
for(let j=0;j<4500&&!sim.skyTraffic.conflict&&!sim.ended;j++)tick(.1,.05)
assert.equal(sim.pending,'climb')
const cross=sim.skyTraffic.conflict,airliner=()=>sim.traffic.find(a=>a.alert)
assert.ok(!cross.accepted&&sim.p.ap.alt!==cross.target)
const initialAltitude=airliner().y
sim.render();tick(2)
assert.ok(airliner().y<initialAltitude&&airliner().vy<0)
key('KeyT');tick(.1)
assert.ok(cross.accepted);assert.equal(sim.p.ap.alt,cross.target)
tick(cross.meet-sim.clock,.05)
assert.ok(airliner()&&sim.p.y-airliner().y>285)
tick(8,.05)
assert.ok(!sim.skyTraffic.conflict&&sim.p.ap.alt!==cross.target)
assert.deepEqual(sim.lastCall,['trafficClear'])
for(let i=0;i<6000&&sim.mode==='cruise'&&!sim.ended;i++){
 if(sim.pending==='climb')key('KeyT')
 tick(.1,.05)
}
assert.ok(!sim.ended&&sim.auto&&sim.mode==='arrival'&&Math.abs(sim.p.y-222)<15)
assert.equal(sim.trafficId,'NB42');assert.equal(sim.pending,'')
key('KeyT');assert.ok(!sim.clearance)
waitForCall('runway',38)
assert.ok(!sim.clearance&&sim.pending==='runway')
console.log('Automatic radio, crossing descent, climb readback and manual final passed')
// The A380 test pilot uses the keyboard through every turn. Start a turn
// about one wheelbase early and unwind as the nose wheel recentres.
function taxiPilot(p,sign){
 const roll=()=>{key('ArrowUp');tick(.35);release('ArrowUp')}
 function until(test,limit=300){
  let left=limit*120
  while(!test()&&!sim.ended&&left-->0)sim.update(1/120)
  assert.ok(left>0&&!sim.ended,'taxi at '+[p.x,p.z,p.heading,el.title.textContent])
 }
 function turn(dir,target){
  const k=dir>0?'KeyE':'KeyQ'
  key(k)
  until(()=>dir*Math.atan2(Math.sin(target-p.heading),Math.cos(target-p.heading))<=p.v*.0123,20)
  release(k);tick(1)
 }
 function stop(){
  key('KeyB');key('ArrowDown');tick(2);release('KeyB');release('ArrowDown')
 }
 return {
  depart(){
   const e=sign>0?-60:-70
   until(()=>{
    if(sim.pending==='resumeTaxi'){key('KeyT');roll()}
    return p.z>=e-30
   })
   turn(sign,-sign*Math.PI/2)
   until(()=>p.x*sign<98);stop()
   until(()=>sim.pending==='line',110)
   key('KeyT');assert.equal(sim.mode,'lineup')
   roll();until(()=>p.x*sign<29);turn(sign,0);stop()
   assert.ok(Math.abs(p.x)<5&&Math.abs(p.heading%(2*Math.PI))<.025,'runway alignment '+[p.x,p.z,p.heading])
  },
  arrive(r){
   const localZ=()=>p.z+r.length
   const exit=(sign>0?[-480,-1100,-1830]:[-800,-1420,-1840]).find(z=>z<localZ()-55)
   const z=sign>0?stand(r).z:-1900-stand(r).z
   const dir=exit<z?1:-1
   key('ArrowDown');tick(1);release('ArrowDown');roll();until(()=>localZ()<=exit+30)
   turn(sign,sign*Math.PI/2)
   if(exit!==z){
    until(()=>(p.x-r.x)*sign>=188);turn(dir*sign,dir>0?Math.PI:0)
    until(()=>dir*(z-localZ())<=30);turn(-dir*sign,sign*Math.PI/2)
   }
   until(()=>(p.x-r.x)*sign>302);stop()
  }
 }
}

for(const sign of [1,-1]){
 for(let i=0;i<fleet.length;i++){
  globalThis.testLoad=i/(fleet.length-1)
  sim.ui.user().model=i
  const r=sign>0?plan(1,2):plan(2,1)
  r.gate=true;r.stand=i%8+1
  sim.start(r,'Clear',22,false,false)
  assert.deepEqual(sim.lastCall,['ready']);assert.equal(sim.pending,'push')
  sim.render();key('KeyM');key('KeyL');sim.render();key('KeyM')
  const p=sim.p
  key('KeyR');assert.ok(!sim.auto&&p.power===0)
  key('KeyT')
  if(globalThis.testLoad>=.6){
   assert.equal(sim.groundWait,'push');assert.equal(sim.trafficId,'AR29')
  }else{
   assert.equal(sim.groundWait,'');assert.equal(sim.mode,'connect')
  }
  assert.ok(!sim.pending&&el.call.disabled)
  const z0=p.z
  key('KeyT');tick(5);assert.equal(sim.mode,globalThis.testLoad>=.6?'gate':'connect');assert.equal(p.z,z0)
  sim.render();waitForCall('release',48);assert.equal(sim.mode,'release')
  key('KeyI');key('KeyT');tick(5);assert.equal(sim.mode,'push')
  key('KeyB');tick(3);assert.equal(p.v,0);release('KeyB')
  sim.render();tick(90,1/30);assert.equal(sim.mode,'secure')
  key('KeyT');tick(5.2);assert.equal(sim.mode,'ready')
  if(sim.groundWait==='taxi'){
   assert.ok(sim.traffic.some(a=>a.id===sim.trafficId&&Math.abs(a.x-p.x)<51&&Math.abs(a.z-p.z)<101))
   key('KeyT');assert.ok(!sim.clearance)
  }else assert.equal(sim.pending,'taxi')
  waitForCall('taxi',40)
  key('KeyT');tick(1);assert.equal(sim.mode,'taxiOut')
  key('KeyR');assert.ok(!sim.auto);assert.equal(p.v,0)
  const before=p.z
  key('ArrowUp');tick(.35);release('ArrowUp');tick(12)
  assert.ok(p.z>before+10,'Taxi out '+[i,sign,sim.mode,el.title.textContent])
  if(i===5)taxiPilot(p,sign).depart()
  else{
  key('KeyE');tick(1);release('KeyE');assert.ok(p.steer>.05)
  key('KeyB');tick(5);release('KeyB')
  // Stop on Bravo before placing the aircraft at the runway hold line.
  // Never teleport through an aircraft moving across the entry.
  ;[p.x,p.z]=worldPoint(r,218,entry(r)-75*sign);p.v=p.throttle=0;p.heading=Math.PI
  tick(.1)
  if(sim.groundWait==='crossing'){
   key('KeyT');assert.equal(sim.groundWait,'crossing')
   waitForCall('resumeTaxi',60);key('KeyT');assert.equal(sim.braking,false)
  }
  tick(20,.05) // transit from Bravo to the hold line
  // Initialise at the hold line to exercise clearances independently of steering.
  ;[p.x,p.z]=worldPoint(r,72,entry(r));p.v=p.throttle=0;p.heading=-sign*Math.PI/2
  tick(.1)
  if(sim.traffic.some(a=>a.blocking)){
   assert.deepEqual(sim.lastCall,['standby'])
   key('KeyT');assert.equal(sim.mode,'taxiOut');assert.ok(!sim.clearance)
   // Successive movements may span a departure and a landing. There
   // must be an actual reservation for every instant of the wait.
   for(let j=0;j<1500&&!sim.pending;j++){
    assert.ok(sim.traffic.some(a=>a.blocking&&a.id===sim.trafficId))
    tick(.1,.05)
   }
  }
  assert.equal(sim.pending,'line',JSON.stringify([i,sign,sim.clock,sim.trafficId,sim.groundWait,sim.mode,sim.traffic.filter(a=>a.blocking),p.x,p.z]))
  assert.ok(!sim.traffic.some(a=>a.blocking))
  key('KeyT');assert.equal(sim.mode,'lineup')
  Object.assign(p,{x:0,z:-70,heading:0});tick(.1)
  }
  assert.equal(sim.mode,'departure')
  key('KeyR');assert.ok(!sim.auto)
  assert.ok(!sim.clearance)
  if(!sim.pending){
   assert.ok(sim.traffic.some(a=>a.id===sim.trafficId&&(a.blocking||a.state==='away')))
   key('KeyT');assert.ok(!sim.clearance&&p.v===0)
  }
  waitForCall('runway',70)
  assert.ok(!sim.clearance);assert.equal(sim.pending,'runway');assert.deepEqual(sim.lastCall,['wind0','takeoff'+r.rwy]);assert.ok(el.msg.textContent.includes('Runway '+r.rwy))
  key('KeyT');assert.ok(sim.clearance&&sim.readback)
  key('ArrowUp')
  for(let j=0;j<3500&&p.v<p.spec.rotate;j++)tick(1/120)
  key('KeyS')
  for(let j=0;j<800&&p.pitch<.15;j++)tick(1/120)
  release('KeyS');release('ArrowUp')
  assert.equal(sim.mode,'cruise')
  assert.equal(sim.pending,'vector');key('KeyT');assert.equal(sim.pending,'')
  key('KeyR');assert.ok(!sim.auto)
  for(let j=0;j<4000&&p.y<130&&!sim.ended;j++)tick(1/120)
  key('KeyR');assert.ok(sim.auto)
  key('KeyX');assert.ok(!sim.auto);release('KeyX');key('KeyR')
  // Exercise the straight-in landing for every airframe. The paired
  // approach with SK28 is tested separately below.
  if(globalThis.testLoad>=.8&&globalThis.testLoad<.94)globalThis.testLoad=.78
  for(let j=0;j<9000&&sim.mode==='cruise';j++)tick(.1,.05)
  assert.ok(sim.auto&&sim.mode==='arrival'&&!sim.ended&&p.z+r.length<=handoff)
  sim.render();assert.ok(sim.auto)
  if(globalThis.testLoad<.32)assert.equal(sim.pending,'runway')
  else{
   assert.equal(sim.trafficId,'NB42');assert.deepEqual(sim.lastCall,['traffic'])
   key('KeyT');assert.ok(!sim.clearance)
   waitForCall('runway',39)
  }
  assert.ok(!sim.clearance);assert.equal(sim.pending,'runway');assert.deepEqual(sim.lastCall,['wind0','land'+r.rwy])
  key('KeyT');assert.ok(sim.clearance&&sim.readback)
  assert.ok(p.gear===1&&p.flaps&&Math.abs(p.x-r.x)<5)
  for(let j=0;j<1200&&sim.auto;j++)tick(.1,.05)
  assert.ok(!sim.auto&&p.y<=121.92&&p.y>75)
  key('KeyR');assert.ok(!sim.auto)
  // Fly an unassisted, stabilised final. Flare just above the pavement.
  for(let j=0;j<20000&&p.y>4&&!sim.ended;j++)tick(1/120)
  assert.ok(p.y<4.1&&!sim.ended)
  key('KeyS');tick(p.spec.agile?.15:p.spec.jet?.48:.15);release('KeyS')
  if(i===2)Object.assign(p,{y:.02,vy:-6})
  key('ArrowDown')
  for(let j=0;j<3000&&sim.mode==='arrival'&&!sim.ended;j++)tick(1/120)
  release('ArrowDown')
  assert.ok(sim.touch&&sim.mode==='landing','manual final '+i+' '+[el.title.textContent,p.y,p.v,p.vy,p.z+r.length])
  key('KeyB');tick(24);release('KeyB')
  assert.equal(p.v,0);key('KeyT');assert.equal(sim.mode,'taxiIn')
  key('KeyR');assert.ok(!sim.auto)
  key('KeyT');assert.equal(sim.mode,'taxiIn')
  if(i===5)taxiPilot(p,sign).arrive(r)
  else { [p.x,p.z]=worldPoint(r,344-p.spec.nose,stand(r).z,true);p.heading=sign*Math.PI/2 }
  if(i===5)console.log('A380 at arrival stand',airportPoint(r,p,true),p.heading)
  tick(.1);assert.equal(sim.pending,'park');key('KeyT');tick(8.2);assert.equal(sim.mode,'parked');assert.ok(sim.ended&&sim.clearance)
  if(i===2)assert.ok(sim.ui.user().history[0].touch.hard&&el.report.innerHTML.includes('Hard landing'))
 }
}
// A real preceding arrival, with no position or altitude changes.
for(const sign of [1,-1]){
 globalThis.testLoad=.85
 sim.ui.user().model=5
 sim.start(plan(1,1,sign),'Clear',12,false,true)
 assert.equal(sim.trafficId,'SK28')
 assert.match(el.msg.textContent,/Number two/)
 key('KeyT');assert.equal(sim.clearance,false)
 for(let j=0;j<650&&!sim.missed;j++)tick(.1)
 assert.ok(sim.missed&&!sim.clearance&&sim.p.circuit)
 tick(.1);key('KeyH');el.navdispatch.click()
 assert.match(el.content.innerHTML,/SK28/)
 assert.match(el.content.innerHTML,/Go-arounds 1/)
 el.closeSheet.click()
}
// A full pushback in the tutorial with a departure during taxi.
globalThis.testLoad=.45
sim.teach(3)
key('KeyT');assert.equal(sim.mode,'connect')
waitForCall('release',10);key('KeyI');key('KeyT')
for(let j=0;j<1050&&sim.mode!=='secure';j++)tick(.1)
key('KeyT');waitForCall('taxi',15);key('KeyT')
assert.equal(sim.mode,'taxiOut')
for(let j=0;j<300&&sim.clock<84;j++)tick(.1)
assert.ok(sim.traffic.some(a=>a.state==='roll'))
sim.teach(3)
tick(28)
assert.ok(sim.traffic.some(a=>a.state==='lineup'))
// A second departing jet enters the shared turn. Hold until its tail
// clears, then require the player to acknowledge Ground before moving.
globalThis.testLoad=.2
sim.teach(3)
key('KeyT');waitForCall('release',10);key('KeyI');key('KeyT')
for(let j=0;j<1050&&sim.mode!=='secure';j++)tick(.1)
key('KeyT');waitForCall('taxi',15);key('KeyT')
while(sim.clock<125&&!sim.ended)tick(.1)
Object.assign(sim.p,{x:218,z:-135,v:0,heading:Math.PI})
tick(.1)
assert.equal(sim.groundWait,'crossing')
assert.ok(sim.traffic.some(a=>a.state==='lineup'&&a.id===sim.trafficId))
key('KeyT');assert.equal(sim.groundWait,'crossing')
waitForCall('resumeTaxi',60);assert.ok(sim.braking)
key('KeyT');assert.ok(!sim.braking)
console.log('Traffic log, preceding jet, taxi hold and Nova Bay tutorial departures passed.')
// Force an unusually close final with the runway still occupied.
globalThis.testLoad=.95
sim.ui.user().model=5
sim.start(plan(1,1),'Clear',12,false,true)
Object.assign(sim.p,{z:350,y:23,vy:-3,v:72})
tick(.05);key('KeyT')
assert.ok(sim.missed&&!sim.pending&&!sim.clearance)
assert.deepEqual(sim.lastCall,['go'])
Object.assign(sim.p,{z:1800,y:104,vy:-2.5})
tick(.05)
assert.ok(!sim.missed&&!sim.clearance)
assert.deepEqual(sim.lastCall,['traffic'])
// A second missed approach, flown through the actual game loop.
sim.start(plan(4,5),'Clear',12,false,true)
Object.assign(sim.p,{z:350,y:23,vy:-3,v:72})
tick(.05);sim.render()
assert.ok(sim.p.circuit&&sim.missed&&el.routeText.textContent.includes('Go around'))
el.routeButton.click();assert.ok(el.legs.textContent.includes('Downwind')&&el.brief.textContent.includes('RWY 27'));el.closePlan.click()
key('KeyR');assert.ok(!sim.auto)
Object.assign(sim.p,{z:-1050,y:133,vy:6})
key('KeyR');assert.ok(sim.auto)
for(let i=0;i<8500&&sim.auto&&!sim.pending;i++)tick(.1,.05)
assert.ok(!sim.missed&&!sim.p.circuit&&sim.auto&&sim.pending==='runway'&&!sim.clearance, [sim.mode,sim.p.x,sim.p.z,sim.p.y,sim.pending].join())
key('KeyT')
for(let i=0;i<1200&&sim.auto;i++)tick(.1,.05)
assert.ok(!sim.auto&&sim.clearance&&sim.p.y<=121.92&&sim.p.y>121&&sim.p.gear===1)
key('KeyR');assert.ok(!sim.auto)
console.log('Busy final, go-around and rejoining the circuit passed.')
console.log('All aircraft passed tug, clearance, climb, AP limits, manual flare, braking and docking scenarios on both headings.')
function hidden(value){
 document.hidden=value
 dispatch('visibilitychange')
}
function advance(ms,paint=false){
 now+=ms
 if(paint)frame(now)
 else for(const timer of timers)timer()
}
sim.ui.user().model=5
const travel=plan(1,2)
travel.gate=true
sim.start(travel,'Clear',12,false,false)
key('KeyT');advance(16,true)
dispatch('blur');hidden(true)
assert.ok(!el.menu.open&&timers.size===1)
advance(1000);assert.ok(sim.clock>1&&!sim.auto)
advance(16000);assert.equal(sim.groundWait,'push');advance(18000);advance(17000);assert.equal(sim.mode,'release')
const beforeGap=sim.clock
// A fully throttled tab misses two minutes. Both focus and visibility
// may fire and frames may resume before the next timer callback.
now+=120000
hidden(false);dispatch('focus')
for(let i=0;i<10;i++)advance(0,true)
assert.ok(Math.abs(sim.clock-beforeGap-120)<.01)
assert.ok(!timers.size&&!sim.auto)
const beforePause=sim.clock
key('Escape');hidden(true);advance(400000)
hidden(false);advance(0,true)
assert.equal(sim.clock,beforePause);el.start.click()
hidden(false);el.toHome.click();el.stunts.click()
key('KeyA');dispatch('blur')
assert.ok(!sim.k.size&&!sim.p.stick)
advance(1000);dispatch('focus')
assert.ok(!el.menu.open&&Math.abs(sim.p.roll)<1e-6)
key('KeyH');assert.ok(el.backgroundFlight.checked)
el.backgroundFlight.checked=false;el.backgroundFlight.onchange();el.navresume.click()
dispatch('blur');assert.ok(el.menu.open)
const whenPaused=sim.clock
advance(60000);dispatch('focus');advance(0,true)
assert.equal(sim.clock,whenPaused)
el.start.click();key('KeyH')
el.backgroundFlight.checked=true;el.backgroundFlight.onchange();el.navresume.click()
console.log('Background clock, catch-up, pause, input release and opt-out passed.')
