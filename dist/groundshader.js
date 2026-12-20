// Surface detail in metres. Separate altitude, exposure, erosion and cover masks.
export const groundShader=`
uniform sampler2D grainTex;
varying vec3 spot;
varying vec3 rockNormal;
float noiseAt(vec2 uv){return texture2D(grainTex,uv/256.).r;}
float fractalAt(vec2 q){
 mat2 spin=mat2(1.73,1.23,-1.23,1.73);
 float v=.51*noiseAt(q);q=spin*q;v+=.28*noiseAt(q);q=spin*q;
 return v+.14*noiseAt(q)+.07*noiseAt(spin*q);
}
vec3 cover(vec3 p,vec3 nr){
 vec2 q=p.xz;
 vec3 N=normalize(nr);
 float slope=1.-N.y;
 float altitude=p.y;
 float hill=fractalAt(q*.0028);
 float patchy=fractalAt(q*.016+hill*2.);
 float moss=fractalAt(q*.113);
 float grit=noiseAt(q*1.8);
 float shade=noiseAt(q*.37);
 float exposure=altitude+(hill-.5)*380.+(moss-.5)*85.;
 float cliff=smoothstep(.085,.32,slope+(patchy-.5)*.23+(moss-.5)*.10);
 vec3 forest=mix(vec3(.013,.049,.026),vec3(.087,.135,.052),smoothstep(.25,.75,patchy));
 forest*=.42+.78*moss+.46*shade;
 vec3 herbs=mix(vec3(.112,.165,.063),vec3(.30,.265,.113),smoothstep(.25,.8,hill*.55+patchy*.45));
 float lowland=1.-smoothstep(3.,150.,altitude);
 vec3 green=mix(forest,herbs, max(.64*lowland,smoothstep(.42,.64,patchy+.09*N.x)));
 float cut=1.-smoothstep(145.,340.,abs(q.x));
 float mow=sin(q.x*.58+.1)*.5+.5;
 green=mix(green,mix(vec3(.142,.19,.061),vec3(.23,.236,.094),hill)*(.9+.07*mow+.22*patchy),cut);
 float terrace=fractalAt(vec2(q.x+q.y*.53,altitude*3.3+q.y*.16+q.x*.12)*.042);
 vec3 rock=mix(vec3(.082,.081,.072),vec3(.334,.301,.248),clamp(terrace+.35*(hill-.5),0.,1.));
 rock*=.5+.98*moss+.31*(grit-.5);
 float crag=max(cliff,smoothstep(560.,890.,exposure+230.*slope));
 vec3 outcrop=mix(green,rock,crag);
 float snow=smoothstep(1030.,1180.,exposure+N.z*122.-slope*510.+(patchy-.5)*235.);
 outcrop=mix(outcrop,vec3(.79,.84,.87)*(.84+.25*terrace),snow);
 float sand=1.-smoothstep(-1.85,-.1,altitude+.27*(moss-.5));
 outcrop=mix(outcrop,mix(vec3(.31,.252,.174),vec3(.68,.552,.332),smoothstep(-4.,-2.7,altitude)),sand);
 return outcrop*(.61+.3*grit+.31*shade+.22*patchy);
}`
