// All GLSL for Barrel Line. World space is a straight line along -z; the line's curves are applied
// only when projecting, so lighting and collisions stay exact.
const GL={};
GL.bake=`
varying vec2 vUv;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  float a=h21(mod(i,per)),b=h21(mod(i+vec2(1,0),per)),c=h21(mod(i+vec2(0,1),per)),d=h21(mod(i+1.,per));
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float v2(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(mod(i,per)),h21(mod(i+vec2(1,0),per)),f.x),mix(h21(mod(i+vec2(0,1),per)),h21(mod(i+1.,per)),f.x),f.y);}
float fbm(vec2 u,float per,int oct){float a=.5,s=0.,n=0.;for(int i=0;i<8;i++){if(i>=oct)break;s+=a*vn(u*per+float(i)*3.7,per);n+=a;per*=2.;a*=.5;}return s/n;}
float rb(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float box(vec2 p,vec4 r){vec2 c=(r.xy+r.zw)*.5;return rb(p-c,(r.zw-r.xy)*.5,.0);}
#if KIND==0
const vec2 M=vec2(3.613,3.75);
#else
const vec2 M=vec2(12.,12.);
#endif
struct S{vec3 a;float r;float h;float ao;};
S surf(vec2 u){S o;vec2 p=u*M;float n1=fbm(u,6.,6),n2=fbm(u+.37,24.,5),n3=vn(u*220.,220.),n4=vn(u*90.,90.);o.ao=1.;
#if KIND==0
  // precast concrete guideway segments
  float fv=fract(u.y*2.)*1.875,dj=min(fv,1.875-fv);float du=abs(fract(u.x-.25+.5)-.5)*M.x;
  o.h=.004*n1+.0025*n2+.0012*n3;o.a=mix(vec3(.20,.195,.185),vec3(.36,.35,.33),smoothstep(.25,.75,n1*.6+n2*.4));
  float form=v2(vec2(u.x*3.,u.y*28.),vec2(3.,28.));o.a*=.9+.2*form;o.h+=.0015*form;
  float pore=smoothstep(.83,.95,n4)*smoothstep(.45,.6,n1);o.h-=.006*pore;o.a*=1.-.45*pore;
  float gr=smoothstep(.018,.007,dj);o.h-=.03*gr;o.ao*=1.-.75*gr;o.a*=1.-.55*gr;
  vec2 q=vec2((fract(u.x*4.)-.5)*M.x/4.,dj-.2);float pk=rb(q,vec2(.07,.05),.025),w=smoothstep(.012,-.02,pk);o.h-=.045*w;o.ao*=1.-.6*w;o.a*=1.-.3*w;
  float bw=smoothstep(.006,-.004,length(q)-.022);o.h+=.03*bw;o.a=mix(o.a,vec3(.2,.09,.045),bw);o.r=.62-.2*n2;
#elif KIND==1
  // tenement: tiled render, recessed windows, sills, slab lines, downpipes
  vec2 c=vec2(fract(u.x*4.),fract(u.y*4.)),id=floor(u*4.);vec2 m=c*3.;
  float drip=v2(vec2(u.x*70.,u.y*3.),vec2(70.,3.));
  o.a=mix(vec3(.30,.28,.25),vec3(.44,.42,.38),n1);vec2 tl=fract(u*vec2(240.,240.));float mo=max(step(tl.x,.07),step(tl.y,.07));o.a*=1.-.22*mo;o.h=-.002*mo+.003*n2;
  o.a*=mix(1.,.45,smoothstep(.45,.8,drip)*smoothstep(1.,.35,c.y)*.9);
  float slab=smoothstep(.13,.11,m.y);o.h+=.07*slab;o.a=mix(o.a,vec3(.34,.33,.31)*(.6+.6*n2),slab);o.ao*=1.-.45*smoothstep(.34,.12,m.y)*(1.-slab);
  float wn=box(c,vec4(.16,.30,.74,.80));float in_=smoothstep(.004,-.004,wn);o.h-=.16*in_;o.ao*=mix(1.,.5,smoothstep(.0,-.05,wn)*0.+in_*.3);
  float fr=smoothstep(.022,.016,abs(wn+.010));o.a=mix(o.a,vec3(.12,.12,.12),fr);o.h+=.03*fr;
  float mul=smoothstep(.012,.007,abs(c.x-.45))*in_;o.a=mix(o.a,vec3(.12),mul);o.h+=.05*mul;
  float sill=smoothstep(.003,-.003,box(c,vec4(.13,.262,.77,.292)));o.h+=.09*sill;o.a=mix(o.a,vec3(.42),sill*.6);
  float pip=abs(m.x-2.72)-.045;float pp=smoothstep(.006,-.006,pip);o.h+=pp*.07*sqrt(max(1.-pow(abs(m.x-2.72)/.05,2.),0.));o.a=mix(o.a,mix(vec3(.25,.24,.22),vec3(.22,.10,.05),n2),pp);o.ao*=1.-.4*smoothstep(.09,.0,abs(pip))*(1.-pp);
  float grl=smoothstep(.002,-.002,box(c,vec4(.80,.40,.885,.56)));o.a=mix(o.a,vec3(.10),grl);o.r=.55+.2*n2;
#elif KIND==2
  // curtain wall: glass, mullions, spandrel
  vec2 c=vec2(fract(u.x*8.),fract(u.y*3.));float mu=min(c.x,1.-c.x)*1.5,tr=min(c.y,1.-c.y)*4.;
  float ml=smoothstep(.045,.035,mu),hl=smoothstep(.06,.05,tr);float sp=smoothstep(.215,.205,c.y);o.a=vec3(.02);o.h=.0;o.r=.08;
  o.a=mix(o.a,vec3(.055,.06,.065)*(.8+.4*n1),sp);o.r=mix(o.r,.30,sp);float s2=smoothstep(.05,.04,abs(c.y-.215)*4.);float k=max(max(ml,hl),s2);o.h+=.10*k;o.a=mix(o.a,vec3(.15,.155,.16)*(.7+.5*n2),k);o.r=mix(o.r,.38,k);o.ao=1.-.35*(1.-k)*smoothstep(.16,.04,mu);
#elif KIND==3
  // board-marked concrete, deep splayed windows
  vec2 c=vec2(fract(u.x*3.),fract(u.y*3.));vec2 m=c*4.;float bd=v2(vec2(u.x*72.,u.y*4.),vec2(72.,4.));o.a=mix(vec3(.20,.195,.19),vec3(.35,.34,.32),n1)*(.82+.3*bd);o.h=.006*bd+.004*n2;
  float drip=v2(vec2(u.x*60.,u.y*2.),vec2(60.,2.));o.a*=mix(1.,.4,smoothstep(.5,.85,drip)*smoothstep(.95,.2,c.y));
  float wn=box(c,vec4(.14,.32,.86,.76));float rv=smoothstep(.06,-.01,wn);o.h-=.55*rv;o.ao=mix(1.,.55,rv);float in_=smoothstep(.003,-.003,wn);o.a=mix(o.a,vec3(.03),in_);
  float mul=smoothstep(.012,.008,abs(fract(c.x*4.)-.5)*.25)*in_;o.a=mix(o.a,vec3(.1),mul);o.h+=.06*mul;
  float jn=smoothstep(.03,.015,min(m.x,4.-m.x));o.h-=.04*jn;o.ao*=1.-.5*jn;float jy=smoothstep(.03,.015,min(m.y,4.-m.y));o.h-=.04*jy;o.ao*=1.-.5*jy;o.r=.6+.2*n2;
#else
  // industrial cladding, louvres, stains
  vec2 c=vec2(fract(u.x*2.),fract(u.y*2.));vec2 m=c*6.;float cr=fract(u.x*48.);float rib=smoothstep(.0,.18,cr)*smoothstep(.62,.44,cr);o.h=.045*rib;o.a=mix(vec3(.13,.145,.15),vec3(.21,.21,.20),n1);
  float st=smoothstep(.46,.7,v2(vec2(u.x*90.,u.y*3.),vec2(90.,3.))*.6+n1*.5);o.a=mix(o.a,vec3(.17,.075,.035),st*.85);o.r=mix(.38,.75,st);
  float jy=smoothstep(.05,.03,min(m.y,6.-m.y));o.h+=.05*jy;o.a=mix(o.a,vec3(.11),jy);
  float lv=smoothstep(.004,-.004,box(c,vec4(.58,.55,.93,.88)));float sl=fract(u.y*2.*24.);o.h=mix(o.h,.06*sl-.05,lv);o.a=mix(o.a,vec3(.10,.10,.10)*(.5+sl),lv);o.ao*=mix(1.,.35+.6*sl,lv);
  float in_=smoothstep(.004,-.004,box(c,vec4(.08,.62,.48,.80)));o.h=mix(o.h,-.12,in_);o.a=mix(o.a,vec3(.03),in_);float mul=smoothstep(.012,.008,abs(fract(c.x*10.)-.5)*.1)*in_;o.a=mix(o.a,vec3(.09),mul);
#endif
  return o;}
void main(){
#if MODE==2
  gl_FragColor=vec4(fbm(vUv,4.,7),fbm(vUv+.31,12.,6),abs(fbm(vUv+.7,5.,6)*2.-1.)*2.,vn(vUv*128.,128.)*.5+.5*vn(vUv*256.,256.));
#elif MODE==0
  S s=surf(vUv);gl_FragColor=vec4(sqrt(s.a),s.r);
#else
  float e=1./1024.;S s=surf(vUv);float hx=surf(vUv+vec2(e,0)).h-surf(vUv-vec2(e,0)).h,hy=surf(vUv+vec2(0,e)).h-surf(vUv-vec2(0,e)).h;
  vec3 n=normalize(vec3(-hx/(2.*e*M.x),-hy/(2.*e*M.y),1.));gl_FragColor=vec4(n.xy*.5+.5,s.ao,1.);
#endif
}`;

