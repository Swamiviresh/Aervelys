# Aervelys · Asteria Islands

A fictional flight simulator for a keyboard or standard gamepad. The static site lives in `dist/` and runs in a WebGL 2 browser. All dependencies are local. There is no build step. Pilot profiles and graphics preferences are saved locally in each browser, separately for each site address. Your callsign is **Aervelys 21** (air-VEL-iss two one).

## Run locally

From the extracted project directory, run the following command and open [http://127.0.0.1:8000/](http://127.0.0.1:8000/) in a WebGL 2 browser. Use the same address and port on future visits to keep access to your flight log.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

## Flying

- Open the top-left menu with **H**, change graphics with **Shift+G**, and open the planner with **P**. Select a destination, departure and weather, then choose a runway, gate or approach start.
- Select a plane in **Hangar**. The 21 aircraft and variants have distinct speeds and control rates. Use **Stunt flight** to start at altitude near Nova Bay.
- Use **S / W** for pitch up and down, **A / D** to roll and **Q / E** to steer. Tap **X / Z** for finer pitch control. The arrow keys ↑ and ↓ control power. **F** toggles flaps. Hold **B** to brake on the ground.
- **M** enlarges the live north-up map. **C** changes camera, **Esc** pauses, **L** cycles automatic lights, all lights and lights off. The speaker enables engine and radio audio. Open **H → ATC radio** to preview a clearance and change radio volume or pace. All stations use a single set of locally generated calls. The in-game captions remain available with sound off.

## Stand to stand

1. In the planner choose two airports, routing, cruise profile and a stand. Short hops have one routing. Review named fixes, planned inbound leg headings, crossing altitudes in feet and leg distances in nautical miles. **P** reopens the chart and highlights the next fix. Starting a new flight replaces the current flight.
2. **Start at stand** enables the full ground sequence at both ends. Jets use moving bridges at A1–A6. A7 and A8 are remote stands. Light aircraft use apron service.
3. Ground calls first. Confirm readiness for pushback with **T**. If Bravo is occupied, wait for Ground to call back automatically. Once the tug connects, press **T** to release the parking brake and **I** to start. Hold **B** to pause the push. Press **T** at the end to set the brake, then read back the taxi route with **T** when Ground issues it after the tug clears.
4. Taxi by hand. Use around 12–18% power, **Q / E** for steering and **B** for brakes. Follow Bravo toward the assigned runway. Slow before turns. The gold line on the map marks the route. Stop short of the runway. Acknowledge the line-up instruction with **T**, line up manually and stop. Tower calls automatically when the runway is clear. Press **T** to accept takeoff clearance.
5. Increase power, rotate with **S** at the suggested speed and climb. Use **R** above 400 ft to follow the route. **R** or a flight input disconnects. Tower handoff occurs at 4.2 km. Approach AP disconnects at 400 ft above the runway. On a go-around follow the new circuit on the map and press **R** above 400 ft for guidance. Read back the new landing clearance. Fly the flare, landing and rollout by hand. Wait for Tower and press **T** to accept landing clearance. Aim for two red and two white lights. More red means low. More white means high.
6. Reduce to idle and brake. For stand flights acknowledge the taxi instruction below 27 kt, exit toward the terminal, follow the map and stop at the assigned stand facing the building. Press **T** to secure the aircraft and dock. Runway starts and practice approaches finish on stopping after touchdown.

Hard touchdowns are recorded in the landing analysis. Continue the rollout and review the touchdown and braking data after stopping or parking.

## Impacts and warnings

A gear-down, aligned runway touchdown remains under your control up to a simulated descent rate of 9 m/s, provided the airframe clears the ground. A strike, gear collapse, runway excursion or water landing starts a separate impact sequence. **B** still brakes intact wheels on land. After the aircraft stops, the report records the first contact, speed, descent rate, attitude, damage and distance travelled. The flight log also retains any earlier runway touchdown. These are gameplay approximations.

All aircraft share the cockpit warning channel. The speaker button mutes all audio. Urgent warnings interrupt lower-priority calls and temporarily reduce radio volume. On final, rain and mist use “100 above” at 300 ft and “Minimums” at 200 ft. Jets with power above 12% get a “Retard” call at 20 ft. Keep the 24 kHz recording in `dist/radio/alerts.wav` with its cue index in `dist/radio/alerts.js`. Fifteen calls come from the supplied recording. Bank angle, stall, sink rate, too low gear, overspeed, 500 and 100 were synthesized to match it.

## Air traffic and sound

The controller and readbacks use the recordings in `dist/radio/tower.mp3`. Keep this file and the cue timings in `dist/radio/cues.js` together. Use **H → ATC radio** to hear a sample.

On longer routes such as Nova Bay to Northstar, watch for an amber contact on the map. Traffic labels show relative altitude in hundreds of feet and an arrow for descending aircraft. ATC may issue a temporary climb when traffic crosses. Press **T** to acknowledge. Fly the climb manually or let an already engaged route autopilot follow the temporary altitude. Resume the flight plan when the controller calls traffic clear. Short routes and high terrain can prevent crossings.

**H → ATC radio → Traffic crossing** previews an example. Web Audio generates turbine, piston, propeller, wind, wheel, tug and gear sounds. The cockpit muffles outside noises. The engine mix drops during radio calls.

## Runway and taxiway traffic

Press **M** to watch arrivals and the Alpha departure queue. Stand starts have eleven other aircraft. A jet may cross behind your stand or the pushback lane may already be clear. The radio identifies conflicting traffic and the map highlights it in amber when in range. Ground can hold pushback, delay taxi clearance or stop you on Bravo for crossing traffic. ATC calls again automatically. **T** acknowledges the next instruction and cannot skip a hold.

Stop at the marked hold line. Once Tower authorizes line-up, acknowledge with **T**, line up manually and stop. Wait for a separate takeoff clearance while the preceding departure climbs away. On final, Tower can clear you immediately or ask you to continue the approach behind a landing aircraft. If the runway stays occupied on short final, climb on runway heading. The map redraws the circuit. Press **R** above 400 ft to follow it back to final.

Open **H → Traffic & ATC** during a flight to see callsigns, priorities and time-stamped instructions. These records last until restart or a new flight. Other flights’ tower calls appear as brief amber text so they leave your own voice call and readback available.

The local controller weighs time to the runway, queue age, previous missed approaches and occupied taxiway turns. A jet can depart while you taxi on Bravo. Arrivals can receive a go-around, fly a circuit and return with the same callsign. On a missed approach, expect a fresh clearance on rejoining final. Priority never permits jumping through an aircraft ahead.

## Background flight

The **Run in background** switch in the **H** menu is enabled by default. Close the menu before switching tabs. Flight and ATC continue, including in manual flight, and held input is cleared when leaving the tab. Press **Esc** in flight to pause. A single simulation clock handles frame callbacks, background timers and catch-up after throttling. If the browser freezes the tab, updates can wait until it resumes. Closing, discarding or reloading the tab ends the active flight.

## Landing gear

Press **G** in flight or click the gear indicator. The A380 takes eight seconds to extend its five gear assemblies. The 737 and A320 take six seconds, the Meridian takes four. The Skyhawk and Kestrel have fixed gear. Retraction is locked on the ground. Wait for **GEAR DOWN** before touchdown. Manual operation hands the aircraft back to the pilot. Autopilot retracts after takeoff and lowers the gear on approach.

## Free camera

**V** opens free camera or returns to the previous view. Drag to orbit and scroll to zoom. **Space** toggles between following the aircraft and moving independently. In the detached view, drag to look, press **W A S D** to move, **Q / E** to descend or ascend, and hold **Shift** for faster motion. The flight continues. Camera controls do not take over from autopilot. Mouse steering has been removed.

## Implementation and tests

Coordinates and speeds use metres and seconds internally. The HUD displays knots and feet. Flight dynamics, ATC, airframes and airport operations are simplified for play. The controller follows the planned path between climb and final. Start a missed approach manually and engage the circuit above 400 ft if desired. It does not guarantee terrain clearance from every off-route position. Ocean reflections trace the terrain height field in a shader.

Run the test suites from this directory using Node.js 24.

```sh
node tools/check-aervelys.mjs --all
node tools/verify-fleet.mjs
node tools/check-meshes.mjs
node tools/check-taxi.mjs
node tools/check-apron.mjs --all
node tools/check-dispatch.mjs
node tools/check-game.mjs
node tools/check-impact.mjs
node tools/check-landmarks.mjs
node tools/check-radio.mjs
```

The suites cover airframe geometry, pitch and roll, route handoffs, terrain, both runway directions, pushback paths and manual controls. The game-loop suite exercises simulated radio calls, parking, manual takeoffs and landings, continuous A380 taxi, camera controls and background timing in a stub browser with the real scene graph. Inspect rendering and speech separately in a WebGL 2 browser.

The Airbus A380 uses the supplied AirbusA380.obj mesh. The converted asset in `dist/a380.bin` is a gzip-compressed series of indexed meshes with original normals, door decals, moving engine fans and landing gear. The game omits hidden cabin detail and invalid faces, and adds a selectable Aervelys paint scheme. The loader uses the browser DecompressionStream API.

The bundled Three.js files use the license in `dist/LICENSE`.
# Aervelys

## Local tutorial edition

Run `python3 -m http.server 8123 --directory dist` from the project folder and open http://localhost:8123. Use a fresh browser profile to try first launch. The game checks a single one-year visit cookie once on load and writes it only if missing. A browser that blocks storage may repeat the introduction. The marker records a visit, even if skipped. Lesson progress is stored separately per pilot. The Tutorials menu includes the handbook, controller bindings and the seven original XP challenges. Lesson flights do not affect flight history or XP.

For regression tests use Node 24 and run `node tools/check-visit.mjs` and `node tools/check-game.mjs`. Before commercial distribution, resolve asset permissions including the F-16 credited under CC BY-NC-SA 4.0.
