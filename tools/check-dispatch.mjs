import assert from 'node:assert/strict'
import {plan} from '../dist/routes.js'
import {apronTraffic} from '../dist/apron-traffic.js'
import {flightBoard,trafficReport} from '../dist/dispatch.js'
import {priority,resolveFinal,selectMovement} from '../dist/sequencer.js'

const leader={rank:3},arrival={rank:4,v:66,z:7300}
const clear={eta:Infinity,protected:false,nearTurn:false}
assert.equal(selectMovement([leader],arrival,clear),undefined)
leader.rank=priority(3,0,120)
assert.equal(selectMovement([leader],arrival,clear),leader)
assert.equal(selectMovement([leader],arrival,{...clear,nearTurn:true}),undefined)
assert.equal(selectMovement([leader],{...arrival,z:4200},clear),undefined)
assert.equal(resolveFinal({...arrival,z:2200},{rank:3,eta:50},false),'clear')
assert.equal(resolveFinal({...arrival,z:2200},{rank:priority(3,1,0),eta:50},false),'miss')
assert.equal(resolveFinal({...arrival,z:2200},{rank:1,eta:50,committed:true},false),'miss')

for(const sign of [1,-1]){
 const r=sign===1?plan(1,2):plan(4,5)
 r.stand=4
 for(const load of [.08,.4,.7,.96]){
  const flow=apronTraffic(r,'gate',false,load)
  assert.equal(flow.pushBlocker(),load>=.6?'AR29':undefined)
  const p={x:218*sign,z:-500,v:0,y:0,heading:Math.PI}
  let crossing=false,departed=false
  for(let i=0;i<2000;i++){
   const list=flow.step(.1,p,'taxiOut')
   if(flow.turnBlocker())crossing=true
   if(list.some(a=>a.state==='away'))departed=true
   assert.ok(list.filter(a=>a.blocking).length<=1)
  }
  assert.ok(crossing&&departed)
  const history=flow.board.records.get((sign===1?'NVBA':'PSOL')+'/AS64').history
  assert.ok(history.findIndex(h=>h.text==='Line up and wait')<history.findIndex(h=>h.text==='Cleared for takeoff'))
 }
 // Occupy the runway long enough to force a missed approach. Leave it
 // clear for the same jet to descend, exit and park on its next pass.
 const flow=apronTraffic(r,'arrival',true,.55)
 const p={x:r.x,z:-r.length-450,v:0,y:0,heading:0}
 const states=[],seen=new Set()
 for(let i=0;i<8600;i++){
  if(i===1250)p.x=r.x+310*sign
  const list=flow.step(.1,p,i<1250?'landing':'parked')
  assert.ok(list.filter(a=>a.blocking).length<=1)
  const a=list.find(a=>a.id==='SK28')
  if(!a)break
  if(states.at(-1)!==a.state)states.push(a.state)
  if(a.state==='goAround'&&Math.abs(a.x-r.x)>6000)seen.add(a.slot)
  assert.ok(Number.isFinite(a.x+a.y+a.z+a.bank))
  if(a.parked)break
 }
 assert.equal(seen.size,1)
 assert.deepEqual(states,['approach','goAround','approach','rollout','vacating','parked'])
 assert.match(trafficReport(flow.board),/Go-arounds 1/)
 const f=[...flow.board.records.values()].find(a=>a.id==='SK28')
 assert.equal(f.misses,1)
 assert.ok(f.history.some(h=>h.text.includes('Cleared to land')))
}
const board=flightBoard()
for(const cycle of [0,1])board.observe({id:'AS17',jet:true,cycle},cycle*500,'NVBA')
assert.equal(board.records.size,2)
console.log('Variable apron holds, priority, departures during taxi, two-way go-arounds and runway reuse passed.')