GL.common=`
#define RR 4.6
#define PI 3.14159265
#define TC .66
#define TG 1.16
uniform float uS,uT,uGlow;uniform vec4 uC[4];
vec2 bend(float d){vec2 o=vec2(0.);
  for(int i=0;i<3;i++)o.x+=uC[i].x*(sin(uC[i].z+uC[i].y*d)-sin(uC[i].z)-uC[i].y*d*cos(uC[i].z));
  o.y=uC[3].x*(sin(uC[3].z+uC[3].y*d)-sin(uC[3].z)-uC[3].y*d*cos(uC[3].z));return o;}
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float inSt(float s){float m=mod(s,480.);return step(372.,m)*step(m,468.);}
// the line runs straight through a block of flats once in every district but the open one
float inTun(float s){float m=mod(s,480.),z=floor(mod(s,1920.)/480.);return z==2.?0.:step(228.,m)*step(m,288.);}
vec3 zlamp(float z){return z<.5?vec3(1.,.63,.32):z<1.5?vec3(.74,.90,1.):z<2.5?vec3(1.,.70,.42):vec3(1.,.50,.20);}
vec3 zrim(float z){return z<.5?vec3(1.,.16,.12):z<1.5?vec3(.10,.75,1.):z<2.5?vec3(1.,.42,.10):vec3(1.,.30,.05);}
vec3 lampCol(float i){i=mod(i,160.);float s=(i+.5)*12.;if(inSt(s)>.5)return vec3(1.,.93,.82)*.9;
  float h=h11(i+3.),z=floor(i/40.),tu=inTun(s);if(tu<.5&&mod(i,2.)>.5)return vec3(0.);if(h<.10)return vec3(0.);
  vec3 c=zlamp(z);if(tu>.5)c=vec3(.86,1.,.86)*.50;if(h>.93)c*=.25+.75*step(.35,h11(floor(uT*17.)+i));return c*(.75+.4*h11(i+77.));}
float lampHalf(float i){return mix(.55,5.2,inSt((mod(i,160.)+.5)*12.));}
vec2 lampXY(float i){return vec2(mod(i,4.)<1.5?3.3:-3.3,2.72);}
// haze: thick and lit from below by the streets, thinner and darker overhead
vec3 zhaze(float z){return z<.5?vec3(.078,.040,.062):z<1.5?vec3(.020,.062,.086):z<2.5?vec3(.135,.078,.056):vec3(.165,.080,.040);}
vec3 zsky(float z){return z<.5?vec3(.013,.013,.026):z<1.5?vec3(.006,.019,.033):z<2.5?vec3(.034,.024,.028):vec3(.034,.018,.015);}
void zmix(float s,out vec3 hz,out vec3 sk){float m=mod(s,1920.)/480.,z=floor(m),f=smoothstep(.82,1.,fract(m)),y=mod(z+1.,4.);hz=mix(zhaze(z),zhaze(y),f);sk=mix(zsky(z),zsky(y),f);}
vec3 hazeCol(float el,vec3 hz,vec3 sk){return mix(mix(sk,hz,exp(-max(el,0.)*3.2)),hz*2.1,smoothstep(.02,-.55,el));}
`;

GL.light=`
uniform sampler2D tNoise;uniform samplerCube tEnv;uniform float uEnvOn;uniform vec3 uCam,uH;
uniform vec4 uPL[4];uniform vec3 uPC[4];uniform vec4 uBx[4];uniform vec2 uBd[4];uniform vec4 uMe;uniform float uHead,uDens,uFillW;
float D_G(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d);}
vec3 spec(vec3 N,vec3 V,vec3 L,float a,float aw,vec3 F0){vec3 H=normalize(V+L);float nl=max(dot(N,L),0.),nv=max(dot(N,V),.02),nh=max(dot(N,H),0.);
  float k=a*.5+.03;float g=.25/((nl*(1.-k)+k)*(nv*(1.-k)+k));float nrm=a/aw;return (F0+(1.-F0)*pow(1.-max(dot(V,H),0.),5.))*D_G(nh,aw)*nrm*nrm*g*nl;}
vec3 cubeDir(vec3 P,vec3 R){ // parallax-correct against the canyon walls
  vec3 lo=vec3(-14.,-60.,-60.),hi=vec3(14.,90.,20.);vec3 O=P-vec3(0.,-2.4,0.);vec3 t=max((lo-O)/(R+1e-5),(hi-O)/(R+1e-5));float k=min(t.x,min(t.y,t.z));return O+R*k;}
vec3 envL(vec3 d,float lod){return textureLod(tEnv,d,lod).rgb;}
vec3 bore(vec3 P,vec3 R){float a=max(dot(R.xy,R.xy),1e-3),b=dot(P.xy,R.xy),c=min(dot(P.xy,P.xy)-RR*RR,-.01);float t=min((-b+sqrt(b*b-a*c))/a,70.);vec3 H=P+R*t;float s=uS-H.z,i=floor(s/12.);vec3 o=vec3(0.);
  for(int k=0;k<2;k++){float j=i+(k==0?0.:(fract(s/12.)<.5?-1.:1.));vec2 lp=lampXY(j);float hl=lampHalf(j);float dz=max(abs(s-(j+.5)*12.)-hl,0.);float d2=dot(H.xy-lp,H.xy-lp)+dz*dz;vec3 lc=lampCol(j);o+=lc*(1.1/(d2+1.2)+.02)+lc*3.*smoothstep(.16,.05,length(H.xy-lp*1.06)*.4)*step(dz,.01);}
  return o*(.2+.7*texture2D(tNoise,vec2(atan(H.x,-H.y)*.6,s*.12)).r)*exp(-t*.012);}
vec3 envSpec(vec3 P,vec3 N,vec3 V,float ro){vec3 R=reflect(-V,N);float s=uS-P.z;if(inTun(s)>.5)return bore(P,R)*step(ro,.6);
  float lod=ro*ro*3.5+ro*3.2;vec3 T=normalize(vec3(0.,1.,0.)-N*N.y+vec3(0.,1e-3,0.)),c=vec3(0.);
  // wet, rough surfaces smear lights along the plane of view; five taps along that axis give the long streaks
  vec3 ax=normalize(V-N*dot(N,V)+1e-4);float sp=ro*.55;
  c+=envL(cubeDir(P,R),lod)*.34;c+=envL(cubeDir(P,normalize(reflect(-V,normalize(N+ax*sp*.5)))),lod)*.22;c+=envL(cubeDir(P,normalize(reflect(-V,normalize(N-ax*sp*.5)))),lod)*.22;
  c+=envL(cubeDir(P,normalize(reflect(-V,normalize(N+ax*sp)))),lod+.5)*.11;c+=envL(cubeDir(P,normalize(reflect(-V,normalize(N-ax*sp)))),lod+.5)*.11;
  return c*2.1;}
vec3 envDiff(vec3 P,vec3 N){N=normalize(N+1e-5);if(inTun(uS-P.z)>.5)return vec3(.05,.055,.05);return (envL(N,5.)*.5+envL(normalize(N+vec3(.5,.3,0.)),5.)*.17+envL(normalize(N+vec3(-.5,.3,0.)),5.)*.17+envL(normalize(N+vec3(0.,.4,-.6)),5.)*.16);}
float boxAO(vec3 P){float o=1.;for(int i=0;i<4;i++){vec4 b=uBx[i];float d=-P.z;vec3 q=vec3(max(max(b.x-P.x,P.x-b.y),0.),max(max(b.z-P.y,P.y-b.w),0.),max(max(uBd[i].x-d,d-uBd[i].y),0.));o*=mix(.10,1.,smoothstep(0.,1.5,length(q)));}return o;}
vec3 lit(vec3 P,vec3 N,vec3 V,vec3 al,float ro,float me,float ao,float vis){
  float a=max(ro*ro,.0025);vec3 F0=mix(vec3(.04),al,me),df=al*(1.-me)/PI,o=vec3(0.);vec3 R=reflect(-V,N);float s=uS-P.z,i0=floor(s/12.+.5)-2.;
  for(int k=0;k<4;k++){float i=i0+float(k);vec3 lc=lampCol(i);if(lc.r+lc.g<.01)continue;float hl=lampHalf(i);vec3 lp=vec3(lampXY(i),-((i+.5)*12.-uS));
    vec3 A=lp-vec3(0,0,hl)-P;vec3 L=vec3(lp.xy,clamp(P.z,lp.z-hl,lp.z+hl))-P;float d2=dot(L,L);L/=sqrt(d2);float at=20.*(.5+hl*.45)/(d2+.35);o+=df*lc*at*max(dot(N,L)*.92+.08,0.)*vis;
    vec3 ab=vec3(0,0,2.*hl);float rd=dot(R,ab);float tt=clamp((dot(R,A)*rd-dot(A,ab))/(4.*hl*hl-rd*rd+1e-4),0.,1.);vec3 C=A+ab*tt;vec3 cr=dot(C,R)*R-C;C+=cr*clamp(.05/max(length(cr),1e-4),0.,1.);float dc=length(C);
    o+=min(spec(N,V,C/dc,a,clamp(a+.05/dc,0.,1.),F0),vec3(30.))*lc*(17./(dc*dc+.35))*vis;}
  o+=al*(1.-me*.8)*envDiff(P,N)*ao*2.7;
  for(int k=0;k<4;k++){if(uPL[k].w<=0.)continue;vec3 L=uPL[k].xyz-P;float d2=dot(L,L);L/=sqrt(d2);float sp=k==0?smoothstep(-.1,.35,-L.z):1.;float I=uPL[k].w/(d2+.4)*sp;
    o+=(df*max(dot(N,L),0.)+min(spec(N,V,L,a,clamp(a+(k==0?.10:.02),0.,1.),F0),vec3(k==0?5.:30.)))*uPC[k]*I;}
  o=o/(1.+max(max(o.r,max(o.g,o.b))-2.2,0.)*.30);
  {vec3 L=uH-P;float d2=dot(L,L);L/=sqrt(d2);float cone=smoothstep(-1.,1.05,L.z);cone*=cone;float I=uHead*2.1*cone/(d2+7.);o+=(df*max(dot(N,L)*.9+.1*cone,0.)+min(spec(N,V,L,a,clamp(a+.03,0.,1.),F0),vec3(20.)))*vec3(1.,.95,.88)*I;}
  {vec3 L=uCam+vec3(0.,.12,0.)-P;float d2=dot(L,L);L/=sqrt(d2);vec3 Lk=normalize(vec3(-.55,.75,.35));float I=uFillW/(d2+5.)*smoothstep(26.,4.,sqrt(d2));o+=(df*(max(dot(N,L),0.)*.35+max(dot(N,normalize(L*.5+Lk)),0.)*.9)+min(spec(N,V,L,a,clamp(a+.12,0.,1.),F0),vec3(3.))*.35)*vec3(.90,.96,1.)*I;}
  float fr=pow(1.-max(dot(N,V),0.),5.);vec3 F=F0+(max(vec3(1.-ro),F0)-F0)*fr;o+=envSpec(P,N,V,ro)*F*mix(ao,1.,.3)*(1.-.4*ro);
  return o*mix(.35,1.,ao);}
vec3 fogIt(vec3 c,vec3 P){vec3 v=P-uCam;float L=length(v),d=-P.z,s=uS+d;vec3 e=v/max(L,1e-3);vec3 hz,sk;zmix(uS+min(max(d,0.),300.)*.5,hz,sk);
  float hd=exp(-clamp((P.y+uCam.y)*.5+30.,0.,140.)*.018)*1.55;{float zz=mod(s,1920.)/480.;hd*=1.-.25*smoothstep(1.8,2.1,zz)*smoothstep(3.1,2.8,zz);}float f=1.-exp(-L*uDens*hd);vec3 fc=hazeCol(e.y,hz,sk);
#ifndef LITE
  fc+=textureLod(tEnv,e,4.6).rgb*.34*uEnvOn;
#endif
  if(inTun(uS)>.5&&d<70.)f*=.5;else if(inTun(s)>.5)f=min(f*1.5,1.);c=mix(c,fc,f);if(uPL[0].w>0.)c+=uPC[0]*uPL[0].w*3.0e-6*min(max(d,0.),60.)*exp(-abs(d+uPL[0].z)*.03);return c;}
float blurA(vec3 P){return clamp(13./max(-P.z,1.),.06,1.)*mix(.30,1.,smoothstep(3.,10.,-P.z));}
`;

