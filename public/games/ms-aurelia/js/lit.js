// One lighting model for everything: baked irradiance + box-projected reflections + muzzle flashes and torches.
import * as T from './lib/three.module.min.js';
export const G = {   // uniforms every surface shares
  uTime: { value: 0 }, uNoise: { value: null }, uSpec: { value: 1 }, uFogC: { value: new T.Color(1.12, 1.14, 1.16) }, uFogD: { value: .0016 },
  uFlP: { value: [new T.Vector3(), new T.Vector3()] }, uFlC: { value: [new T.Vector3(), new T.Vector3()] },
  uToP: { value: [new T.Vector3(), new T.Vector3()] }, uToD: { value: [new T.Vector3(0, 0, -1), new T.Vector3(0, 0, -1)] }, uToC: { value: [new T.Vector3(), new T.Vector3()] },
};
const COMMON = /*glsl*/`
uniform float uTime, uSpec, uFogD; uniform vec3 uFogC; uniform sampler2D uNoise;
uniform vec3 uFlP[2], uFlC[2], uToP[2], uToD[2], uToC[2];
uniform samplerCube uEnv; uniform vec3 uEnvP, uEnvA, uEnvB; uniform float uEnvL;
float lum(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
vec3 envBRDF(vec3 f0, float r, float nv){ vec4 c0=vec4(-1.,-.0275,-.572,.022), c1=vec4(1.,.0425,1.04,-.04); vec4 q=r*c0+c1; float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y; vec2 ab=vec2(-1.04,1.04)*a+q.zw; return f0*ab.x+ab.y; }
vec3 boxR(vec3 p, vec3 r){ vec3 a=(uEnvB-p)/r, b=(uEnvA-p)/r, m=max(a,b); float d=min(min(m.x,m.y),m.z); return d>0. ? p+r*d-uEnvP : r; }
vec3 hbump(vec3 N, vec3 P, float h){ vec3 sx=dFdx(P), sy=dFdy(P), a=cross(sy,N), b=cross(N,sx); float d=dot(sx,a); vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b); return normalize(abs(d)*N-g+N*1e-12); }
float ggx(float nh, float r){ float a=r*r; a*=a; float d=nh*nh*(a-1.)+1.; return a/(3.14159*d*d); }
vec3 oneLight(vec3 L, vec3 C, vec3 N, vec3 V, vec3 alb, vec3 f0, float r){
  float nl=max(dot(N,L),0.); vec3 H=normalize(L+V); float nh=max(dot(N,H),0.), vh=max(dot(V,H),0.);
  vec3 F=f0+(1.-f0)*pow(1.-vh,5.); float vis=.25/mix(max(nl*max(dot(N,V),.05),.02),1.,r); return C*nl*(alb*.318+F*min(ggx(nh,max(r,.12))*vis,6.)); }
vec3 dyn(vec3 P, vec3 N, vec3 V, vec3 alb, vec3 f0, float r){
  vec3 o=vec3(0.);
  for(int i=0;i<2;i++){
    if(uFlC[i].x>.001){ vec3 d=uFlP[i]-P; float q=dot(d,d); if(q<196.){ float w=1.-q/196.; o+=oneLight(d/sqrt(q), uFlC[i]*w*w/(q+.25), N,V,alb,f0,r); } }
    if(uToC[i].x>.001){ vec3 d=uToP[i]-P; float q=dot(d,d); vec3 L=d/sqrt(q); float c=dot(-L,uToD[i]); float s=smoothstep(.86,.985,c)*.75+smoothstep(.985,.9985,c)*1.6+smoothstep(.55,.95,c)*.06; if(s>.001) o+=oneLight(L, uToC[i]*s/(q+.6), N,V,alb,f0,r); }
  } return o; }
vec3 shade(vec3 P, vec3 N, vec3 V, vec3 alb, float rough, float metal, vec3 E, float specK){
  vec3 f0=mix(vec3(.04),alb,metal), dif=alb*(1.-metal); float nv=clamp(dot(N,V),.02,1.);
  vec3 o=dif*E;
  if(uSpec>0.){ vec3 R=reflect(-V,N); R=mix(R,N,rough*rough*.5); vec3 q=boxR(P,R); vec3 e=textureLod(uEnv,q,rough*(1.7-.7*rough)*uEnvL).rgb;
    float occ=clamp(lum(E)*1.3/(lum(textureLod(uEnv,N,uEnvL-1.).rgb)+.02),.12,1.25);
    o+=e*envBRDF(f0,rough,nv)*mix(occ,1.,.18)*specK*uSpec; }
  return o+dyn(P,N,V,dif,f0,rough); }
vec3 fog(vec3 c, vec3 P, float d){ float f=1.-exp(-max(d-12.,0.)*uFogD); return mix(c,uFogC,f); }
vec3 bump(vec3 N, vec3 P, vec2 uv, vec2 n){ vec3 dx=dFdx(P), dy=dFdy(P); vec2 a=dFdx(uv), b=dFdy(uv); vec3 p=cross(dy,N), q=cross(N,dx); vec3 t=p*a.x+q*b.x, s=p*a.y+q*b.y; float m=inversesqrt(max(max(dot(t,t),dot(s,s)),1e-20)); return normalize(N*sqrt(max(1.-dot(n,n),.05))+(t*n.x+s*n.y)*m); }
`;
export const ENV = () => ({ uEnv: { value: null }, uEnvP: { value: new T.Vector3() }, uEnvA: { value: new T.Vector3() }, uEnvB: { value: new T.Vector3() }, uEnvL: { value: 6 } });
// ---------------------------------------------------------------- the ship
const WV = /*glsl*/`
attribute vec2 uvq; attribute vec4 tint;
#ifdef LM
attribute vec2 lmq; varying vec2 vL;
#else
attribute vec4 irr; varying vec3 vE;
#endif
varying vec3 vP, vN, vT; varying vec2 vU; uniform vec3 uLo, uSz; uniform float uMax;
void main(){ vec3 p=position*uSz+uLo; vP=p; vN=normal; vT=tint.rgb; vU=uvq*16.;
#ifdef LM
vL=lmq;
#else
vE=irr.rgb*irr.rgb*irr.rgb*uMax;
#endif
gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const WF = /*glsl*/`
precision highp float; varying vec3 vP, vN, vT; varying vec2 vU; uniform sampler2D uMap, uNrm; uniform vec3 uCol; uniform vec4 uMat; uniform vec3 uEm; uniform float uMax, uGrime;
#ifdef LM
varying vec2 vL; uniform sampler2D uLM;
#else
varying vec3 vE;
#endif
${COMMON}
void main(){
  vec3 V=cameraPosition-vP; float dist=length(V); V/=dist; vec3 N=normalize(vN);
#ifdef TWO
  if(!gl_FrontFacing) N=-N;
#endif
#ifdef EMIS
  gl_FragColor=vec4(fog(uEm*vT*(texture2D(uMap,vU).rgb),vP,dist),1.); return;
#endif
  vec4 tx=texture2D(uMap,vU); vec3 c=tx.rgb*uCol*vT; float al=1.;
#ifdef ALPHA
  { vec2 q=vU*vec2(512.,1024.); float mp=max(0.,.5*log2(max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q))))); al=clamp((tx.a*(1.+mp*.22)-.5)/max(fwidth(tx.a),.0005)+.5,0.,1.); if(al<.35) discard; }
