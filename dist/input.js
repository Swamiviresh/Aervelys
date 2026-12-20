// Pointer events are reserved for the camera. Aircraft input comes from
// the keyboard, cockpit controls and standard gamepads only.
const axis=x=>Math.abs(x)<.14?0:Math.sign(x)*(Math.abs(x)-.14)/.86
export function inputs(ready,command){
 let prev=[]
 return ()=>{
  if(!ready())return null
  const pad=Array.from(navigator.getGamepads?.()??[]).find(p=>p?.mapping==='standard')
  if(!pad){prev=[];return null}
  const pressed=pad.buttons.map(b=>b.pressed)
  for(const [i,code] of [[0,'KeyT'],[2,'KeyF'],[3,'KeyC'],[4,'KeyG'],[8,'KeyR'],[9,'Escape']])if(pressed[i]&&!prev[i])command(code)
  prev=pressed
  const power=pad.buttons[7].value-pad.buttons[6].value
  const result={roll:axis(pad.axes[0]),pitch:axis(pad.axes[1]),yaw:axis(pad.axes[2]),power:Math.abs(power)>.05?power:0,brake:pressed[1]}
  return Object.values(result).some(Boolean)?result:null
 }
}