GL.propVS=`
attribute vec3 col;attribute vec4 mt;attribute float aK;
centroid varying vec3 vP,vN,vL,vC;centroid varying vec4 vM;centroid varying vec2 vU;flat varying float vI;
void main(){vec4 p=vec4(position,1.);vec3 n=normal;vL=position;vC=col;vM=mt;vU=uv;vI=0.;
#ifdef LAMP
  float i=floor(uS/12.)+aK;vI=i;vec2 xy=lampXY(i);float sg=sign(xy.x),st=inSt((mod(i,160.)+.5)*12.);float on=max(st,max(inTun((mod(i,160.)+.5)*12.),1.-step(.5,mod(i,2.))));
  p.x*=sg;n.x*=sg;if(mt.w>1.5){if(st+inTun((mod(i,160.)+.5)*12.)>.5)p.xyz=vec3(0.,-99.,0.);}else p.z*=lampHalf(i)/.75;p.xyz+=vec3(xy,-((i+.5)*12.-uS));if(on<.5)p.xyz=vec3(0.,-99.,0.);
#else
#ifdef USE_INSTANCING
  p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
#endif
  p=modelMatrix*p;n=mat3(modelMatrix)*n;
#endif
  vP=p.xyz;vN=n;p.xy+=bend(-p.z);gl_Position=projectionMatrix*viewMatrix*p;}`;