#endif
#ifdef ATLAS
  vec3 nr=vec3(.5,.5,.55); vec2 nn=vec2(0.);
#else
  vec3 nr=texture2D(uNrm,vU).xyz; vec2 nn=(nr.xy*2.-1.)*uMat.z*clamp(14./dist,0.,1.);
#endif
  float rough=clamp(nr.z*uMat.x,.04,1.);
  vec3 an=abs(vN); vec2 gp=an.y>.6?vP.xz:(an.x>an.z?vP.zy:vP.xy); vec3 g=texture2D(uNoise,gp*.11).rgb; vec3 g2=texture2D(uNoise,gp*.53+.3).rgb;
  float dirt=smoothstep(.54,.88,g.r*.65+g2.g*.45)*uGrime; c*=1.-dirt*.24*vec3(.85,1.,1.15); rough=clamp(rough+dirt*.20+(g2.g-.5)*.10,.04,1.);
#ifdef WET
  float w=smoothstep(.50,.72,g.r*.7+g2.r*.34); rough=mix(rough,.06,w*.9); c*=1.-.38*w; nn*=1.-w*.9;
#endif
  N=bump(N,vP,vU,nn);
#ifdef LM
  vec3 E=texture2D(uLM,vL).rgb; E=E*E*E*uMax;
#else
  vec3 E=vE;
#endif
  E+=vec3(.0125,.0130,.0145)*(1.2+.5*N.y);
  vec3 o=shade(vP,N,V,c,rough,uMat.y,E,uMat.w);
#ifdef TWO
  o+=c*vE*.35;
