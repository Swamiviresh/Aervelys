const pi=Math.PI, D=pi/180
const $=id=>document.getElementById(id)
function screen(id,w,h){
 const c=$(id);c.width=w*2;c.height=h*2
 const g=c.getContext('2d');g.scale(2,2);return g
}
const att=screen('att',340,216)
const mint='#8bffcd',amber='#ffcc79',white='#f4fbff'
function text(g,str,x,y,size=12,color=white){
 g.fillStyle=color;g.font='600 '+size+'px Cabinet Grotesk';g.textAlign='center';g.fillText(str,x,y)
}
function line(g,x,y,u,v,color=white,width=1){
 g.beginPath();g.strokeStyle=color;g.lineWidth=width;g.moveTo(x,y);g.lineTo(u,v);g.stroke()
}
function rect(g,c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h)}
function instrument(p,heading){
 const g=att
 g.save();g.translate(170,104);g.rotate(-p.roll);g.translate(0,p.pitch/D*3)
 rect(g,'#247cb7',-500,-500,1000,500);rect(g,'#926143',-500,0,1000,500)
 line(g,-450,0,450,0,white,2)
 for(let i=-90;i<=90;i+=5){
 if(!i)continue
 const w=i%10?14:29
 line(g,-w,-i*3,w,-i*3)
 if(w===29)text(g,Math.abs(i),43,4-i*3,11)
 }
 g.restore()
 for(let a of [-55,-30,-20,-10,0,10,20,30,55]){
 const x=Math.sin(a*D),y=Math.cos(a*D)
 line(g,170+x*77,104-y*77,170+x*84,104-y*84,white,2)
 }
 for(let s of [-1,1]){
 line(g,170+s*62,104,170+s*22,104,amber,5)
 line(g,170+s*22,104,170+s*22,114,amber,5)
 }
 rect(g,amber,167,101,6,6)
 for(let [x,val,step,name] of [[31,p.v*1.944,10,'KT'],[307,p.y*3.281,100,'FT']]){
 rect(g,'#041723b8',x-29,0,58,216)
 for(let i=Math.floor(val/step)-3;i<=Math.ceil(val/step)+3;i++){
 if(i<0)continue
 let y=104+(val/step-i)*30
 text(g,i*step,x,y+4)
 }
 rect(g,'#041723',x-30,88,60,32);text(g,Math.round(val),x,111,19,mint)
 rect(g,'#041723',x-30,0,60,20);text(g,name,x,14,11)
 }
 rect(g,'#041723',139,0,62,23);text(g,heading,170,16,15,mint)
 rect(g,'#041723',96,188,148,28);text(g,'VS '+Math.round(p.vy*19.685)*10+' FPM',170,207,14)
}
export function panel(p,heading){
 instrument(p,heading)
 $('power').value=Math.round(p.throttle*100)
 $('pct').textContent=$('power').value+'%'
 $('flap').textContent='FLAPS  '+(p.flaps?'20°':'0°')
}