GL.wallFS=`
uniform sampler2D tG0,tGn0;varying vec3 vP;
uniform vec4 uSg[8],uSc[8];
vec3 signRefl(vec3 P,vec3 R,float ro){vec3 o=vec3(0.);if(R.z>-.02)return o;for(int i=0;i<8;i++){if(uSc[i].w<=0.)continue;float t=(P.z+uSg[i].z)/(-R.z);if(t<.5)continue;vec3 H=P+R*t;float a=max(abs(H.x-uSg[i].x)-uSg[i].w*.5,0.)/(.10+.020*t*ro),e=max(abs(H.y-uSg[i].y)-uSc[i].w*.5,0.)/(.5+.30*t*ro);o+=uSc[i].rgb*exp(-a*a-e*e)*uSc[i].w/(uSc[i].w+.22*t*ro);}return o;}
vec3 ripples(vec2 p,float t){vec2 o=vec2(0.);for(int k=0;k<2;k++){float sc=k==0?5.:8.;vec2 q=p*sc+float(k)*7.3,i=floor(q),f=fract(q)-.5;vec2 h=h22(i+float(k)*31.);float tt=fract(t*(.9+.4*h.x)+h.y);vec2 c=(h-.5)*.4;vec2 e=f-c;float r=length(e);float w=sin((r-tt*.55)*62.)*exp(-pow((r-tt*.55)*16.,2.))*(1.-tt)*step(.02,r);o+=e/(r+1e-3)*w;}return vec3(o,0.);}
void main(){
  vec3 P=vP;float th=atan(P.x,-P.y),s=uS-P.z,tu=inTun(s);if(tu<.5&&abs(th)>TC)discard;
  vec3 Nw=vec3(-sin(th),cos(th),0.),Tu=vec3(cos(th),sin(th),0.);vec3 px=dFdx(P),py=dFdy(P);vec2 k=vec2(8./(2.*PI*RR),1./3.75);
  vec2 uv=vec2(th*8./(2.*PI),s/3.75),dx=vec2(dot(Tu,px),-px.z)*k,dy=vec2(dot(Tu,py),-py.z)*k;
  vec4 A=textureGrad(tG0,uv,dx,dy),B=textureGrad(tGn0,uv,dx,dy);vec3 al=A.rgb*A.rgb;float ro=A.a,ao=B.b;vec2 n2=(B.rg*2.-1.)*1.2;
  vec4 G=textureGrad(tNoise,vec2(th*RR/7.5,s/15.),vec2(dot(Tu,px),-px.z)/vec2(7.5,15.),vec2(dot(Tu,py),-py.z)/vec2(7.5,15.));
  vec4 K=textureGrad(tNoise,vec2(th*RR/26.,s/2.4),vec2(dot(Tu,px)/26.,-px.z/2.4),vec2(dot(Tu,py)/26.,-py.z/2.4));
  al*=mix(.6,1.1,smoothstep(.3,.7,G.r));float rust=smoothstep(.62,.78,K.r*.5+G.g*.5);al=mix(al,vec3(.16,.07,.035),rust*.5);
  float fl=smoothstep(.55,.2,abs(th)+.12*(G.r-.5));al=mix(al,mix(vec3(.11,.10,.092),vec3(.20,.185,.17),G.g),fl*.6);
  // rain film: runs down the sides, pools in the drain
  float out_=1.-tu;ro=mix(ro,.86,tu);float run=smoothstep(.36,.62,K.r*.6+K.g*.5)*out_;float film=out_*mix(.55,1.,run);al*=mix(1.,.36,film);ro=mix(ro,mix(.40,.20,run),film);n2*=mix(1.,.45,film);
  vec3 N=normalize(Nw*max(sqrt(max(1.-dot(n2,n2),0.)),.25)+Tu*n2.x+vec3(0,0,-1)*n2.y);
  if(out_>.5){float sp=texture2D(tNoise,vec2(th*2.4,s*.21-uT*.02)).g-.5;N=normalize(N+Tu*sp*.05*run+vec3(0,0,1)*(texture2D(tNoise,vec2(th*3.+uT*.12*sign(th),s*.9)).r-.5)*.07*run);}
  float pud=texture2D(tNoise,vec2(P.x*.10,s*.0417)).r;float lv=mix(.014+.062*smoothstep(.40,.66,pud),-.02+.05*smoothstep(.4,.6,pud),tu);float wd=lv-(P.y+RR)+.012*(K.g-.5);
  float wet=smoothstep(-.05,.0,wd+.03*(K.g-.5));al*=1.-.4*wet;ro=mix(ro,.22,wet*.7);float wa=smoothstep(-.004,.016,wd);float dd=-P.z;
  if(wa>0.){vec2 q=vec2(P.x,s);float t=uT*.35;vec2 rp=(texture2D(tNoise,q*.22+vec2(t*.1,t*.06)).rg+texture2D(tNoise,q*.53-vec2(t*.09,t*.12)).gr-1.)*.07;
    if(out_>.5&&dd<26.)rp+=ripples(q,uT).xy*.16*smoothstep(26.,8.,dd);N=normalize(mix(N,normalize(vec3(rp.x,1.,-rp.y)),wa));ro=mix(ro,.055,wa);al=mix(al,al*.55,wa);ao=mix(ao,1.,wa);}
  else if(out_>.5&&dd<14.){vec3 r=ripples(vec2(th*RR,s),uT*1.2)*.05*smoothstep(14.,5.,dd);N=normalize(N+Tu*r.x+vec3(0,0,-1)*r.y);}
  vec3 V=normalize(uCam-P);float bo=boxAO(P);{vec3 q=P-uMe.xyz;float dn=length(vec2(length(q.xy)*2.0,q.z*1.15));bo*=mix(.45,1.,smoothstep(.10,.85+uMe.w,dn));float cs=length(max(abs(vec2(dot(q,Tu),q.z))-vec2(.09,.50),0.));bo*=mix(.34+min(uMe.w,.6),1.,smoothstep(.0,.13+uMe.w*.5,cs));}
  vec3 c=lit(P,N,V,al,ro,0.,ao*bo,mix(.1,1.,bo));
  // neon smeared down the wet concrete: broken up by the film of water, strongest where it runs
  if(out_>.5){float n1=texture2D(tNoise,vec2(th*1.9,s*.27)).g-.5,n2b=texture2D(tNoise,vec2(th*6.,s*.8)).r-.5;vec3 Nf=normalize(mix(Nw,vec3(0.,1.,0.),wa)+Tu*(n1*.10+n2b*.05)*(1.-.6*wa)+vec3(0.,0.,1.)*n2b*.05);vec3 R=reflect(-V,Nf);
    float g=.075+.925*pow(1.-max(dot(Nf,V),0.),3.2);float rl=smoothstep(.40,.62,K.r*.75+.25*texture2D(tNoise,vec2(th*3.1,s*1.3)).r);float br=mix(.10+.62*rl,.92,wa);vec3 st=signRefl(P,R,mix(1.,.55,wa))*1.6+(envL(cubeDir(P,R),3.2)*.6+envL(cubeDir(P,normalize(R+vec3(0.,.2,0.))),3.4)*.4)*.8;c+=st*g*br*mix(bo,1.,.45);}
  gl_FragColor=vec4(fogIt(c,P),blurA(P));}`;

GL.glassFS=`
varying vec3 vP;
void main(){vec3 P=vP;float th=atan(P.x,-P.y),s=uS-P.z;if(inTun(s)>.5)discard;vec3 Nw=vec3(-sin(th),cos(th),0.),Tu=vec3(cos(th),sin(th),0.)*sign(th);
  vec3 V=normalize(uCam-P);float d=-P.z;vec3 N=Nw;vec2 q=vec2(s,abs(th)*RR);float fade=smoothstep(15.,4.,d);float drop=0.;
  // standing beads and rivulets on the inside face
  if(fade>0.){for(int k=0;k<2;k++){float sc=k==0?9.:17.;vec2 g=q*sc+float(k)*5.1,i=floor(g),f=fract(g)-.5;vec2 h=h22(i);float r=.05+.30*h.x*h.x*h.y;vec2 e=f-(h22(i+17.)-.5)*(1.-2.*r);float l=length(e*vec2(1.,.8+.3*h.y));float m=smoothstep(r,r*.55,l)*step(.80,h11(h.x*91.+h.y*7.))*(1.-smoothstep(.10,.35,fwidth(g.x)+fwidth(g.y)));drop=max(drop,m);N=normalize(N+(Tu*e.y+vec3(0,0,-1)*e.x)*m*3.2*fade);}
    float rv=texture2D(tNoise,vec2(s*.55,q.y*.05+uT*.05)).g;float rl=smoothstep(.60,.66,rv);N=normalize(N+vec3(0,0,1)*(texture2D(tNoise,vec2(s*.55+.01,q.y*.05+uT*.05)).g-rv)*9.*rl*fade);drop=max(drop,rl*.5);}
  float nv=abs(dot(N,V));float F=.05+.95*pow(1.-nv,5.);float dirt=texture2D(tNoise,vec2(s*.09,q.y*.3)).r;float edge=smoothstep(TC+.10,TC,abs(th));
  vec3 R=reflect(-V,faceforward(N,-V,N));vec3 c=envL(cubeDir(P,R),1.)*min(F*1.6+.03,.85);float bo=boxAO(P);
  float s0=s,i0=floor(s0/12.+.5)-1.;for(int k=0;k<2;k++){float i=i0+float(k);vec3 lc=lampCol(i);vec3 L=vec3(lampXY(i),-((i+.5)*12.-uS))-P;float d2=dot(L,L);c+=lc*spec(faceforward(N,-V,N),V,L/sqrt(d2),.012,.03,vec3(.04))*8./(d2+.5);}
  if(uPL[0].w>0.){vec3 L=uPL[0].xyz-P;float d2=dot(L,L);c+=uPC[0]*uPL[0].w/(d2+1.)*(.0025+.02*drop)*smoothstep(-.1,.35,-L.z/sqrt(d2));}
  c+=envDiff(P,Nw)*(.05*dirt+.18*edge*dirt);float tr=(1.-min(F*1.3,.85))*(.80-.16*dirt-.35*edge)*mix(1.,.86,drop*fade);
  vec3 v=P-uCam;float f=1.-exp(-length(v)*uDens*.9);gl_FragColor=vec4(c*bo*(1.-f),mix(tr,1.,f*.0));}`;