#endif
  gl_FragColor=vec4(fog(o,vP,dist),al);
}`;
export function worldMaterial(o) {
  const d = { }; if (o.lm) d.LM = 1; if (o.atlas) d.ATLAS = 1; if (o.emis) d.EMIS = 1; if (o.two) d.TWO = 1; if (o.wet) d.WET = 1; if (o.alpha) d.ALPHA = 1;
  return new T.ShaderMaterial({ defines: d, vertexShader: WV, fragmentShader: WF, side: o.two ? T.DoubleSide : T.FrontSide, alphaToCoverage: !!(o.alpha && worldMaterial.msaa),
    uniforms: { ...G, ...o.env, uMap: { value: o.map }, uNrm: { value: o.nrm }, uLM: { value: o.lm || null }, uCol: { value: new T.Color(...(o.col || [1, 1, 1])) }, uMat: { value: new T.Vector4(o.rough ?? 1, o.metal ?? 0, o.bump ?? 1, o.spec ?? 1) }, uEm: { value: new T.Color(...(o.emis || [0, 0, 0])) }, uGrime: { value: o.grime ?? 1 }, uLo: o.lo, uSz: o.sz, uMax: o.max } });
}
// ---------------------------------------------------------------- moving things: lit by the ambient-cube grid
const DV = /*glsl*/`
#include <common>
#include <skinning_pars_vertex>
varying vec3 vP, vN, vR; varying vec4 vC; 
#ifdef GUN
attribute vec4 mr; attribute vec4 color; varying vec2 vMR;
#endif
#ifdef BODY
attribute vec4 pid; flat varying float vI; varying float vAO;
#endif
#ifdef USE_INSTANCING
attribute vec4 icol;
#endif
void main(){ vec3 transformed=position, objectNormal=normal; vR=position; vC=vec4(1.);
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <skinning_vertex>
mat4 M=modelMatrix;
#ifdef USE_INSTANCING
M=M*instanceMatrix; vC=icol;
#endif
#ifdef GUN
vC.rgb=color.rgb*color.rgb; vMR=mr.xy;
#endif
#ifdef BODY
vI=pid.x*255./16.; vAO=pid.y;
#endif
vec4 w=M*vec4(transformed,1.); vP=w.xyz; vN=mat3(M)*objectNormal; gl_Position=projectionMatrix*viewMatrix*w; }`;
const DF = /*glsl*/`
precision highp float; varying vec3 vP, vN, vR; varying vec4 vC; uniform vec3 uAmb[6]; uniform vec3 uBase; uniform vec4 uMat; uniform vec3 uEm; uniform sampler2D uCloth; uniform float uGain;
#ifdef GUN
varying vec2 vMR;
#endif
#ifdef BODY
flat varying float vI; varying float vAO; uniform vec3 uPal[8]; uniform vec3 uCamo; uniform float uBlood;
#endif
${COMMON}
void main(){
  vec3 V=cameraPosition-vP; float dist=length(V); V/=dist; vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
  vec3 c=uBase*vC.rgb; float rough=uMat.x, metal=uMat.y, ao=1., sp=uMat.w;
#ifdef GUN
  metal=vMR.x; rough=vMR.y; vec2 q=vR.zy*vec2(3.1,4.3)+vR.x*2.; vec3 n=texture2D(uNoise,q).rgb, n2=texture2D(uNoise,q*3.7).rgb; rough=clamp(rough+(n.r-.5)*.22+(n2.g-.5)*.10,.08,1.); c*=.82+.36*n2.g; c+=metal*.035*smoothstep(.60,.75,n.g*n2.r*1.7);
#endif
#ifdef BODY
  ao=vAO*vAO; int id=int(vI+.5); c=uPal[id]; vec3 w=pow(abs(normalize(cross(dFdx(vR),dFdy(vR)))),vec3(4.)); w/=w.x+w.y+w.z;
  vec3 m=texture2D(uNoise,vR.zy*1.15).rgb*w.x+texture2D(uNoise,vR.xz*1.15).rgb*w.y+texture2D(uNoise,vR.xy*1.15).rgb*w.z;
  float k=clamp(9./dist-.35,0.,1.); vec2 cu=w.x>.5?vR.zy:(w.y>.5?vR.xz:vR.xy); vec3 t=texture2D(uCloth,cu*9.).rgb;
  if(id<=1){ float a=smoothstep(.50,.53,m.r+.12*(m.g-.5)), b=smoothstep(.57,.60,m.b); c=mix(c,c*uCamo.x,a); c=mix(c,c*uCamo.y,b*(1.-a)); c*=mix(.82,.68+.34*t.g,k); rough=.92; sp=.5; }
  else if(id==2||id==7){ c*=mix(.75,.5+.62*t.g,k); rough=.86; float web=step(.5,fract(vR.y*39.))*step(.012,abs(fract(vR.x*26.)-.5)); if(id==2) c*=.86+.14*web; sp=.6; }
  else if(id==3){ rough=.55+.2*m.g; c*=.8+.4*m.r; }
  else if(id==4){ rough=.5; }
  else if(id==5){ c*=mix(.8,.55+.6*t.g,k); rough=.8; sp=.7; }
  else if(id==6){ rough=.07; metal=0.; sp=1.4; }
  c*=.82+.3*m.g; float soil=smoothstep(.55,.0,vR.y)*.30*m.r; c=mix(c,vec3(.10,.085,.065),soil);
  float cl_=id<3||id==5||id==7?1.:0.; N=normalize(N+(vec3(m.r,m.g,m.b)-.5)*.10*(id==6?0.:1.)+(t-.5)*.12*k*cl_);
  if(dist<3.2){ float q=1.-dist/3.2; vec2 fu=cu*vec2(5.,2.2)+m.rg*.16; float fo=1.-abs(texture2D(uNoise,fu).b*2.-1.), f2=1.-abs(texture2D(uNoise,cu.yx*vec2(3.1,7.)+.4).g*2.-1.); float ht=(fo*fo*.0011+f2*f2*.0006)*(id<=1?1.:id==5?.45:.15)*cl_+t.g*.00013*cl_+(id==3?m.g*.0005:0.); N=hbump(N,vP,ht*q); ao*=1.-.16*q*cl_*(1.-fo)*(id<=1?1.:.3); if(id==5){ rough=.66+.2*t.g; } }
#endif
  vec3 n2_=N*N; vec3 E=n2_.x*(N.x>0.?uAmb[0]:uAmb[1])+n2_.y*(N.y>0.?uAmb[2]:uAmb[3])+n2_.z*(N.z>0.?uAmb[4]:uAmb[5]); E=(E+vec3(.014,.0145,.016))*ao*uGain;
  vec3 o=shade(vP,N,V,c,rough,metal,E,sp*mix(1.,ao,.7))+uEm*vC.rgb;
#ifdef BODY
  o+=E*(c*.35+.022)*pow(1.-max(dot(N,V),0.),2.5)*(id<3||id==5||id==7?1.:.25);
#endif
#ifdef NOFOG
  gl_FragColor=vec4(o,1.);
#else
  gl_FragColor=vec4(fog(o,vP,dist),1.);
#endif
}`;
export const AMB = () => ({ uAmb: { value: Array.from({ length: 6 }, () => new T.Vector3(.2, .2, .2)) } });
export function dynMaterial(o = {}) {
  const d = {}; if (o.gun) d.GUN = 1; if (o.body) d.BODY = 1; if (o.nofog) d.NOFOG = 1;
  return new T.ShaderMaterial({ defines: d, vertexShader: DV, fragmentShader: DF, side: o.two ? T.DoubleSide : T.FrontSide,
    uniforms: { ...G, ...(o.env || ENV()), ...(o.amb || AMB()), uGain: { value: o.gain ?? 1 }, uBase: { value: new T.Color(...(o.base || [1, 1, 1])) }, uMat: { value: new T.Vector4(o.rough ?? .6, o.metal ?? 0, 1, o.spec ?? 1) }, uEm: { value: new T.Color(...(o.em || [0, 0, 0])) }, uCloth: { value: o.cloth || null }, uPal: { value: o.pal || [] }, uCamo: { value: o.camo || new T.Vector3(.6, 1.35, 1) }, uBlood: { value: 0 } } });
}
// ---------------------------------------------------------------- glass
export function glassMaterial(env, rail) {
  return new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, defines: {},
    vertexShader: `varying vec3 vP,vN; varying vec2 vU; attribute float gone; varying float vG; void main(){ vec4 w=instanceMatrix*vec4(position,1.); vP=w.xyz; vN=mat3(instanceMatrix)*normal; vU=uv; vG=gone; gl_Position=projectionMatrix*viewMatrix*w; if(gone>.5) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `precision highp float; varying vec3 vP,vN; varying vec2 vU; varying float vG; ${COMMON}
    void main(){ vec3 V=cameraPosition-vP; float d=length(V); V/=d; vec3 N=normalize(vN); if(dot(N,V)<0.) N=-N; float nv=dot(N,V); float F=.04+.96*pow(1.-nv,5.); vec3 R=reflect(-V,N); vec3 q=boxR(vP,R); vec3 e=textureLod(uEnv,q,.6).rgb;
      vec2 g=abs(vN.x)>.5?vP.zy:vP.xy; float s=texture2D(uNoise,g*.35).r*.6+texture2D(uNoise,g*vec2(1.7,.45)).b*.5; float dirt=smoothstep(.45,.95,s)*.16+.015; vec2 ed=min(vU,1.-vU); dirt+=.10*smoothstep(.10,.0,min(ed.x,ed.y))*s;
      float a=clamp(F*1.1+dirt,0.,1.); vec3 c=(e*F*1.1+vec3(.55,.60,.60)*lum(textureLod(uEnv,N,uEnvL-1.).rgb)*dirt)/max(a,.001); c+=dyn(vP,N,V,vec3(.08),vec3(.04),.25); gl_FragColor=vec4(c,a); }`,
    uniforms: { ...G, ...env } });
}
// ---------------------------------------------------------------- sky and sea
export const SEA = { value: null };
export const SUN = new T.Vector3(.52, .50, -.66).normalize();
const SKYF = /*glsl*/`
uniform sampler2D uNoise; uniform vec3 uSun;
vec3 sky(vec3 d, float t){ float y=max(d.y,0.); vec3 c=mix(vec3(1.20,1.20,1.17),vec3(.99,1.11,1.26),smoothstep(0.,.22,y)); c=mix(c,vec3(.75,.90,1.11),smoothstep(.2,1.,y));
  vec2 p=d.xz/(y+.14); float n=texture2D(uNoise,p*.045+t*.0006).r*.6+texture2D(uNoise,p*.13+t*.0011).r*.28+texture2D(uNoise,p*.41).g*.12; float cl=smoothstep(.36,.66,n); float s=max(dot(d,uSun),0.);
  c*=mix(1.14,.70,cl*smoothstep(.02,.25,y)); c+=vec3(1.,.72,.42)*(pow(s,7.)*.55+pow(s,60.)*1.6*(1.-cl*.65)+pow(s,900.)*14.*(1.-cl)); return c; }`;
