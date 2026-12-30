// All GLSL. World is centred on the player: +x right, -z ahead. uS = distance driven.
// "s" of any point = uS - z. Curves are a visual bend applied in the vertex stage.
const LAP=1575, TUN_A=150, TUN_B=30, LAMP=45;
const COMMON=`
precision highp float;
uniform float uS,uBend,uTime,uFogD,uLamp,uHL,uPX,uFlash,uDay,uTunL,uFlip,uWet,uLeft,uV,uRain,uBrZ;
uniform sampler2D tN;
uniform vec3 uAmb,uFog;
float h1(float n){return fract(sin(n*12.9898)*43758.547);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float tunnel(float s){float m=mod(s+${TUN_A}.,${LAP}.);return step(m,${TUN_A+TUN_B}.);}
float lampOn(float n){float f=h1(n);return uLamp*(f>.93?step(.35,fract(sin(uTime*23.+n)*3.1)):1.)*step(uLeft,f);}
`;
const LIGHT=`
const vec3 SOD=vec3(1.,.50,.155);
vec3 shade(vec3 P,vec3 N,vec3 V,vec3 alb,float gloss,float spec){
  float s=uS-P.z,tn=tunnel(s);
  vec3 c=alb*(uAmb*(.65+.35*N.y)+uFlash*vec3(.55,.65,.9)*(.5+.5*N.y))*(1.-tn*.93);
  float k=floor(s/${LAMP}.+.5),nrm=(gloss+8.)*.04;
  for(int i=-1;i<2;i++){
    float n=k+float(i),ls=n*${LAMP}.;
    vec3 d=vec3(4.7,8.7,uS-ls)-P;float r2=dot(d,d);vec3 L=d/sqrt(r2);
    float I=lampOn(n)*(1.-tunnel(ls))*pow(max(L.y,0.),1.6)*165./(r2+10.);
    c+=SOD*I*(alb*max(dot(N,L),0.)+spec*nrm*pow(max(dot(N,normalize(L+V)),0.),gloss));
  }
  vec3 q=P-vec3(uPX,.68,-1.6);float dz=-q.z;
  if(dz>.0&&uHL>0.){
    float ax=q.x/(dz+.6),ay=q.y/(dz+.6);
    float b=exp(-ax*ax*5.)*smoothstep(.032+max(ax,0.)*.10,-.024,ay)*(.30+1.3*exp(-abs(ay+.03)*16.))+.016*exp(-ax*ax*2.)*smoothstep(.9,.0,ay);
    vec3 L=normalize(-q);float I=uHL*b*1000./(dz*dz+330.);
    c+=vec3(.93,.97,1.)*I*(alb*(.30+.70*max(dot(N,L),0.))+spec*.35*pow(max(dot(N,normalize(L+V)),0.),gloss));
  }
  if(tn>.5){float w=.42+.16*cos(s*.5236);vec3 L=normalize(vec3(-P.x*.35,6.-P.y,.6));
    c+=uTunL*vec3(1.,.86,.62)*w*(alb*(.35+.65*max(dot(N,L),0.))*.95+spec*.25*nrm*pow(max(dot(N,normalize(L+V)),0.),gloss));}
  return c;
}
vec3 fogged(vec3 c,vec3 P,vec3 cam){
  float d=length(P-cam),f=1.-exp(-pow(d*uFogD,1.35));
  float s=uS-P.z,tn=tunnel(s);
  vec3 fc=uFog*(1.+uFlash*2.)+SOD*uLamp*.018;
  f*=1.-tn*.75;return mix(c,fc,f);
}`;
const UV=`${COMMON}
varying vec3 vP,vN,vC,vO,vM;varying vec2 vU;varying float vY,vH;
attribute vec3 col,mat;
#ifdef INST
attribute vec4 iP;uniform float uP;
#endif
void main(){
  vU=uv;vC=col;vM=mat;vO=position;vH=.5;
#ifdef INST
  float c=cos(iP.w),s=sin(iP.w);vec3 p=position*iP.z;p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);
  vN=vec3(c*normal.x+s*normal.z,normal.y,-s*normal.x+c*normal.z);
  vH=fract(iP.y*7.31+iP.x*3.17);float z=-(mod(iP.y-uS+90.,uP)-90.);vP=p+vec3(iP.x,0.,z);
  if(tunnel(uS-z)>.5)vP.y=-60.;
#else
  vP=(modelMatrix*vec4(position,1.)).xyz;vN=mat3(modelMatrix)*normal;
#endif
  vec3 w=vP;w.x+=uBend*w.z*w.z;vY=w.y;w.y*=uFlip;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;
const UF=`${COMMON}${LIGHT}
varying vec3 vP,vN,vC,vO,vM;varying vec2 vU;varying float vY,vH;
#ifdef MAP
uniform sampler2D map;uniform float uEm;
#endif
#ifdef CAR
uniform vec3 uPaint;uniform float uTail,uHead,uBlink,uBrk;
float box(vec2 p,vec2 c,vec2 h,float e){vec2 d=abs(p-c)-h;return smoothstep(e,-e,max(d.x,d.y));}
#endif
void main(){
  if(vY<0.)discard;
#ifdef NOTUN
  if(tunnel(uS-vP.z)>.5)discard;
#endif
  vec3 N=normalize(vN),V=normalize(cameraPosition-vP);if(dot(N,V)<0.)N=-N;
  vec3 a=vC,e=vec3(0);float g=mix(8.,160.,vM.x),sp=vM.y,cl=vM.x*.35,al=1.;
#ifdef MAP
  vec4 t=texture2D(map,vU);
#ifdef TREE
  float lod=max(0.,log2(length(fwidth(vU))*1024.));t.a*=1.+lod*.16;if(t.a<.33)discard;al=clamp((t.a-.5)/max(fwidth(t.a),.0001)+.5,0.,1.);if(al<.02)discard;
  #ifndef SOLID
  vec2 k=vec2(fract(vU.x*float(TREE))-.5,vU.y);N=normalize(vec3(k.x*1.9,.35+.5*k.y,.62));
#endif
  a*=pow(t.rgb,vec3(2.2))*(.70+.6*vH)*mix(vec3(1.12,1.,.82),vec3(.88,1.,1.02),fract(vH*7.));a=vec3(dot(a,vec3(.3,.6,.1)))*.35+a*.65;sp=0.;cl=0.;
#else
  if(t.a<.45)discard;a*=pow(t.rgb,vec3(2.2));e=a*uEm;
#endif
#else
  e=vC*vM.z;
#ifndef CAR
  { // weathering: soot, streaks, water marks
    float s=uS-vP.z;vec2 q=abs(N.y)>.7?vec2(vP.x,s):vec2(s+vP.x,vP.y);
    float n=texture2D(tN,q*vec2(.13,.5)).r,m=texture2D(tN,q*vec2(.9,.05)).r,f=texture2D(tN,q*1.7).r;
    float w=clamp(1.2-vM.z,0.,1.);a*=mix(1.,(.45+.8*n)*(.60+.7*m)*(.8+.4*f),w);sp*=mix(1.,.5+m,w);
    N=normalize(N+(texture2D(tN,q*2.3).gbg-.5)*vec3(.22,.12,.22)*w);
  }
#endif
#endif
#ifdef CAR
  e=vec3(0);vec3 o=vO;float ax=abs(o.x);vec2 q=vec2(ax,o.y);
  // rain beading on the paint
  {vec2 r=abs(N.y)>.6?o.xz:vec2(o.z+o.x,o.y);vec4 b=texture2D(tN,r*3.1),b2=texture2D(tN,r*vec2(9.,5.));N=normalize(N+((b.gbg-.5)*.10+(b2.gbg-.5)*.16)*uWet);}
  if(vM.z<.5){ // body
    a=uPaint;g=260.;sp=.42;cl=1.;
    float low=smoothstep(.36,.33,o.y);
    float line=0.;
    if(o.z<1.95&&o.z>-2.)line=smoothstep(.008,.002,abs(o.z-.62-.03*o.y))*step(.3,o.y)+smoothstep(.008,.002,abs(o.z+.50+.05*o.y))*step(.3,o.y)+smoothstep(.007,.002,abs(o.z-1.02+(o.y-.6)*.12))*step(.62,o.y);
    // door handles
    float hd=box(vec2(o.z,o.y),vec2(.44,.80),vec2(.075,.012),.004)+box(vec2(o.z,o.y),vec2(-.62+.05,.785),vec2(.075,.012),.004);if(ax>.8)a*=1.-.5*hd;
    vec2 wh=vec2(abs(o.z+.02)-1.42,o.y-.33);if(ax>.7&&length(wh)<.375){a=vec3(.003);sp=0.;cl=0.;line=0.;}
    if(o.z>2.0){
      // boot shut-line and bumper seam
      line=max(line,smoothstep(.007,.002,abs(ax-.665+(o.y-.7)*.10))*step(.565,o.y)*(1.-box(q,vec2(.62,.80),vec2(.26,.075),.004)));
      line=max(line,smoothstep(.007,.002,abs(o.y-.565)));
      // plate recess
      float rc=box(q,vec2(0.,.655),vec2(.31,.082),.012);a*=1.-.72*rc;cl*=1.-.6*rc;
      // gloss black band that carries the light bar
      float band=box(q,vec2(0.,.806),vec2(.90,.047+.016*smoothstep(.3,.75,ax)),.004);a=mix(a,vec3(.006),band);
      // lamp units
      float in1=box(q,vec2(.66,.806),vec2(.25,.060),.003)*step(.41+(.866-o.y)*.45,ax);
      a=mix(a,vec3(.055,.002,.002),in1);
      float rib=.5+.5*sin(ax*260.),rib2=.5+.5*sin(o.y*420.);
      // C-shaped light guide
      float c1=box(q,vec2(.66,.850),vec2(.235,.0075),.003)*step(.44,ax),c2=box(q,vec2(.70,.764),vec2(.19,.0075),.003),c3=box(q,vec2(.885,.807),vec2(.0085,.046),.003);
      float led=max(c1,max(c2,c3));
      float bar=box(q,vec2(0.,.850),vec2(.45,.0055),.0025);
      e+=vec3(1.,.022,.012)*uTail*(led*11.+bar*8.+in1*(.16+.10*rib*rib2));
      e+=vec3(1.,.10,.05)*uTail*led*2.2;
      // brake: whole inner block lights
      float bk=box(q,vec2(.60,.807),vec2(.115,.026),.004);a=mix(a,vec3(.12,.01,.01),bk*.6);e+=vec3(1.,.035,.02)*uBrk*bk*(14.+5.*rib);
      float tn=box(q,vec2(.79,.807),vec2(.06,.024),.004);a=mix(a,vec3(.16,.07,.01),tn*.7);e+=vec3(1.,.30,.015)*uBlink*tn*(16.+6.*rib);
      // bumper reflectors, diffuser
      float rf=box(q,vec2(.66,.445),vec2(.11,.013),.003);a=mix(a,vec3(.22,.008,.006),rf);
      low=max(low,box(q,vec2(0.,.345),vec2(.60,.055),.01));
      // number-plate lamps
      e+=vec3(1.,.93,.78)*uTail*box(q,vec2(.10,.739),vec2(.022,.004),.002)*3.;
      a+=vec3(.9)*box(q,vec2(0.,.922),vec2(.055,.012),.003)*.35; // badge
    }
    if(o.z<-1.80){
      float hl=box(q,vec2(.65,.635),vec2(.225,.052),.004)*step(.46-(.69-o.y)*.5,ax);
      a=mix(a,vec3(.05),hl);sp=mix(sp,.9,hl);
      float pr=smoothstep(.040,.030,length((q-vec2(.68,.632))*vec2(.8,1.)))+smoothstep(.036,.027,length((q-vec2(.80,.635))*vec2(.8,1.)));
      float dr=box(q,vec2(.66,.594),vec2(.20,.006),.003);
      e+=vec3(.93,.97,1.)*uHead*(pr*26.+dr*7.+hl*.5);
      float gr=box(q,vec2(0.,.50),vec2(.40,.115),.01);a=mix(a,vec3(.008)*(1.+4.*step(.7,fract(o.y*28.))),gr);cl*=1.-gr*.7;
      low=max(low,box(q,vec2(0.,.33),vec2(.72,.05),.01));
    }
    a*=1.-.9*clamp(line,0.,1.);a=mix(a,vec3(.010),low);cl*=1.-low*.85;sp*=1.-low*.6;
  }else if(vM.z<1.5){ // cabin
    float roof=smoothstep(1.385,1.40,o.y);
    float pil=step(.46,ax)*(smoothstep(.030,.026,abs(o.z-.12))+smoothstep(.060,.052,abs(o.z-1.10+(1.2-o.y)*1.1))+smoothstep(.040,.034,abs(o.z+.98-(o.y-1.15)*1.7)));
    float edge=smoothstep(.95,.93,o.y);float sur=max(smoothstep(1.350,1.358,o.y)*step(abs(o.z-.2),1.5)*0.,0.);if(o.z>.75){float gx=.60-(o.y-.95)*.28;sur=smoothstep(gx-.045,gx-.038,ax)+smoothstep(1.365,1.372,o.y)+smoothstep(.985,.978,o.y);}
    float gl=(1.-roof)*(1.-clamp(pil,0.,1.))*(1.-edge);
    a=mix(mix(uPaint,vec3(.008),clamp(pil,0.,1.)*step(-.3,o.z)*step(o.z,.4)),vec3(.0035,.0042,.005),gl);g=420.;sp=.55;cl=1.;if(o.z>.75){float s1=clamp(sur,0.,1.)*(1.-roof)*step(ax,.70-(o.y-.95)*.28);a=mix(a,vec3(.0018),s1);cl*=1.-.8*s1;}
    if(gl>.5&&o.z>.95){ // rear screen: heater lines, head restraints
      a+=vec3(.010,.006,.003)*smoothstep(.003,.001,abs(fract(o.y*26.)-.5)/26.)*step(ax,.55);
      float hr=box(vec2(abs(ax-.34),o.y),vec2(0.,1.13),vec2(.12,.09),.03);a*=1.-.8*hr;
      if(abs(o.y-1.345)<.010&&ax<.13)e+=vec3(1.,.03,.015)*(uBrk*13.+.02);
    }
  }else{ // wheel
    vec2 w=vec2(o.y-.33,o.z-(o.z>0.?1.40:-1.44));float r=length(w),an=atan(w.x,w.y);
    float sp5=mix(smoothstep(.32,.40,abs(fract(an*.7958+uS*.4)-.5)*2.),.45,smoothstep(3.,11.,uV));
    a=r<.24?mix(vec3(.02),vec3(.12,.123,.13),max(max(sp5,step(.218,r)),step(r,.05))):vec3(.010)*(1.+.8*step(.5,fract(an*14.)));g=r<.24?70.:14.;sp=r<.24?.12:.04;cl=r<.24?.12:.02;}
#endif
  vec3 c=shade(vP,N,V,a,g,sp)+e;
  if(cl>.03){ // clear coat: sky + the actual row of street lamps
    vec3 R=reflect(-V,N);float F=.04+.96*pow(1.-max(dot(N,V),0.),5.);F=min(F,.6)*cl;
    float s=uS-vP.z,tn=tunnel(s);vec3 env=mix(uFog*1.1+SOD*uLamp*.012,uAmb*1.5,clamp(R.y*2.,0.,1.))*(1.-tn);env*=smoothstep(-.25,.12,R.y)*.9+.1;
    if(R.y>.02){vec3 Q=vP+R*((8.7-vP.y)/R.y);float qs=uS-Q.z,n=floor(qs/${LAMP}.+.5);
      vec2 q=vec2(Q.x-4.7,qs-n*${LAMP}.);env+=SOD*lampOn(n)*(1.-tunnel(qs))*(22.*exp(-dot(q*q,vec2(1.6,1.6)))+.30*exp(-dot(q*q,vec2(.03))));
      if(tn>.5)env+=uTunL*vec3(1.,.86,.62)*smoothstep(1.2,.3,abs(abs(Q.x)-2.4))*.9;}
    c+=env*F;
  }
  gl_FragColor=vec4(fogged(c,vP,cameraPosition),al);
}`;
const RF=`${COMMON}${LIGHT}
varying vec3 vP;uniform sampler2D tR,tRB,tRC;uniform vec2 uRes;uniform float uRefl;
vec2 gX,gY;vec4 T(vec2 p,float k){return textureGrad(tN,p*k,gX*k,gY*k);}
vec2 ripple(vec2 p){
  vec2 r=vec2(0);for(int k=0;k<2;k++){p=p*1.3+3.7;vec2 i=floor(p),f=fract(p)-.5;float h=h2(i+float(k)*9.);
  float t=fract(uTime*1.3+h*7.);vec2 o=(vec2(h,h2(i+4.))-.5)*.5;f-=o;float d=length(f);
  r+=f/(d+.001)*sin((d-t*.42)*70.)*smoothstep(.08,0.,abs(d-t*.42))*(1.-t);}return r;}