GL.propFS=`
uniform sampler2D tText;uniform float uRow,uFl,uFill;centroid varying vec3 vP,vN,vL,vC;centroid varying vec4 vM;centroid varying vec2 vU;flat varying float vI;
vec3 cabin(vec3 P,vec3 I){vec3 lo=vec3(-1.36,-3.45,-1e4),hi=vec3(1.36,-1.22,1e4);vec3 iv=1./(I+vec3(1e-5));vec3 t3=max((lo-P)*iv,(hi-P)*iv);float t=min(t3.x,t3.y);vec3 H=P+I*t;vec3 w=vec3(1.,.96,.88);vec3 c;float z=vL.z-vP.z+H.z;float lt=.55+.45*smoothstep(1.2,.0,abs(fract(z/2.)-.5)*2.);
  if(t3.y<t3.x){if(I.y>0.){float sp=smoothstep(.2,.17,abs(abs(H.x)-.55));c=w*(.42+3.4*sp*step(.06,fract(z/2.)));}else{c=w*.10*lt;c+=w*.25*pow(1.-abs(I.y),4.);}}
  else{float y=H.y;float pn=fract(z/1.9);bool win=y>-2.45&&y<-1.6&&pn>.12&&pn<.88;c=win?vec3(.012,.015,.018):w*.34*lt;if(y<-2.62){c=mix(vec3(.05,.18,.20),vec3(.07,.24,.26),step(.5,fract(z/.55)))*.8*lt;if(y<-3.05)c=vec3(.03);if(fract(z/.55)<.06)c*=.3;c*=.65+.35*smoothstep(-3.05,-2.65,y);}if(y>-1.55)c=mix(vec3(.5,.48,.4),vec3(.42,.16,.08),step(.5,h11(floor(z/.7))))*.6*step(.05,fract(z/.7));}
  float tx=-P.x/(I.x+1e-5);if(tx>0.&&tx<t){float zz=z-H.z+P.z+I.z*tx;float dp=abs(fract(zz/2.6)-.5)*2.6*abs(I.x);if(dp<.017)c=w*(.12+.3*(1.-dp/.017));}return c*1.7;}
void main(){vec3 P=vP,N=normalize(vN),V=normalize(uCam-P);if(dot(N,V)<0.)N=-N;vec3 al=vC;float ro=vM.x,me=vM.y,k=floor(vM.z+.5),ao=min(vM.w,1.);vec3 em=vec3(0.);vec3 q=vL;vec3 an=abs(N);vec2 tu=an.x>an.y&&an.x>an.z?q.zy:an.y>an.z?q.xz:q.xy;vec4 G=texture2D(tNoise,tu*(an.y>an.x&&an.y>an.z?vec2(.31):vec2(.9,.055))),G2=texture2D(tNoise,tu*1.3);float s=uS-P.z;
#ifdef BOARD
  float bA=0.;
#else
  float bA=blurA(P);
#endif
#ifdef LAMP
  if(k==1.){vec3 lc=lampCol(vI);gl_FragColor=vec4(fogIt(lc*9.+.012,P),bA);return;}
#endif
  if(k==9.){float z=floor(mod(s,1920.)/480.);vec3 c=zrim(z);float g=step(.035,abs(fract(s/3.75)-.5)*0.+fract(s/3.75));if(inTun(s)>.5)discard;gl_FragColor=vec4(fogIt((c*2.3+.10)*g+.008,P),bA);return;}
  if(k==1.){gl_FragColor=vec4(fogIt(min(al*ro,vec3(26.))*(vM.y>.5?(.25+.75*step(.5,fract(uT*1.4+vM.y))):1.)*mix(1.,uFl,step(1.5,vM.w)),P),bA);return;}
  float gr=smoothstep(.35,.7,G.r*.6+G2.g*.4);float tun=inTun(s),wetT=(1.-tun);
  if(k==3.){float f=q.y*24.;float w=fwidth(f);float am=1.-smoothstep(.25,.7,w);N=normalize(N+vec3(0,cos(f*6.2831)*.55*am,0));al*=.92+.08*sin(f*6.2831)*am;ro=mix(ro,.55,gr*.35);al*=mix(1.,.62,gr*.7);}
  else if(k==4.){float f=fract((q.x+q.y+q.z)*2.6);float w=fwidth((q.x+q.y+q.z)*2.6);al=mix(vC,vec3(.6,.57,.5),smoothstep(.5-w,.5+w,f)*(1.-smoothstep(1.-w,1.,f)));al*=mix(1.,.45,gr);}
  else if(k==11.){float g=.93+.07*sin(q.x*2600.)*sin(q.z*2600.);float z=-q.z;float ch=fract((z+abs(q.x)*.9)*13.);float w=fwidth((z+abs(q.x)*.9)*13.);float cv=smoothstep(.5-w,.5+w,ch)*(1.-smoothstep(1.-w,1.,ch));vec3 art=mix(vec3(.60,.10,.025),vec3(.64,.58,.46),cv);float tl=smoothstep(-.330,-.334,z);al=mix(vec3(.050,.050,.054),art,tl);al=mix(al,vec3(.02,.20,.22),smoothstep(.415,.420,z));al*=g;al*=1.-.35*smoothstep(.4,.7,G2.r)*.6;ro=.62;}
  else if(k==5.){al=vec3(.004);ro=.035;vec3 I=-V;float t=1.1/max(abs(I.z),.15);vec2 h=q.xy+I.xy*t;float pn=smoothstep(.02,.0,abs(h.y+2.42)-.10);float seat=smoothstep(.02,-.02,length((h-vec2(sign(h.x)*.82,-2.30))*vec2(1.,.62))-.24);em=vec3(.050,.058,.060)*smoothstep(-2.9,-1.3,h.y);em=mix(em,vec3(.004),seat);float cl=floor(h.x*64.),rw=floor(h.y*40.);em+=pn*step(.25,fract(h.x*64.))*step(.3,fract(h.y*40.))*(vec3(.02,.22,.16)*step(.72,h12(vec2(cl,rw)))+vec3(.45,.13,.02)*step(.93,h12(vec2(cl,rw+9.))))*.55;}
  else if(k==6.||k==10.){vec2 u=vU;if(k==10.)u.y+=uRow*.125;vec3 t=texture2D(tText,u).rgb;t*=t;al=t*.8;em=t*vM.w;ao=1.;ro=.22;}
  else if(k==7.){vec2 e=abs(fract(q.xz/.6)-.5)*.6;float j=smoothstep(.298,.294,max(e.x,e.y));al=mix(vec3(.08),mix(vec3(.16,.16,.16),vec3(.26,.25,.24),G2.a),j);al*=mix(.75,1.,G.r);if(q.x>1.86&&q.x<2.2){vec2 d=fract(q.xz/.06)-.5;al=vec3(.62,.42,.05)*(.75+.4*smoothstep(.4,.25,length(d)));}ro=mix(.22,.07,smoothstep(.40,.60,G.g));}
  else if(k==2.){float f=.04+.96*pow(1.-max(dot(N,V),0.),5.);vec3 c=cabin(P,-V)*(1.-f)+lit(P,N,V,vec3(0.),.05,0.,1.,.6);gl_FragColor=vec4(fogIt(c,P),bA);return;}
  else{al*=mix(1.,.5,gr*step(k,.5));ro=clamp(ro+.22*(G2.r-.4),.05,1.);vec3 bm=vec3(G2.g-.5,G2.r-.5,G.g-.5);N=normalize(N+bm*.12*ro);}
#ifndef BOARD
  if(k!=2.&&k!=6.&&k!=10.){float up=smoothstep(-.2,.9,N.y);ro=mix(ro,min(ro,.22),wetT*(.35+.5*up));al*=1.-.3*wetT*(1.-me);}
#endif
  vec3 c=lit(P,N,V,al,ro,me,ao,mix(.35,1.,ao))+em;
#ifdef BOARD
  c+=al*vec3(1.,.95,.88)*uFill*(.35+.65*max(dot(N,V),0.));
#endif
  gl_FragColor=vec4(fogIt(c,P),bA);}`;

