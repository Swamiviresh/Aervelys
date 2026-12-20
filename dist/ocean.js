import * as T from './three.module.min.js'
// Periodic wind-wave spectrum. Store horizontal slopes rather than wave heights
// so that the mip chain naturally attenuates unresolved ripples in the distance.
export function oceanSlopes(){
 const N=256,dx=new Float32Array(N*N),dy=new Float32Array(N*N)
 let seed=107
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const sin=Float32Array.from({length:N},(_,i)=>Math.sin(i*2*Math.PI/N))
 for(let i=0;i<144;i++){
   const f=3*Math.pow(19,rand()),angle=(rand()-.5)*2.1+.95
   const a=Math.round(f*Math.cos(angle)),b=Math.round(f*Math.sin(angle))
   const phase=Math.floor(rand()*256),amp=(.32+rand())*.029/f
   for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const d=amp*sin[(a*x+b*y+phase)&255],idx=x+N*y
    dx[idx]+=a*d;dy[idx]+=b*d
   }
 }
 const bytes=new Uint8Array(N*N*4)
 for(let i=0;i<N*N;i++){
  bytes[i*4]=Math.min(255,Math.max(0,128+dx[i]*148))
  bytes[i*4+1]=Math.min(255,Math.max(0,128+dy[i]*148))
  bytes[i*4+3]=255
 }
 const tex=new T.DataTexture(bytes,N,N)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
 tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true
 return tex
}
export const ocean=`
varying vec3 pos;
uniform sampler2D relief,waves;
uniform int regionCount;
uniform vec4 regions[9];
uniform float peaks[9];
uniform float orient,traceOn,density;
float land(vec2 v){
 for(int j=0;j<9;j++){
  if(j>=regionCount)break;
  vec4 cell=regions[j];
  vec2 uv=((v-cell.xy)*orient+vec2(0.,950.))*cell.zw;
  uv.y+=1000.;
  if(abs(uv.x)>7168.||abs(uv.y)>5376.)continue;
  float z=textureLod(relief,uv/16000.+.5,0.).r;
  float h=z*z*2500.-96.;
  if(h> -84.)return h<0.?h:h*peaks[j];
 }
 return -88.;
}
// A soft horizon from the first reflected height-field intersection.
// Keep the hit continuous across the shoreline and across ray steps.
vec3 terrainBounce(vec3 start,vec3 r,vec3 env){
 float t=11.,occ=0.,elev=0.,range=0.;
 for(int i=0;i<56;i++){
   vec3 hit=start+t*r;
   if(hit.y>2000.||t>9100.)break;
   float h=land(hit.xz);
   float a=smoothstep(-.028,.036,(h-hit.y)/max(t,110.))*smoothstep(-4.,3.,h);
   if(a>occ){elev=h;range=t;occ=a;}
   if(occ>.985)break;
   t+=min(288.,12.+t*.112);
 }
 vec3 c=mix(vec3(.085,.185,.162),vec3(.36,.42,.46),smoothstep(15.,1100.,elev));
 return mix(env,c*(.18+.82*day),occ*exp(-range*range*density*density)*.82);
}
void main(){
 vec3 eye=normalize(pos-cameraPosition);
 float dist=length(pos-cameraPosition);
 vec2 p=pos.xz;
 vec2 a=texture2D(waves,p*.0029+vec2(.009,-.008)*tick).rg-.5;
 vec2 b=texture2D(waves,mat2(.8,-.6,.6,.8)*p*.011+vec2(.018,.011)*tick).gr-.5;
 vec2 c=texture2D(waves,p*.046+vec2(-.043,.015)*tick).rg-.5;
 vec2 slope=(a*.13+b*.21+c*.26)*(.74+wet*.9);
 float reach=smoothstep(0.,.20,-eye.y);
 slope*=.30+.70*reach;
 vec3 normalW=normalize(vec3(slope.x,1.,slope.y));
 vec3 r=reflect(eye,normalW);r.y=abs(r.y);
 vec3 reflected=air(r);
 if(traceOn>.5&&dist<9000.&&r.y<.82)reflected=terrainBounce(pos,r,reflected);
 float depth=max(0.,-4.-land(p));
 float reef=fb(p*.009+vec2(fb(p*.025)*2.));
 float band=fb(p*.06+tick*.044);
 float shallow=exp(-depth*(.058+reef*.038));
 vec3 sea=mix(vec3(.022,.197,.296),vec3(.026,.62,.655),shallow);
 sea=mix(sea,vec3(.46,.827,.745),exp(-depth*.46)*(.54+.55*reef));
 sea+=vec3(.015,.083,.08)*(reef-.5)+vec3(.017,.035,.04)*(band-.5);
 sea*=.15+.85*day;
 float fres=.035+.88*pow(1.-clamp(-dot(eye,normalW),0.,1.),5.);
 fres*=.37+.63*smoothstep(.0,12.,depth);
 vec3 col=mix(sea,reflected,fres);
 float glow=clamp(dot(r,lightDir),0.,1.);
 col+=vec3(1.,.85,.6)*day*(1.-wet)*(.10*pow(glow,48.)+.52*pow(glow,680.)+1.35*pow(glow,5300.));
 float crest=sin(depth*4.4+tick*1.6+reef*5.+band*3.);
 float foam=(1.-smoothstep(.15,2.1,depth))*(.36+.6*band)+.45*(1.-smoothstep(.6,4.3,depth))*smoothstep(.62,.98,crest)*band;
 col=mix(col,vec3(.84,.95,.93)*(.2+.8*day),min(foam,.9));
 gl_FragColor=vec4(mix(col,haze,1.-exp(-dist*dist*density*density)),1.);
}`