void main(){
  float s=uS-vP.z,x=vP.x;vec2 g=vec2(x,mod(s,900.)),gg=vec2(x,-vP.z);
  gX=dFdx(gg);gY=dFdy(gg);float mb=uV*.011;gY.y=(gY.y<0.?-1.:1.)*max(abs(gY.y),mb); // shutter smear along travel
  vec3 V=normalize(cameraPosition-vP);float dist=length(cameraPosition-vP);
  vec4 n0=T(g,1.5),n1=T(g,.37),n2=T(g,.04),n3=T(g+7.,.01);
  float ox=x+16.;bool main_=x<6.9&&x>-7.46,opp=abs(ox)<6.9;float tn=tunnel(s);
  vec3 a,N;float wet=uWet*(1.-tn*.86),rough;float lane=main_?x:ox;
  float grain=n0.r*.55+n1.r*.45;
  if(main_||opp){
    a=vec3(.040,.040,.041)*(.30+1.35*grain)*(.72+.55*n2.r);
    float rut=exp(-pow(abs(abs(mod(lane+5.55,3.7)-1.85)-.8)*2.4,2.));
    a*=1.-.34*rut;
    float ph=T(g+31.,.02).g;a*=mix(1.,.62,smoothstep(.56,.575,T(floor(g/vec2(3.7,26.))*3.1,.13).r)*step(abs(mod(g.y,26.)-13.),6.)); // patch repairs
    float ck=smoothstep(.10,.0,abs(lane-1.93+.16*(n2.g-.5)))+smoothstep(.07,.02,abs(mod(s+n2.r*.5,63.)-30.));
    float cr=smoothstep(.012,.0,abs(n2.r*.5+n1.r*.12-.34))*.5;a*=1.-.55*clamp(ck+cr,0.,1.);
    float edge=smoothstep(4.9,6.6,abs(lane))*.10;float pud=smoothstep(.60,.72,n3.r*.60+n2.r*.40+rut*.14+edge+(1.-grain)*.16-.02);pud*=smoothstep(.2,.9,wet);
    vec2 nn=(n0.gb-.5)*.42*(1.-pud*.96)+(n1.gb-.5)*mix(.34,.035,pud)+(n2.gb-.5)*.05;
    float near=smoothstep(24.,4.,dist);nn+=ripple(g*3.)*near*(.25+pud)*.085*smoothstep(.08,.6,uRain)*(1.-tn);
    N=normalize(vec3(nn.x,1.,nn.y));rough=mix(1.-.22*rut,.06,pud);
    float wear=smoothstep(.20,.46,n1.r*.5+n2.g*.35+n0.r*.25);
    float dm=mod(s,12.),sm=max(mb*.5,.03);
    float px=max(fwidth(lane),.004);
    float dash=smoothstep(.062+px,.062-px,abs(abs(lane)-1.85))*smoothstep(-sm,sm,dm)*smoothstep(3.+sm,3.-sm,dm);
    float eR=smoothstep(.066+px,.066-px,abs(lane-5.62)),eL=smoothstep(.066+px,.066-px,abs(lane+5.62));
    a=mix(a,vec3(.95,.93,.86),max(dash,eR)*wear*.85);a=mix(a,vec3(.95,.55,.07),eL*wear*.85);
    N=normalize(mix(N,vec3(0.,1.,0.),max(dash,max(eR,eL))*.5));
    // cat's-eye studs, mid-gap
    float st=mod(s,12.)-7.5;if(main_&&abs(st)<.06&&abs(abs(x)-1.85)<.035)a=mix(a,vec3(5.),smoothstep(9.,30.,dist));
    // dirt gathers toward the edges
    a=mix(a,vec3(.035,.030,.022)*(.5+grain),smoothstep(5.9,6.9,abs(lane))*.8);
  }else{
    float gr=n1.r*.7+n2.r*.6;a=mix(vec3(.012,.016,.007),vec3(.034,.029,.015),n2.g)*(.25+gr*1.1);
    if(x>6.9&&x<8.6||x<-6.9&&x>-9.1)a=mix(vec3(.042,.039,.034)*(.35+grain*1.2),a,x>0.?smoothstep(7.7,8.6,x+n1.r*.7-.35):0.);
    N=normalize(vec3((n1.g-.5)*1.6+(n0.g-.5),1.,(n1.b-.5)*1.6+(n0.b-.5)));rough=1.;wet*=.10;}
  a*=mix(1.,.55,wet);
  vec3 c=shade(vP,N,V,a,mix(22.,300.,1.-rough),wet*mix(.035,.20,1.-rough));
  if(uRefl>0.&&wet>.02){
    vec2 suv=gl_FragCoord.xy/uRes;vec3 Nf=normalize(vec3(N.x*.35,1.,N.z*.35));
    float F=.022+.978*pow(1.-max(dot(Nf,V),0.),5.);F=mix(F*(.42+.62*grain),F,1.-rough);
    vec2 w2=(n2.gb-.5)*.013+(n1.gb-.5)*mix(.020,.007,1.-rough);
    vec3 sh=min(texture2D(tR,suv+w2*vec2(1.,.8)+N.xz*vec2(.012,.02)).rgb,vec3(20.));
    vec3 bl=min(texture2D(tRB,suv+w2*vec2(1.,.3)).rgb,vec3(20.));
    vec3 far=min(texture2D(tRC,suv+w2*vec2(1.,.2)).rgb,vec3(20.));bl=mix(bl,far,smoothstep(40.,7.,dist)*.85);
    vec3 r=mix(sh,bl,smoothstep(0.,.5,rough));float lum=max(r.r,max(r.g,r.b));
    r*=mix(1.,mix(.34,1.,smoothstep(.10,.9,lum)),rough);r*=1.-uDay*mix(.12,.50,rough);r*=mix(1.,.55+.85*grain,rough);
    c=mix(c,c*.45,F*wet)+r*F*wet*1.45;
  }
  // drops bursting on the surface, seen only where there is light
  if(main_&&uRain>.03&&tn<.5&&dist<34.&&abs(vP.z-uBrZ)>4.6){vec2 q=g*vec2(5.5,3.4),i=floor(q);float h=h2(i+3.),tt=uTime*(7.+4.*h)+h*31.,k=h2(i+floor(tt)*1.7);vec2 f=fract(q)-.5-(vec2(h2(i+floor(tt)),k)-.5)*.6;float u=fract(tt),d=length(f*vec2(1.,1.6));
    float sp=step(1.-uRain*.42,k)*(smoothstep(.13,.0,d)*(1.-u)*(1.-u));if(sp>.02)c+=.42*sp*smoothstep(34.,14.,dist)*(shade(vP+vec3(0.,.04,0.),vec3(0.,.8,.6),V,vec3(.30),20.,0.)+uAmb*.4);}
  gl_FragColor=vec4(fogged(c,vP,cameraPosition),1.);
}`;
const RV=`${COMMON}varying vec3 vP;void main(){vP=position;vec3 w=vP;w.x+=uBend*w.z*w.z;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
const SKYV=`varying vec3 vD;uniform float uFlip,uYaw;void main(){vD=position;vec3 p=position*600.;p.y*=uFlip;gl_Position=projectionMatrix*viewMatrix*vec4(p+cameraPosition*vec3(1.,uFlip,1.),1.);}`;
const SKYF=`${COMMON}varying vec3 vD;uniform float uYaw;
void main(){
  vec3 d=normalize(vD);float y=max(d.y,0.);if(d.y<-.02&&uFlip<0.)discard;
  vec2 cp=d.xz/(y+.12);float cl=texture2D(tN,cp*.05+uTime*.0015).r*.6+texture2D(tN,cp*.13-uTime*.002).r*.4;
  vec3 night=mix(uFog,uAmb*.35,smoothstep(0.,.35,y));
  night+=vec3(.05,.028,.012)*(.4+cl)*exp(-y*5.)*(1.-uDay)*uLamp;night*=.55+cl*.9;
  float az=atan(d.x,-d.z)+uYaw;float sun=exp(-pow(az-.10,2.)*3.5);
  vec3 dawn=mix(vec3(1.10,.52,.24)*(.40+sun),vec3(.13,.21,.37),smoothstep(0.,.42,y));
  // torn stratus, lit from beneath
  vec2 q=d.xz/(y+.20);q=vec2(q.x*.055,q.y*.16);float w0=texture2D(tN,q*.6+uTime*.0006).r;float k1=texture2D(tN,q+w0*.09).r*.55+texture2D(tN,q*2.7+w0*.10).r*.28+texture2D(tN,q*7.3).r*.17,k2=texture2D(tN,q+w0*.09+vec2(0.,.035)).r*.55+texture2D(tN,q*2.7+w0*.10+vec2(0.,.07)).r*.28+texture2D(tN,q*7.3).r*.17;
  float cs=smoothstep(.45,.66,k1)*smoothstep(.0,.05,y),lt=clamp(.5+(k1-k2)*7.,0.,1.);float hi=smoothstep(.03,.55,y);
  vec3 cb=mix(vec3(.50,.20,.17),vec3(.15,.15,.21),hi),ch=mix(vec3(1.75,.74,.30),vec3(.80,.42,.36),hi)*(.42+1.1*sun);
  dawn=mix(dawn,mix(cb,ch,lt*lt),cs*.88);
  dawn+=vec3(3.5,1.7,.6)*exp(-(pow(az-.10,2.)*420.+pow(y-.035,2.)*900.));
  vec3 c=mix(night,dawn,uDay);
  c+=uFlash*vec3(.6,.7,1.)*(.25+pow(cl,2.)*1.6)*exp(-pow(az-.35,2.)*2.);
  float b=floor(az*70.),h=h1(b)*.060*exp(-pow(az+.18,2.)*14.)*step(.35,h1(b+7.));
  if(d.y<h&&d.y>-.01&&d.z<0.){float v=clamp(exp(-uFogD*90.),0.,1.);vec3 bc=mix(uFog*.55,vec3(.10,.08,.10),uDay);
    vec2 w=vec2(fract(az*70.)*5.,d.y*520.);float lit=step(.62,h2(floor(w)+b))*step(.25,fract(w.x))*step(.3,fract(w.y));
    bc+=lit*mix(vec3(1.,.72,.4),vec3(.7,.85,1.),h2(vec2(b,3.)))*.35*(1.-uDay*.8)*step(.02,uLamp+.1*uDay);c=mix(c,bc,v);}
  gl_FragColor=vec4(c,1.);
}`;
const PV=`${COMMON}attribute vec4 pc;attribute float ps;varying vec4 vC;uniform float uH;
void main(){vC=pc;vec3 p=position;p.x+=uBend*p.z*p.z;float d=length(position-cameraPosition);p.y*=uFlip;
  vec4 v=viewMatrix*vec4(p,1.);v.z+=.35;gl_Position=projectionMatrix*v;gl_PointSize=clamp(ps*uH/max(-v.z,.5),0.,uH*.7);
  vC.rgb*=exp(-d*uFogD*.55);if(uFlip<0.&&vC.a>0.)vC.a=-9.;}`;
const PF=`precision highp float;varying vec4 vC;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);if(r>1.)discard;float f=1.-r;
  float a;if(vC.a<-5.)a=exp(-r*r*70.)*.8;else if(vC.a<0.)a=f*f*(.6+.4*sin(p.x*5.+vC.a*40.)*sin(p.y*4.-vC.a*23.))*smoothstep(.30,-.25,p.y);
  else{a=f*f*f*.075+f*f*f*f*f*f*f*.42;a+=exp(-r*r*300.)*vC.a*1.7;
    vec2 q=mat2(.92,.39,-.39,.92)*p;float s=exp(-abs(q.x)*85.)*exp(-abs(q.y)*7.)+exp(-abs(q.y)*85.)*exp(-abs(q.x)*7.);q=mat2(.707,.707,-.707,.707)*q;s+=.45*(exp(-abs(q.x)*95.)*exp(-abs(q.y)*9.)+exp(-abs(q.y)*95.)*exp(-abs(q.x)*9.));
    a+=s*vC.a*.15*f*f;}
  gl_FragColor=vec4(vC.rgb*a,1.);}`;
const RNV=`${COMMON}attribute vec4 seed;varying float vA;varying vec3 vL;
void main(){vec3 b=vec3(16.,9.,34.);vec3 p=seed.xyz*b;float wv=seed.w;p.y=mod(p.y-uTime*8.5,b.y);p.x=mod(p.x-uPX+uTime*.8,b.x)-8.+uPX;p.z=-mod(p.z-uS-uTime*.5,b.z)+1.;
  vec3 st=vec3(.02,-8.5,uV)*.013;p-=st*wv;
  float tn=tunnel(uS-p.z);vec3 q=p-vec3(uPX,.7,-1.6);float dz=max(-q.z,.3);
  float hb=uHL*exp(-pow(q.x/dz,2.)*4.)*smoothstep(.35,-.05,q.y/dz)*14./(dz*dz+16.);
  float k=floor((uS-p.z)/${LAMP}.+.5);vec3 l=vec3(4.7,8.7,uS-k*${LAMP}.)-p;
  vL=vec3(.8,.9,1.)*hb+vec3(1.,.6,.27)*lampOn(k)*9./(dot(l,l)+8.)+uAmb*.5+uFlash*.4;
  vA=step(h1(seed.x*91.),uRain)*(1.-tn)*step(4.6,abs(p.z-uBrZ))*(1.-abs(wv*2.-1.))*.42;
  p.x+=uBend*p.z*p.z;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const RNF=`precision highp float;varying float vA;varying vec3 vL;void main(){if(vA<.01)discard;gl_FragColor=vec4(vL*vA,1.);}`;
const QV=`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const BRF=`precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 d;void main(){vec3 c=vec3(0);
  for(int i=0;i<4;i++){vec2 o=(vec2(i&1,i>>1)*2.-1.)*d;vec3 s=min(texture2D(t,v+o).rgb,vec3(30.));float l=max(s.r,max(s.g,s.b));c+=s*smoothstep(.55,1.8,l);}gl_FragColor=vec4(c*.25,1.);}`;
const BLF=`precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,v).rgb*.227;
  c+=(texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*.316+(texture2D(t,v+d*3.231).rgb+texture2D(t,v-d*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}`;
// long vertical smear for wet-road reflections
const VBF=`precision highp float;varying vec2 v;uniform sampler2D t;uniform float h;void main(){vec3 c=vec3(0);float w=0.;
  for(int i=-7;i<8;i++){float f=float(i)/7.,k=exp(-f*f*2.6);vec2 u=v+vec2(0.,f*h);if(u.y<.002||u.y>.998)continue;c+=k*min(texture2D(t,u).rgb,vec3(24.));w+=k;}gl_FragColor=vec4(c/max(w,.001),1.);}`;
const ACES=`vec3 tone(vec3 x){x*=1.05;float mx=max(x.r,max(x.g,x.b));x=mix(x,vec3(mx),smoothstep(1.5,14.,mx)*.55);x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);return pow(clamp(x,0.,1.),vec3(1./2.2));}`;
const CF=`precision highp float;varying vec2 v;uniform sampler2D t,b1,b2,tN;uniform float uTime,uA,uRain,uWT,uWP,uGlass,uCrack,uExp;${ACES}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
const float SW=2.05;
float phase(float p){return p<.25?.5-.5*cos(p*12.566):p<.5?.5+.5*cos((p-.25)*12.566):0.;}
// x: seconds since the blade crossed here, y: angle offset from blade (rad), z: radius
vec3 wipe(vec2 p,vec2 c){vec2 q=p-c;float a=(atan(q.y,q.x)-.16)/SW,r=length(q),ph=fract(uWT);
  float ac=acos(clamp(1.-2.*a,-1.,1.))/12.566;float t1=ac,t2=.5-ac;float s=ph>=t2?ph-t2:ph>=t1?ph-t1:ph+1.-t2;
  if(a<0.||a>1.||r>1.42||r<.18)s=9.;return vec3(s*uWP,(a-phase(ph))*SW,r);}
vec3 drops(vec2 p,float sc,float since,float seed,float dens,float rmax){
  vec2 g=p*sc,i=floor(g);float h=h2(i+seed),k=h2(i*1.7+seed+3.);vec2 o=(vec2(h2(i+7.+seed),h2(i+11.+seed))-.5)*.6;
  vec2 f=fract(g)-.5-o;float an=h*6.28;f+=.10*rmax*vec2(sin(f.y*14.+an),cos(f.x*11.+an*2.));f.y*=.75+.45*h;float R=rmax*(.25+.75*k*k*k);
  float on=step(h*2.6,since)*step(h2(i+21.+seed),dens);R*=smoothstep(0.,.10,since-h*2.6)*on+.0001;
  float d=length(f)/R;float m=smoothstep(1.,.30,d)*on;return vec3(f/R*m,m);}
// at motorway speed the wind drags runnels up the glass
vec3 runnel(vec2 p,float seed,float since){vec2 g=p*vec2(7.,1.1);g.x+=p.x*p.y*1.1;float ci=floor(g.x);float h=h2(vec2(ci,seed)),y=g.y-uTime*(.35+.9*h)*(.5+uRain)+h*9.;
  float ri=floor(y),k=h2(vec2(ci,ri)+seed);vec2 f=vec2(fract(g.x)-.5-(k-.5)*.5-sin(y*9.+k*6.)*.05-sin(y*23.)*.02,fract(y)-.8);f.x/=7.;f.y/=1.1;
  float on=step(k,uRain*.7)*smoothstep(.4,1.2,since);float d=length(f*vec2(1.,.7))/.0085;float m=smoothstep(1.,.4,d)*on;vec3 r=vec3(f/.0085*m,m);
  float tr=smoothstep(.0045,.001,abs(f.x))*step(f.y,0.)*smoothstep(-.5,.0,f.y)*on;r.x+=f.x*150.*tr*(1.-m);r.z=max(r.z,tr*.30);return r;}
void main(){
  vec2 p=(v-.5)*vec2(uA,1.)*2.;vec3 c=vec3(0);vec2 uv=v;float bl=0.,dark=0.,lit=0.;
  if(uGlass>0.){
    float W=max(uA,.62);vec3 w1=wipe(p,vec2(-W*.86,-.92)),w2=wipe(p,vec2(W*.10,-.96));
    float since=min(w1.x,w2.x),rn=smoothstep(.02,.10,uRain);
    vec3 n=drops(p+.37,11.,since,5.,.10+.18*uRain,.20);
    vec3 b=drops(p+.71,22.,since,9.,.16+.36*uRain,.27),d=drops(p,40.,since*1.4,1.,.22+.5*uRain,.34),s=runnel(p,2.,since),s2=runnel(p*1.37+.6,6.,since);s=s.z>s2.z?s:s2;float hz2=smoothstep(.0,1.4,since)*rn*(.35+.65*uRain);
    n+=b*(1.-n.z);d.xy*=.45;n+=d*(1.-n.z)*.7;n=mix(n,s,clamp(s.z,0.,1.));n*=rn;
    uv-=n.xy*vec2(.11/uA,.12);bl=n.z;
    // film left behind the rubber: fine arcs that clear within a quarter second
    float r=w1.x<w2.x?w1.z:w2.z,fl=exp(-since*7.)*rn;float arc=texture2D(tN,vec2(r*3.1,.3)).r*.6+texture2D(tN,vec2(r*11.,.7)).r*.4;
    uv+=fl*(arc-.5)*vec2(.010/uA,.007);lit=bl*.9+hz2*.20+fl*smoothstep(.5,.75,arc)*.35;
    dark=n.z*smoothstep(.45,1.,length(n.xy))*.16;
    // blades: rubber, frame, arm; softened by their own speed
    float ph=fract(uWT),sp=ph<.5?abs(sin(ph*12.566)):0.;float bd=0.;
    for(int i=0;i<2;i++){vec3 w=i==0?w1:w2;float x=w.y*w.z,bz=.003+sp*.017*w.z;float br=smoothstep(.10,.13,w.z)*smoothstep(1.42,1.42-.02-.05*sp,w.z);
      float ru=smoothstep(.0085+bz,.0085-bz*.3,abs(x))*br*mix(1.,.74,sp);
      float fr=smoothstep(.016+bz,.013-bz*.3,abs(x-.012))*smoothstep(.30,.34,w.z)*smoothstep(1.22,1.05,w.z)*mix(1.,.72,sp);
      float ar=smoothstep(.019+bz,.015-bz*.3,abs(x-.03*(1.-w.z/.78)-.012))*smoothstep(.80,.77,w.z)*mix(1.,.85,sp);
      bd=max(bd,max(ru,max(fr,ar)));}
    dark=max(dark,bd*step(.02,uRain+step(.0001,fract(uWT)))*.97);lit*=1.-bd;
  }
  if(uCrack>0.){vec2 q=p-vec2(.12,.05);float a=atan(q.y,q.x),r=length(q);float cr=0.;
    for(int i=0;i<13;i++){float f=float(i),a0=f*.4833+h2(vec2(f,2.))*.32-3.14159;float w=a-a0+(texture2D(tN,vec2(r*.35+f*.17,f*.31)).r-.5)*.34*smoothstep(0.,.5,r);w=abs(mod(w+3.14159,6.28318)-3.14159)*r;float L=.45+1.3*h2(vec2(f,5.));cr+=smoothstep(.0035,.0008,w)*smoothstep(L,L*.6,r);}
    float k=floor(a*2.2),rg=.13+.05*h2(vec2(k,1.)),rg2=.31+.09*h2(vec2(k,2.));cr+=(smoothstep(.004,.001,abs(r-rg-.02*sin(a*7.)))*step(.45,h2(vec2(k,8.)))+smoothstep(.004,.001,abs(r-rg2-.03*sin(a*5.)))*step(.6,h2(vec2(k,9.))));
    cr+=smoothstep(.05,.0,r)*.6;uv+=(vec2(h2(vec2(k,3.)),h2(vec2(k,4.)))-.5)*.022*uCrack*smoothstep(.7,.1,r);c=(texture2D(b2,v).rgb*1.6+.05)*min(cr,1.)*uCrack;}
  uv=clamp(uv,.002,.998);
  vec3 hz=texture2D(b1,uv).rgb,hw=texture2D(b2,uv).rgb;
  c+=texture2D(t,uv).rgb;c+=hz*.10+hw*.15;
  c+=lit*(texture2D(b1,v).rgb*.55+texture2D(b2,v).rgb*1.25);
  c*=1.-dark;vec2 vg=p*vec2(1./max(uA,1.),1.);c*=1.-.26*dot(vg*.72,vg*.72);
  c=tone(c*uExp);c+=(h2(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.016;
  gl_FragColor=vec4(c,1.);
}`;
const IV=`varying vec3 vP,vN,vC,vM;varying vec2 vU;attribute vec3 col,mat;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=mat3(modelMatrix)*normal;vU=uv;vC=col;vM=mat;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const IFR=`precision highp float;varying vec3 vP,vN,vC,vM;varying vec2 vU;uniform sampler2D map,tN;uniform float uMode,uLs,uLp,uT,uDayI,uFl,uMx,uTailR;${ACES}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec3 c;
  if(uMode>1.5){vec3 m=texture2D(map,vec2(1.-vU.x,vU.y)).rgb;c=m*vec3(.80,.86,.88);c+=vec3(.0012,.0014,.0016);}
  else if(uMode>.5){vec3 t=pow(texture2D(map,vU).rgb,vec3(2.2));c=t*1.25+vec3(.0008);}
  else{
    vec3 N=normalize(vN),V=normalize(-vP);if(dot(N,V)<0.)N=-N;
    vec2 q=vP.xz*vec2(9.,9.)+vP.y*5.;vec4 le=texture2D(tN,q);N=normalize(N+(le.gbg-.5)*.20*(1.-vM.x));
    vec3 a=vC;float gl=mix(10.,110.,vM.x),sp=vM.y;
    c=a*(.020+uDayI*2.0*max(N.y*.6+.4,0.)+uFl*.7);
    // sky/road light through the screen: a soft top-lit rim
    float up=max(dot(N,normalize(vec3(0.,.55,-.83))),0.);c+=(a*.030+sp*.010*pow(up,6.))*vec3(.75,.80,1.)*(1.+uDayI*14.);
    // spill from the dials
    vec3 g=vec3(0.,-.262,-.585)-vP;float r=dot(g,g);c+=(a*.011+sp*.0012)*vec3(.62,.66,.74)*(.30+.70*max(dot(N,normalize(g)),0.))/(r+.006);
    // street lamp passing overhead: sweeps front to back
    float z=fract(uLs)-.5;vec3 L=normalize(vec3(.42,.62,-z*3.2-.25));float I=uLp*exp(-z*z*15.);float sh=smoothstep(-.62,-.44,vP.z)*.75;
    c+=vec3(1.,.50,.155)*I*(1.-sh)*(a*max(dot(N,L),0.)*.55+sp*pow(max(dot(N,normalize(L+V)),0.),gl)*.22);
    c+=vec3(1.,.86,.62)*uT*(1.-sh)*(a*max(N.y,0.)*.6+sp*.10*pow(max(dot(N,normalize(vec3(0.,.9,-.5)+V)),0.),30.));
    c+=vec3(1.,.03,.015)*uTailR*(1.-sh)*(a*max(-N.z*.0+.3+N.y*.4,0.)*.35);
    c+=vC*vM.z;
  }
  c=tone(c);c+=(h2(gl_FragCoord.xy)-.5)*.010;gl_FragColor=vec4(c,1.);}`;