GL.cityVS=`
attribute vec4 aF;attribute vec3 gi;centroid varying vec3 vP,vN,vG;centroid varying vec2 vU;flat varying vec4 vF;
void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=normal;vU=uv;vF=aF;vG=gi;p.xy+=bend(-p.z);gl_Position=projectionMatrix*viewMatrix*p;}`;
GL.cityFS=`
uniform sampler2D tF0,tF1,tF2,tF3,tFn0,tFn1,tFn2,tFn3,tSign,tScr;centroid varying vec3 vP,vN,vG;centroid varying vec2 vU;flat varying vec4 vF;
vec3 room(vec2 u,vec2 sz,vec3 I,vec3 T,vec3 N,vec3 wcol,vec4 h){ // parallax room behind each lit window
  vec3 d=vec3(dot(I,T),I.y,-dot(I,N));float dep=3.2+2.*h.z;vec3 p=vec3(u*sz,0.);vec3 t3=max((vec3(0.)-p)/(d+1e-5),(vec3(sz,dep)-p)/(d+1e-5));float t=min(t3.x,min(t3.y,t3.z));vec3 q=p+d*t;vec2 e=q.xy/sz;float fall=.45+.55*smoothstep(dep,0.,length(vec2(q.x-sz.x*.5,q.z-dep*.45)));vec3 wl=mix(vec3(.75,.7,.62),h.w<.5?vec3(.5,.62,.6):vec3(.72,.45,.36),step(.55,h.x));vec3 c;
  if(t3.y<=t3.x&&t3.y<=t3.z){c=d.y>0.?vec3(.8)+5.*smoothstep(.35,.25,length(q.xz-vec2(sz.x*.5,dep*.45))):vec3(.28,.2,.14);}
  else if(t3.z<=t3.x){c=wl;float f=fract(e.x*(2.+floor(h.y*3.))+h.x);if(e.y<.42*h.y+.18&&f>.2)c*=.22;c*=.82+.18*smoothstep(.0,.5,e.y);if(h.y>.6&&abs(e.x-.28-h.z*.4)<.10&&e.y<.62)c*=.45;}
  else c=wl*.8;return c*wcol*fall;}
void main(){vec3 P=vP,N=normalize(vN);float kind=floor(vF.x+.5),ty=floor(vF.y+.5),sd=vF.z;vec3 I=normalize(P-uCam),V=-I;float s=uS-P.z,dist=length(P-uCam);vec3 hz,sk;zmix(s,hz,sk);vec3 c=vec3(0.);float bA=blurA(P);
  if(kind==3.||kind==4.){vec4 t=kind==3.?texture2D(tSign,vU):texture2D(tScr,vU);vec3 e=t.rgb*t.rgb;float fl=1.;float h=h11(sd*7.31);if(kind==3.){if(h>.90)fl=.35+.65*step(.3,h11(floor(uT*13.)+sd));e*=vF.w*fl;}
    else{vec2 g=vU*vec2(4.,1.)*vec2(128.,256.);float w=max(fwidth(g.x),fwidth(g.y));float dt=smoothstep(.5,.2,length(fract(g)-.5));e*=mix(1.,dt*1.9,1.-smoothstep(.25,.6,w));e*=vF.w*(.9+.1*sin(vU.y*40.-uT*5.));}
#ifndef LITE
    float F=.04+.5*pow(1.-max(dot(N,V),0.),5.);e+=envL(cubeDir(P,reflect(I,N)),2.)*F;
#endif
    gl_FragColor=vec4(fogIt(e,P),bA);return;}
  if(kind==5.){gl_FragColor=vec4(fogIt(vG*(vF.w>.5?.2+.8*step(.5,fract(uT*.7+sd)):1.),P),bA);return;}
  // light on walls: signs nearby (baked), glow from the streets below and the cloud above
  vec3 amb=vG*1.5+hz*(.40+1.3*smoothstep(10.,-50.,P.y))*(.7-.5*N.y)+sk*.7;
#ifdef LITE
  if(kind==0.){float lp=h12(floor(vU/3.)+sd*17.);c=vec3(.26)*amb+step(.66,lp)*vec3(1.,.72,.42)*.10;}else c=vec3(.2)*amb;gl_FragColor=vec4(fogIt(c,P),1.);return;
#else
  vec3 al=vec3(.2);float ro=.5,ao=1.;vec3 T=normalize(vec3(-N.z,0.,N.x)+vec3(1e-5,0.,0.));
  if(kind==0.){
    vec2 uv=vU/12.;vec4 A,B;vec2 cell;vec4 w;
    if(ty<.5){A=texture2D(tF0,uv);B=texture2D(tFn0,uv);cell=vec2(3.,3.);w=vec4(.16,.30,.74,.80);}
    else if(ty<1.5){A=texture2D(tF1,uv);B=texture2D(tFn1,uv);cell=vec2(1.5,4.);w=vec4(.03,.225,.97,.985);}
    else if(ty<2.5){A=texture2D(tF2,uv);B=texture2D(tFn2,uv);cell=vec2(4.,4.);w=vec4(.14,.32,.86,.76);}
    else{A=texture2D(tF3,uv);B=texture2D(tFn3,uv);cell=vec2(6.,6.);w=vec4(.08,.62,.48,.80);}
    al=A.rgb*A.rgb;ro=A.a;ao=B.b;vec2 n2=(B.rg*2.-1.)*1.3;vec3 Nm=normalize(N*max(sqrt(max(1.-dot(n2,n2),0.)),.2)+T*n2.x+vec3(0,1,0)*n2.y);
    float tint=h11(sd*3.7);al*=mix(vec3(1.),mix(vec3(.95,.72,.56),vec3(.60,.80,.82),step(.5,tint)),.55);float macro=texture2D(tNoise,vU*vec2(.021,.006)+sd).r;al*=.55+.8*macro;
    vec2 g=vU/cell,id=floor(g),f=fract(g);vec2 fw=max(fwidth(g),1e-4);vec2 a=smoothstep(w.xy-fw*.6,w.xy+fw*.6,f)*(1.-smoothstep(w.zw-fw*.6,w.zw+fw*.6,f));float win=a.x*a.y;float lod=smoothstep(.22,.75,max(fw.x,fw.y));win=mix(win,(w.z-w.x)*(w.w-w.y),lod);
    vec2 ro_=ty>.5&&ty<1.5?vec2(floor(id.x/4.),id.y):id;vec4 h=vec4(h22(ro_+sd*13.1),h22(ro_*1.7+sd*5.3+40.));float fz=h11(id.y*1.7+sd*9.);float p=ty<.5?.24:ty<1.5?(fz>.76?.80:.07):ty<2.5?.22:.34;float on=step(1.-p,h.x);
    float tc=h.y;vec3 wc=tc<.46?vec3(1.,.60,.28):tc<.72?vec3(1.,.80,.54):tc<.95?vec3(.74,.90,1.):tc<.98?vec3(1.,.26,.40):vec3(.25,1.,.72);if(ty>.5&&ty<1.5)wc=mix(vec3(.75,.90,1.),vec3(1.,.82,.58),step(.6,h.w));float br=.10+1.35*pow(h11(h.z*91.7+h.x*13.),2.6);
    vec3 em=vec3(0.);float near_=1.-smoothstep(.030,.085,max(fw.x,fw.y));
    if(near_>0.&&on>.5&&win>.01){vec2 rsz=ty>.5&&ty<1.5?vec2(6.,3.6):cell;vec2 ru=ty>.5&&ty<1.5?vec2(fract(g.x/4.),f.y):f;vec3 r=room(ru,rsz,I,T,N,wc,h);float cu=step(.45,h.w);float ck=max(step(ru.x,w.x+.16+.22*h.z),step(w.z-.14-.18*h.x,ru.x))*cu;float fold=.7+.3*sin(f.x*90.+sin(f.y*3.)*2.);r=mix(r,wc*mix(vec3(.55,.44,.33),vec3(.34,.30,.26),step(.8,h.w))*fold*(.45+.4*f.y),ck);if(h.w<.22&&ty<.5)r=wc*(.30+.25*step(.35,fract(f.y*22.)));em=r;}
    vec3 av=wc*mix(.40,.62,smoothstep(w.y,w.w,f.y))*(h.w<.45?.75:1.);em=mix(av,em,near_)*mix(on*br,mix(on,p,lod)*mix(br,.7,lod),lod);
    float F=.05+.95*pow(1.-max(dot(N,V),0.),5.);vec3 R=reflect(I,normalize(mix(N,Nm,.12)+T*(h.z-.5)*.03));vec3 rf=envL(cubeDir(P,R),.6+1.5*h.w)*(ty>.5&&ty<1.5?F*1.6+.05:F*.9);rf+=hazeCol(R.y,hz,sk)*F*.8;
    vec3 wall=al*amb*ao*(.6+.4*dot(Nm,normalize(vec3(-sign(P.x)*.6,.25,.7))))*2.2;
    float wf=pow(1.-max(dot(Nm,V),0.),4.);wall+=(envL(reflect(I,Nm),3.4)*.5+vG*.4)*(.03+.5*wf)*(1.-ro*.6)*ao;
    vec2 rc=(f-w.xy)/(w.zw-w.xy);float rec=mix(smoothstep(.0,.16,1.-rc.y)*smoothstep(0.,.07,rc.x)*smoothstep(0.,.05,1.-rc.x),1.,max(lod,ty>.5&&ty<1.5?.7:0.));c=mix(wall,(em*2.3*(.35+.65*rec)+rf*rec+vec3(.0015))*mix(1.,.80,lod),win);
  }else{vec2 q=abs(N.x)>.5?P.zy:abs(N.y)>.5?P.xz:P.xy;q.x+=abs(N.x)>.5?-uS:0.;vec4 G=texture2D(tNoise,q*.13);al=kind==2.?vec3(.09,.092,.095):kind==6.?vec3(.34,.34,.32):vec3(.17,.165,.16);al*=.55+.8*G.r;if(kind==6.){float g2=step(.5,fract(vU.y*14.));if(abs(N.x)>.5||abs(N.z)>.5)al*=.45+.55*g2;}ro=.4;float up=max(N.y,0.);c=al*amb*2.2;c+=envL(reflect(I,N),2.6)*(.04+.5*pow(1.-max(dot(N,V),0.),4.))*(.5+.9*up);}
  gl_FragColor=vec4(fogIt(c,P),bA);
#endif
}`;