export function skyMaterial() {
  return new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: true, uniforms: { ...G, uSun: { value: SUN } },
    vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix*modelMatrix))*vec4(position,1.); gl_Position=p.xyww; gl_Position.z=p.w*.99999; }`,
    fragmentShader: `precision highp float; varying vec3 vD; uniform float uTime; ${SKYF} void main(){ gl_FragColor=vec4(sky(normalize(vD),uTime),1.); }` });
}
export function seaMaterial() {
  return new T.ShaderMaterial({ uniforms: { ...G, uSun: { value: SUN }, uSea: SEA },
    vertexShader: `varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `precision highp float; varying vec3 vP; uniform float uTime; ${SKYF}
    uniform sampler2D uSea;
    void main(){ vec3 V=cameraPosition-vP; float d=length(V); V/=d; vec2 p=vP.xz; float f=1./(1.+d*.020), f2=1./(1.+d*.0045); vec3 a=texture2D(uSea,p*.0062+vec2(.0035,.002)*uTime).rgb, b=texture2D(uSea,mat2(.86,.5,-.5,.86)*p*.021+vec2(-.008,.006)*uTime).rgb, e=texture2D(uSea,p*.083+vec2(.021,-.017)*uTime).rgb; vec2 n=(a.xy*2.-1.)*.22*f2+(b.xy*2.-1.)*.17*f2+(e.xy*2.-1.)*.12*f;
      vec3 N=normalize(vec3(n.x,1.,n.y)); float nv=max(dot(N,V),.0); float F=.02+.98*pow(1.-nv,5.)*mix(1.,.55,smoothstep(40.,400.,d)); vec3 R=reflect(-V,N); R.y=abs(R.y)+.06; float hh=a.z*.6+b.z*.4; vec3 c=mix(mix(vec3(.020,.052,.068),vec3(.055,.135,.150),smoothstep(.45,.85,hh)),sky(normalize(R),uTime)*.80,F);
      float foam=smoothstep(.76,.90,hh)*smoothstep(.45,.75,e.z)*f2; float ax=abs(p.y)-15.2+max(0.,(p.x-34.)*.5); float hb=smoothstep(5.,0.,ax)*step(-46.,p.x)*step(p.x,62.); float fo=texture2D(uNoise,p*vec2(.05,.16)+vec2(uTime*.02,0.)).g; foam=max(foam*.55,hb*smoothstep(.42,.70,fo+hb*.14)); c=mix(c,vec3(.95,1.,1.),foam*.8);
      c=mix(c,vec3(1.17,1.18,1.16),1.-exp(-d*.0010)); gl_FragColor=vec4(c,1.); }` });
}
export { COMMON, SKYF };
