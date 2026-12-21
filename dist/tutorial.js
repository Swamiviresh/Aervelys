import {knots} from './fleet.js'
import {rad} from './flight.js'
import {airportPoint,entry,holding} from './operations.js'

// Read once at startup. No personal data, unique identifier or sliding expiry.
export function firstVisit(doc,secure,embedded){
 try{
  if(doc.cookie.split(';').some(s=>s.trim().startsWith('aervelys_visited=')))return false
  const scope=secure&&embedded?'Secure; SameSite=None; Partitioned':'SameSite=Lax'+(secure?'; Secure':'')
  doc.cookie='aervelys_visited=1; Path=/; Max-Age=31536000; '+scope
 }catch{/* Storage denied. Leave Skip tutorial available. */}
 return true
}
export const lessons=[
 ['Flight controls','Pitch, bank, throttle, trim and rudder'],
 ['Cockpit & cameras','Views, free flight, lights and map'],
 ['Flight planning','Airports, weather, routes and fixes'],
 ['Pushback & taxi','Start engines, steer and line up'],
 ['Takeoff','Clearance, rotation and climb'],
 ['Navigation & traffic','Route autopilot and ATC altitude changes'],
 ['Approach & landing','Glide path, flare, braking and debrief'],
 ['Go-around','Fly a left circuit and rejoin final'],
 ['Taxi to stand','Vacate, park and shut down'],
 ['Aerobatics','Roll and recover over the islands']
]
const practice=[
 [
  ['S','Raise the nose','Hold S until PITCH reaches 2°. Release to hold position in this drill.',s=>s.p.pitch>=2*rad],
  ['W','Level the nose','Hold W to lower the nose to 0°. ALT is altitude in feet.',s=>s.p.pitch<rad],
  ['A','Bank left','Hold A until your left wing dips 10°. Watch the horizon.',s=>s.p.roll< -9*rad],
  ['D','Level the wings','Roll right until the wings are level again.',s=>s.p.roll> -2*rad],
  ['↑','Add power','Raise PWR to 85%. IAS is your speed in knots.',s=>s.p.throttle>=.85],
  ['↓','Ease off','Reduce power to 60%. V/S shows feet climbed per minute.',s=>s.p.throttle<=.61],
  ['X','Fine pitch up','Tap X to make a small correction. Heavy jets respond slowly.',s=>s.key==='KeyX'],
  ['Z','Fine pitch down','Tap Z for a small downward correction.',s=>s.key==='KeyZ'],
  ['Q','Yaw left','Use left rudder. Q also steers left on the ground.',s=>s.key==='KeyQ'],
  ['E','Yaw right','Use right rudder. The compass shows your heading.',s=>s.key==='KeyE']
 ],
 [
  ['C','Enter the cockpit','Read pitch and bank on the artificial horizon.',s=>s.inside],
  ['V','Orbit the aircraft','Press V, then drag to orbit or scroll to zoom.',s=>s.free],
  ['Space','Detach the camera','WASD moves the camera. Q and E change height. Shift moves faster.',s=>s.detached],
  ['V','Return to the cockpit','V returns to your previous view. Flight continues outside training.',s=>!s.free],
  ['L','Cycle exterior lights','L switches between Auto, All and Off. Red is left, green is right.',s=>s.lights],
  ['M','Expand the map','Mint marks your aircraft. Amber indicates priority traffic.',s=>s.expanded],
  ['M','Close the map','The gold line guides taxi. Mint traces your route in the air.',s=>!s.expanded]
 ],
 [
  ['P','Plan a flight','Open the planner. Inspect the route, then close it to continue.',s=>s.planned],
  ['M','Read the route','Find the mint path and waypoint dots on the expanded map.',s=>s.expanded],
  ['M','Close the map','In Free flight, use Hangar to pick an aircraft and paint before planning.',s=>!s.expanded]
 ]
]
const replies={
 push:'Tell Ground you are ready for pushback.',
 release:'Release the parking brake after the tug connects.',
 secure:'Set the parking brake so the tug can disconnect.',
 taxi:'Read back the route before moving. Taxi is manual.',
 resumeTaxi:'Acknowledge clearance to continue taxiing.',
 line:'Accept line-up. You still need separate takeoff clearance.',
 vector:'Confirm the heading and altitude. Keep climbing after liftoff.',
 climb:'Accept the traffic climb. AP follows it after readback.',
 vacate:'Read back your exit and stand assignment.',
 park:'Set the brake and confirm shutdown. Wait for the ground crew.'
}
export function instructor(id){
 let i=0,seenMap=false,inverted=false,finished=false
 const drill=practice[id]
 return {
  id, get done(){return finished},get step(){return drill&&!finished?(i+1)+' / '+drill.length:''},
  read(s){
   if(finished)return
   const {p,mode,auto,pending}=s
   if(s.expanded)seenMap=true
   if(drill){
    if(drill[i][3](s))i++
    if(i<drill.length)return drill[i]
    finished=true
   }else if(id===9){
    if(Math.abs(p.roll)>2.8)inverted=true
    finished=inverted&&Math.abs(p.roll)<.18&&Math.abs(p.pitch)<.3
    if(!finished)return inverted?['A D','Recover to level flight','Finish the roll. Release near level. Use W or S to correct pitch.']:['D','Roll through inverted','Hold D through a full turn. For a barrel roll, combine S and D.']
   }else{
    finished=id===3&&mode==='departure'||id===4&&mode==='cruise'&&p.y>122&&(!p.spec.gearTime||!p.gearDown)||
     id===5&&auto&&seenMap&&!s.expanded&&s.trafficRead||id===7&&!s.missed&&s.cleared
    if(!finished)return coach(s,seenMap)
   }
  }
 }
}
function coach(s,seenMap){
 const {p,mode,pending,r,auto}=s
 const a=airportPoint(r,p,s.inbound)
 if(s.missed){
  if(p.y<=122)return ['↑ S','Go around','Full power. Raise the nose to 10°. Climb straight through 400 ft.']
  if(!auto)return ['R','Fly the missed approach','Engage AP to follow the new left circuit.']
  if(!seenMap)return ['M','Inspect the new route','Find the active leg and the new approach on your map.']
  if(s.expanded)return ['M','Close the map','AP flies the circuit. Watch for a fresh clearance on final.']
  return ['','Follow the circuit','Check the active leg. Wait for Tower to clear your next approach.']
 }
 if(s.wait)return ['','Give way to '+s.wait,p.ground?'Stay stopped. ATC calls when traffic clears.':'Continue your approach. Go around if Tower instructs you.']
 if(pending==='runway')return ['T',p.ground?'Accept takeoff clearance':'Accept landing clearance','Tower calls automatically. Confirm runway '+r.rwy+' with T.']
 if(replies[pending])return ['T','Reply to air traffic control',replies[pending]]
 if(mode==='connect'||mode==='disconnect')return ['','Watch the tug','Leave the brakes set and wait for Ground.']
 if(mode==='push'||mode==='ready')return !p.power?['I','Start the engines','Start at idle. The tug handles the turn.']:['B','Monitor pushback','Hold B to pause the tug. Release to continue.']
 if(['taxiOut','taxiIn','lineup'].includes(mode)){
  if(knots(p.v)>18)return ['↓ B','Slow down','Reduce power and brake before turns. Stay below 18 kt.']
  if(mode==='taxiOut'&&holding(r,a))return ['B','Hold short','Stop before the red line. Wait for Tower.']
  if(mode==='taxiIn'&&a.x>180&&a.x<=235){
   return a.z> -790?['Q','Turn left onto Bravo','Follow the gold line toward A4. Keep speed below 12 kt.']:['E','Turn right into A4','Line up with the yellow stand marking. Brake gently.']
  }
  if(mode==='taxiIn'&&a.x>235){
   const d=Math.round(344-p.spec.nose-a.x)
   return d<12?['↓ B','Stop at the stand','Idle power. Brake with the nose on the yellow stop mark.']:['Q E','Park nose first','Centre on A4. Stop in '+d+' m.']
  }
  if(mode==='lineup'&&a.x<40)return ['E B','Align on the centreline','Turn right toward 090°. Stop straight on the runway.']
  if(p.v<1&&p.throttle<.11)return ['↑','Start rolling','Tap ↑ for 12–18% power. Q and E steer. B brakes.']
  if(mode==='taxiOut'&&Math.abs(a.z-entry(r))<80&&a.x>180)return ['E','Turn right onto Alpha','Start turning one wheelbase early. Stop at the red line.']
  return ['Q E','Follow the gold line',mode==='taxiIn'?'Turn right at the exit. Follow Bravo to A4.':'M expands the map. Brake for crossing traffic.']
 }
 if(mode==='departure'){
  if(!s.cleared)return ['','Wait for Tower','Keep power at idle until cleared.']
  return p.v>=p.spec.rotate?['S','Rotate','Ease the nose up to 10°. Release as you climb.']:['↑','Accelerate straight ahead','Hold full power. At '+knots(p.spec.rotate)+' kt pull up with S.']
 }
 if(mode==='cruise'){
  if(p.spec.gearTime&&p.gearDown)return ['G','Raise the landing gear','Retract once climbing. Fixed wheels stay down.']
  if(p.y<=122)return ['S W','Climb past 400 ft','Hold about 10° pitch and keep your wings level.']
  if(!auto)return ['R','Engage autopilot','Above 400 ft, AP tracks fixes and target altitudes.']
  if(!seenMap||s.expanded)return ['M',s.expanded?'Close the map':'Check your progress','Compare your heading with the next waypoint.']
  return ['','Monitor Center','Read back the traffic climb with T. R or a flight input disconnects AP.']
 }
 if(mode==='arrival'){
  if(p.spec.gearTime&&!p.gearDown)return ['G','Lower the gear','Check for GEAR DOWN before touchdown.']
  if(!p.flaps)return ['F','Extend flaps','F toggles 20° of flaps for approach.']
  if(p.y>122&&!auto)return ['R','Capture the approach','AP follows the glide path to 400 ft. Listen for Tower.']
  if(auto)return ['','Prepare for manual control','At 400 ft AP disconnects. Maintain '+knots(p.spec.ref)+' kt.']
  return p.y>5?['X Z','Maintain '+knots(p.spec.ref)+' kt','Two red and two white lights mean on slope. Flare near 15 ft.']:['S ↓','Flare gently','Raise the nose a few degrees. Reduce power to idle.']
 }
 if(mode==='landing')return ['↓ B','Brake straight ahead','Idle power. Hold B until stopped. Review the touchdown report.']
 return ['','Monitor Ground','Wait for docking to finish.']
}