GL.skyVS=`varying vec3 vD;void main(){vD=position;vec4 p=viewMatrix*vec4(position*200.,0.);gl_Position=projectionMatrix*vec4(p.xyz,1.);gl_Position.z=gl_Position.w*.99999;}`;
GL.skyFS=`
varying vec3 vD;uniform float uYaw;
vec4 tower(float az,float el,float n,float hmin,float hmax,float seed,float lit,vec3 fc,float fog){ // one layer of far skyline: x windows glow, a is coverage
  float x=az*n/(2.*PI),i=floor(x),f=fract(x);vec2 h=h22(vec2(i,seed));float wd=.55+.4*h.y;float ht=mix(hmin,hmax,h.x*h.x*(.4+.6*h11(floor(i/5.)+seed)));float c=step(abs(f-.5),wd*.5);float st=step(ht*.72,el)*step(wd*.28,abs(f-.5));float cov=c*step(el,ht)*(1.-st*step(.4,h.y));
  float ang=2.*PI/n;vec2 g=vec2(f*floor(8.+h.x*10.),el/(ang/9.));vec2 id=floor(g),q=fract(g);vec2 fw=fwidth(g)+1e-4;float w=smoothstep(.15,.15+fw.x,q.x)*smoothstep(.85+fw.x,.85,q.x)*smoothstep(.25,.25+fw.y,q.y)*smoothstep(.80+fw.y,.80,q.y);float a=step(1.-lit,h12(id+i*7.+seed));float lod=smoothstep(.4,1.2,max(fw.x,fw.y));float g2=mix(w*a,lit*.32,lod);
  vec3 wc=mix(vec3(1.,.66,.36),vec3(.55,.82,1.),step(.68,h12(vec2(i,seed+3.))));vec3 col=mix(vec3(.006,.007,.010)+wc*g2*.85,fc,fog);
  float bk=smoothstep(.0035,.0,length(vec2((f-.5)*ang,el-ht-.002)));col+=vec3(1.,.05,.02)*bk*3.*(.4+.6*step(.5,fract(uT*.6+h.y)))*(1.-fog*.6)*step(.55,h.x);cov=max(cov,bk);return vec4(col,cov);}
void main(){vec3 d=normalize(vD);float el=d.y,az=atan(d.x,-d.z)+uYaw;vec3 hz,sk;zmix(uS+150.,hz,sk);float z=mod(uS+150.,1920.)/480.;vec3 c=hazeCol(el,hz,sk);
  // cloud deck, lit from below
  if(el>.01){vec2 p=d.xz/(el+.12);p=mat2(cos(uYaw),sin(uYaw),-sin(uYaw),cos(uYaw))*p;float n=texture2D(tNoise,p*.055+vec2(uT*.0012,0.)).r*.65+texture2D(tNoise,p*.15-vec2(uT*.002,0.)).g*.35;float cl=smoothstep(.36,.72,n);c+=mix(hz*.35,hz*1.7,smoothstep(.45,.85,n))*cl*exp(-el*1.1)*smoothstep(.01,.2,el);c*=mix(.72,1.12,cl);
    for(int k=0;k<2;k++){float a=sin(uT*(.10+.04*float(k))+float(k)*2.4)*.8+(float(k)*2.6-1.2);vec2 b=vec2(sin(a-uYaw*0.),1.);float x=(az-uYaw*0.-(.6+float(k)*2.1)-sin(uT*.13+float(k))*el*.7)*cos(el);c+=vec3(.55,.75,1.)*.05*exp(-x*x*900./(1.+el*30.))*smoothstep(.02,.1,el)*exp(-el*2.);}}
  float open=1.-smoothstep(.0,.35,abs(z-2.5)-.5);vec4 t=tower(az,el,150.,.05,.20+.12*open,3.,.22,c,.86);c=mix(c,t.rgb,t.a);t=tower(az+.3,el,96.,.05,.30,9.,.24,c,.72);c=mix(c,t.rgb,t.a);t=tower(az+1.1,el,58.,.02,.34*(1.-.35*open),17.,.26,c,.56);c=mix(c,t.rgb,t.a*step(.35,h11(floor((az+1.1)*58./(2.*PI))+5.)));
#ifndef LITE
  c+=textureLod(tEnv,d,5.).rgb*.12*uEnvOn;
#endif
  gl_FragColor=vec4(c,.05);}`;

GL.riderVS=`
uniform mat4 uBn[19];uniform float uWind;attribute vec4 bi,bw,aX;attribute vec3 rest;centroid varying vec3 vP,vN,vR,vX;centroid varying float vLn;flat varying float vMt;
void main(){vec3 q=position;float fl=aX.z;float t=uT*13.;q+=normal*fl*uWind*(sin(t+rest.y*26.+rest.x*13.)*.010+sin(t*1.9+rest.x*31.-rest.y*17.)*.006)+vec3(0.,0.,1.)*fl*uWind*.012;
  mat4 m=uBn[int(bi.x)]*bw.x+uBn[int(bi.y)]*bw.y+uBn[int(bi.z)]*bw.z+uBn[int(bi.w)]*bw.w;m=modelMatrix*m;vec4 p=m*vec4(q,1.);vP=p.xyz;vN=mat3(m)*normal;vR=rest;vX=vec3(aX.x,aX.y,aX.z);vMt=aX.y>12.5&&aX.y<13.5?aX.w:aX.y;vLn=aX.y>12.5&&aX.y<13.5?1.:0.;p.xy+=bend(-p.z);gl_Position=projectionMatrix*viewMatrix*p;}`;
GL.riderFS=`
uniform vec3 uPal[16];uniform vec3 uEye;uniform vec3 uTrim;centroid varying vec3 vP,vN,vR,vX;centroid varying float vLn;flat varying float vMt;
float ln(float d,float w){float f=fwidth(d)+1e-5;return 1.-smoothstep(w-f,w+f,abs(d));}
void main(){vec3 P=vP,N=normalize(vN),V=normalize(uCam-P);if(!gl_FrontFacing&&dot(N,V)<0.)N=-N;float m=vMt,ao=clamp(vX.x,0.,1.);vec3 q=vR;float li=smoothstep(.5-fwidth(vLn)*.7,.5+fwidth(vLn)*.7,vLn);vec3 al=mix(uPal[int(m)],uPal[13],li);float ro=.7,me=0.,rf=0.;vec3 em=vec3(0.);vec3 an=abs(N);
  vec2 tu=an.x>an.y&&an.x>an.z?q.zy:an.y>an.z?q.xz:q.xy;float weave=0.;vec3 bump=vec3(0.);float D=-P.z;
  if(m==0.||m==13.){ // coated shell: seams, taped shoulders, rain beads
    ro=.40;float hood=step(.50,q.y);float seam=ln(q.x,.0010)*step(.5,q.y);al*=1.-.30*min(seam,1.);float wet=smoothstep(.2,.9,vN.y+.4*texture2D(tNoise,tu*2.).r);al*=1.-.30*wet;ro=mix(ro,.24,wet);
    float band=ln(q.y-.300,.0095)*step(abs(q.x),.175);float sl=abs(q.x)>.17?ln(dot(vec2(abs(q.x),-q.y),vec2(.66,-.0))-.66*.262,.0):0.;rf=band*step(m,.5)*(1.-li);al=mix(al,uTrim,step(m,.5)*step(abs(q.x),.19)*step(.305,q.y)*step(q.y,.372)*.0);
    vec2 g=tu*210.;vec2 i=floor(g),f=fract(g)-.5;vec2 h=h22(i);float r=.10+.26*h.x*h.y;vec2 e=f-(h-.5)*.5;float bd=smoothstep(r,r*.5,length(e))*step(.62,h11(h.y*77.))*smoothstep(.0014,.0005,fwidth(tu.x));bd*=1.-li;bump+=vec3(e.x,e.y,e.x)*bd*1.8;ro=mix(ro,.08,bd);ro=mix(ro,.85,li);}
  else if(m==1.){ro=.78;float tw=sin((tu.x+tu.y)*2200.);al*=.93+.07*tw*smoothstep(.002,.0004,fwidth(tu.x));float side=ln(abs(q.x)-(.150+(-.0-q.y)*.11),.0011)*step(q.y,-.05);al*=1.-.4*side;float pk=step(abs(q.y+.27),.075)*step(.135,abs(q.x));al*=1.+.10*pk;al*=1.-.5*(ln(abs(q.y+.27)-.075,.0012)*step(.135,abs(q.x)));al*=mix(1.,.62,smoothstep(-.50,-.72,q.y));ro=mix(ro,.45,smoothstep(-.45,-.72,q.y));}
  else if(m==2.){ro=.62;}
  else if(m==3.){ro=.46;vec3 e=vec3(abs(q.x)-uEye.x,q.y-uEye.y,0.);float br=smoothstep(.0065,.0025,abs(e.y-.0205+e.x*e.x*7.-e.x*.10))*smoothstep(.024,.018,abs(e.x+.001));al=mix(al,vec3(.035,.02,.014),br*.85);al*=mix(vec3(1.),vec3(.80,.55,.50),smoothstep(.022,.010,length(e.xy*vec2(.8,1.5)))*.5);}
  else if(m==4.){ro=.92;float a=atan(q.x,q.z-.03);float rib=sin(a*92.);float kn=sin(q.y*620.+sin(a*92.)*.6);al*=.72+.28*rib;al*=.92+.08*kn;bump+=vec3(cos(a),0.,-sin(a))*cos(a*92.)*.35;float cf=ln(q.y-uEye.y-.036-.030,.0014);al*=1.-.4*cf;}
  else if(m==5.){ro=.55;float z=q.z,y=q.y,x=abs(q.x);float toe=smoothstep(.110,.112,z+.10*max(y+.04,0.));float tong=step(x,.021)*step(-.004,z)*step(-.012,y);float eye_=smoothstep(.0035,.0025,abs(abs(x-.027)))*0.;float sw=ln(y+.034-.42*max(z-.0,0.)*step(0.,z),.0055)*step(.028,x)*step(-.055,z)*step(z,.085);float heel=step(z,-.052)*step(y,.022);al=mix(al,uPal[7],max(toe,heel));al=mix(al,uPal[9]*2.,tong*(1.-toe));rf=max(rf,sw*(1.-toe));float st=ln(z+.10*max(y+.04,0.)-.108,.0009)+ln(y+.034-.42*max(z,0.)*step(0.,z)-.008,.0007)*step(.028,x);al*=1.-.4*min(st,1.);if(y>.045&&z<.02){al=uPal[9]*1.5;}}
  else if(m==6.){ro=.5;al*=mix(1.,.10,smoothstep(-.0555,-.0565,q.y));al=mix(al,uTrim,ln(q.y+.0435,.0018));al*=1.-.35*smoothstep(-.045,-.056,q.y)*texture2D(tNoise,q.xz*9.).r;}
  else if(m==7.){ro=.8;}
  else if(m==8.){ro=.50;float back=step(q.z,-.235);float st=max(step(abs(abs(q.x)-.056),.0125)*step(.262,q.y)*step(q.z,-.17),0.);al=mix(al,uPal[9],st);rf=max(ln(q.y-.206,.0065)*step(q.z,-.286),ln(abs(q.x)-.056,.0032)*step(.275,q.y)*step(q.y,.41)*step(q.z,-.2));float bk=step(abs(abs(q.x)-.056),.017)*step(abs(q.y-.318),.013)*step(q.z,-.24);al=mix(al,vec3(.02),bk);rf*=1.-bk;float sm=ln(q.y-.247,.0011)*back+ln(abs(q.x)-.098,.0011)*step(q.y,.247)*back;al*=1.-.5*min(sm,1.);if(q.z>-.142)al=uPal[9];float rs=sin(tu.x*1300.)*sin(tu.y*1300.);al*=.96+.04*rs*smoothstep(.002,.0005,fwidth(tu.x));em+=vec3(1.,.09,.03)*4.*smoothstep(.0125,.0095,length(vec2(q.x,q.y-.352)))*step(q.z,-.26)*(.35+.65*step(.45,fract(uT*1.3)));}
  else if(m==9.){ro=.72;float a=abs(q.x);rf=step(a,.10)*step(q.y,-.70+.81*0.+.0)*0.;al*=.9+.1*sin(q.x*30.);al*=1.-.45*ln(a-.80,.05);}
  else if(m==11.){ro=.42;float a=abs(q.x);vec2 f=vec2(q.y-(uEye.y-.080),q.z-(.0));float d=length(vec2(q.y-uEye.y+.080,0.));al*=1.-.4*ln(q.x,.0010);float fd=step(.060,a);if(fd>.5){al=vec3(.16);float gr=sin(q.y*1500.);al*=.7+.3*gr;}}
  else if(m==12.){vec2 e=vec2(abs(q.x)-uEye.x,q.y-uEye.y);float r=length(e);al=mix(vec3(.50,.47,.44),vec3(.075,.035,.016),smoothstep(.0064,.0056,r));al=mix(al,vec3(.003),smoothstep(.0029,.0023,r));al*=smoothstep(.0075,.0,e.y);ro=.05;ao=max(ao,.45);}
  if(m==0.||m==1.||m==8.){vec3 f=texture2D(tNoise,tu*3.1).rgb-.5;bump+=vec3(f.x,f.y,f.z)*(m==8.?.22:.16);}
  ao=mix(.30,1.,pow(ao,m<2.?1.35:1.1));N=normalize(N+bump);al*=mix(.55,1.12,smoothstep(.15,.85,vX.x));vec3 c=lit(P,N,V,al,ro,me,ao,mix(.30,1.,ao));
  // reflective tape throws the drone's lamp straight back
  float nv=max(dot(N,V),0.);if(rf>0.)c=mix(c,vec3(.55,.58,.58)*(envDiff(P,N)*1.2)+vec3(.80,.86,.88)*(.10+.55*nv),clamp(rf,0.,1.));
  // cloth fuzz and the drone's soft fill
  float rim=pow(1.-nv,2.5);vec3 sL=envL(vec3(-.92,.20,-.34),3.6),sR=envL(vec3(.92,.20,-.34),3.6),sF=envL(vec3(0.,.16,-1.),3.6);float tn=1.-inTun(uS-P.z);sL/=1.+1.6*max(sL.r,max(sL.g,sL.b));sR/=1.+1.6*max(sR.r,max(sR.g,sR.b));sF/=1.+1.6*max(sF.r,max(sF.g,sF.b));
  c+=(al*.85+.035)*tn*ao*(sL*pow(max(-N.x*.92-N.z*.25+N.y*.15,0.),1.6)+sR*pow(max(N.x*.92-N.z*.25+N.y*.15,0.),1.6))*7.5;c+=(al*.6+.06)*tn*sF*rim*mix(ao,1.,.4)*3.2;c+=em;
  gl_FragColor=vec4(min(max(fogIt(c,P),0.),vec3(12.)),0.);}`;

GL.post=`
varying vec2 vUv;uniform sampler2D tA,tB;uniform vec2 uPx;uniform float uBl,uTm,uEx,uSt,uAsp,uCa,uWet;uniform vec2 uVp;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec3 aces(vec3 x){x*=.62;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
#if STEP==0
  vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);vec3 s=min(texture2D(tA,vUv+o*uPx).rgb,vec3(24.));c+=s/(1.+max(s.r,max(s.g,s.b))*uCa);}
  c*=.25;c/=max(1.-max(c.r,max(c.g,c.b))*uCa,.05);gl_FragColor=vec4(c,1.);
#elif STEP==1
  vec3 c=texture2D(tA,vUv).rgb*4.;c+=(texture2D(tA,vUv+vec2(uPx.x,0)).rgb+texture2D(tA,vUv-vec2(uPx.x,0)).rgb+texture2D(tA,vUv+vec2(0,uPx.y)).rgb+texture2D(tA,vUv-vec2(0,uPx.y)).rgb)*2.;
  c+=texture2D(tA,vUv+uPx).rgb+texture2D(tA,vUv-uPx).rgb+texture2D(tA,vUv+vec2(uPx.x,-uPx.y)).rgb+texture2D(tA,vUv+vec2(-uPx.x,uPx.y)).rgb;gl_FragColor=vec4(texture2D(tB,vUv).rgb+c/16.*uBl,1.);
#else
  vec2 u=vUv;if(uSt>0.){float b=floor(u.y*38.);float j=step(1.-uSt*.7,h(vec2(b,floor(uTm*24.))));u.x+=j*(h(vec2(b,uTm))-.5)*.35*uSt;}
  vec2 c=u-.5;c.x*=uAsp;float r2=dot(c,c)/(uAsp*uAsp+1.)*4.;u=.5+(u-.5)*(.955+.045*r2);
  // a few drops clinging to the lens, each one a tiny upside-down view
  float dm=0.;vec2 off=vec2(0.);if(uWet>0.){for(int k=0;k<2;k++){float sc=k==0?4.:7.;vec2 g=vec2(vUv.x*uAsp,vUv.y+uTm*.004*float(k))*sc+float(k)*3.7,i=floor(g),f=fract(g)-.5;vec2 r=h2(i+float(k)*17.);float ph=uTm*.05+r.x*7.,life=fract(ph);vec2 e=f-(r-.5)*.5;e.y*=.88;float R=(.10+.20*r.y*r.y)*smoothstep(0.,.04,life)*smoothstep(1.,.7,life);float l=length(e);float m=smoothstep(R,R*.25,l)*step(.86-.05*float(k),h(i+3.+floor(ph)));off-=e/sc*m*2.2;dm=max(dm,m);}}
  vec2 dv=(u-uVp);float ln=length(dv*vec2(uAsp,1.));float me=texture2D(tA,u).a;float amt=uBl*smoothstep(.05,.75,ln)*me;float jit=h(gl_FragCoord.xy+fract(uTm)*61.);vec3 col=vec3(0.);float wt=0.;vec2 ca=(u-.5)*r2*.0030;
  for(int i=0;i<7;i++){float f=(float(i)+jit)/7.-.5;vec2 q=u-dv*f*amt;vec4 s=texture2D(tA,q);vec3 v=vec3(texture2D(tA,q+ca).r,s.g,texture2D(tA,q-ca).b);float w=mix(1.,step(.01,s.a),step(.01,me))+.001;col+=min(v,vec3(40.))*w;wt+=w;}
  col/=wt;if(dm>0.)col=mix(col,texture2D(tB,u+off).rgb*.40,dm*.62*uWet);vec3 bl=texture2D(tB,u).rgb;col+=bl*.070;col=max(col-vec3(.0065),0.);col*=uEx;col*=1.-.38*smoothstep(.35,1.5,r2);
  col=aces(col);col=pow(col,vec3(1./2.2));float l=dot(col,vec3(.3,.59,.11));col=mix(vec3(l),col,1.04);col=mix(col,col*col*(3.-2.*col),.46);col=max(col-.012,0.)*1.012;col=mix(col,col*vec3(.93,.99,1.05),smoothstep(.35,.0,l)*.6);
  float g=h(gl_FragCoord.xy+fract(uTm*7.)*173.)-.5;col+=g*.026*(.35+.65*smoothstep(.0,.25,l))*(1.-l*.6);
  if(uSt>0.){float n=h(floor(gl_FragCoord.xy/2.)+fract(uTm*13.)*97.);col=mix(col,vec3(n*.5),smoothstep(.25,1.,uSt)*.92);}
  gl_FragColor=vec4(col,1.);
#endif
}`;
window.GL=GL;
