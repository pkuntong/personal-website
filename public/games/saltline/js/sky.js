// Scattering atmosphere baked to a small lookup, clouds, sun, moon, stars, image-based light and city-wide shadow bake.
import { THREE, U, Q, clamp, lerp, smooth, TAU } from './core.js';

const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quadGeo = new THREE.PlaneGeometry(2, 2);
export function fsPass(frag, uniforms, extra = {}) {
  const m = new THREE.ShaderMaterial({ uniforms, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: frag, depthTest: false, depthWrite: false, ...extra });
  const mesh = new THREE.Mesh(quadGeo, m); mesh.frustumCulled = false; const sc = new THREE.Scene(); sc.add(mesh);
  return { mat: m, u: uniforms, render(r, target) { r.setRenderTarget(target); r.render(sc, quadCam); } };
}
const ATM = /* glsl */`
precision highp float; varying vec2 vUv; uniform vec3 uSun,uMoon; uniform float uGlow;
vec2 rsi(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;if(h<0.)return vec2(1e5,-1e5);h=sqrt(h);return vec2(-b-h,-b+h);}
const vec3 bR=vec3(5.8e-3,13.5e-3,33.1e-3); const float bM=2.9e-3; const vec3 bO=vec3(.65e-3,1.88e-3,.085e-3);
vec3 scat(vec3 rd,vec3 sun,float I){
  vec3 o=vec3(0.,6371.25,0.); float t1=rsi(o,rd,6471.).y; vec2 g=rsi(o,rd,6371.); if(g.x>0.&&g.x<1e4)t1=min(t1,g.x);
  float mu=dot(rd,sun),pR=.0596831*(1.+mu*mu),gg=.78,pM=.1193662*((1.-gg*gg)*(1.+mu*mu))/(pow(1.+gg*gg-2.*mu*gg,1.5)*(2.+gg*gg));
  vec3 sR=vec3(0.),sM=vec3(0.); float oR=0.,oM=0.,oO=0.,tp=0.;
  for(int i=0;i<20;i++){ float a=(float(i)+1.)/20.,tn=t1*a*a,dt=tn-tp; vec3 p=o+rd*(tp+dt*.5); tp=tn; float h=length(p)-6371.;
    float dR=exp(-h/8.)*dt,dM=exp(-h/1.2)*dt,dO=max(0.,1.-abs(h-25.)/15.)*dt; oR+=dR;oM+=dM;oO+=dO;
    float ls=rsi(p,sun,6471.).y/8.,lR=0.,lM=0.,lO=0.; for(int j=0;j<8;j++){vec3 q=p+sun*(float(j)+.5)*ls;float k=max(length(q)-6371.,-1.);lR+=exp(-k/8.)*ls;lM+=exp(-k/1.2)*ls;lO+=max(0.,1.-abs(k-25.)/15.)*ls;}
    float sh=smoothstep(-.6,.6,dot(normalize(p),sun)*6371.*.02+sqrt(max(h,0.))*1.8);
    vec3 at=exp(-(bR*(oR+lR)+bM*1.1*(oM+lM)+bO*(oO+lO)))*sh; sR+=dR*at; sM+=dM*at; }
  return I*(pR*bR*sR+pM*bM*sM + .07*(bR*sR+bM*sM));
}
void main(){ float v=vUv.y*2.-1.,y=sign(v)*v*v,a=(vUv.x-.5)*6.2831853,c=sqrt(max(0.,1.-y*y)); vec3 rd=vec3(cos(a)*c,y,sin(a)*c); float below=smoothstep(0.,-.3,y); rd.y=max(rd.y,.004); rd=normalize(rd);
  vec3 col=scat(rd,uSun,19.)+scat(rd,uMoon,.09)*vec3(.7,.85,1.15);
  col+=vec3(.0028,.0050,.0115)*(1.-.4*y); col+=uGlow*vec3(.030,.025,.024)*exp(-abs(y)*8.);
  float tw=smoothstep(.02,-.07,uSun.y)*smoothstep(-.34,-.06,uSun.y),sx=.5+.5*dot(normalize(rd.xz+1e-5),normalize(uSun.xz+1e-5)); col+=tw*(vec3(.020,.045,.115)*(.55+.45*y)+vec3(.34,.115,.040)*exp(-abs(y)*9.)*sx*sx*smoothstep(-.24,-.03,uSun.y)+vec3(.075,.040,.075)*exp(-abs(y-.16)*9.)*sx);
  float lo=smoothstep(.26,.03,uSun.y)*smoothstep(-.10,.01,uSun.y),sa=.5+.5*dot(normalize(rd.xz+1e-5),normalize(uSun.xz+1e-5)),hy=exp(-abs(y)*4.5);
  col*=mix(vec3(1.),mix(vec3(.80,.78,1.22),mix(vec3(1.02,.74,.92),vec3(1.16,.70,.46),smoothstep(.35,.95,sa)),hy),lo*.85);
  col=mix(vec3(dot(col,vec3(.25,.6,.15))),col,1.04); col*=mix(1.,.42,below); gl_FragColor=vec4(col,1.); }`;

const DOME_F = /* glsl */`
precision highp float; varying vec3 vD; uniform sampler2D uSkyLUT,uNoise; uniform vec3 uSunDir,uSunRaw,uMoonDir,uSunCol; uniform float uTime,uCloud,uNight,uEnv;
vec3 skyAt(vec3 d){float v=.5+.5*sign(d.y)*sqrt(abs(d.y));return texture2D(uSkyLUT,vec2(atan(d.z,d.x)*.15915494+.5,v)).rgb;}
float dn(vec2 p,float h){vec2 w=vec2(uTime*.0009,uTime*.0003);float b=texture2D(uNoise,p*.021+w*.5+.13).r;float n=texture2D(uNoise,p*.062+w).r*.66+texture2D(uNoise,p*.19+w*1.2+h*.05).r*.34;n=.5+(n-.5)*1.75+(b-.5)*1.1;n-=h*h*.26+(1.-smoothstep(0.,.10,h))*.12;
  float e=texture2D(uNoise,p*.42+w*1.5+vec2(h*.31,-h*.17)).r*.52+texture2D(uNoise,p*1.25+w*2.+vec2(-h*.4,h*.5)).r*.30+texture2D(uNoise,p*3.4+w*3.+h*.7).r*.18;e=.5+(e-.5)*1.9;n-=(1.-e)*.27;return n-(1.02-uCloud*1.02)+.05;}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
void main(){ vec3 d=normalize(vD),sky=skyAt(d); vec3 col=sky; float mu=dot(d,uSunRaw);
  if(d.y>-.01){
    if(uEnv<.5){ float sd=smoothstep(.99994,.99998,mu); col+=uSunCol*(exp((mu-1.)*900.)*.55+exp((mu-1.)*70.)*.10*smoothstep(.5,.05,uSunDir.y)); col+=uSunCol*sd*22.*smoothstep(-.02,.01,d.y);
      if(uNight>.02){ vec3 q=d*220.,c=floor(q); float s=h31(c); vec3 f=fract(q)-.5; float tw=.7+.3*sin(uTime*2.+s*90.); col+=step(.9925,s)*smoothstep(.32,.0,length(f))*uNight*.35*tw*smoothstep(.02,.25,d.y)*mix(vec3(1.,.85,.7),vec3(.75,.88,1.),fract(s*777.)); }
      float mm=dot(d,uMoonDir); float md=smoothstep(.99982,.99987,mm); vec3 mq=d*60.; col+=md*vec3(.9,.93,1.)*(.35+1.2*uNight)*(.65+.5*texture2D(uNoise,mq.xy*.4).r); col+=vec3(.5,.6,.8)*.02*uNight*pow(max(mm,0.),220.);
    }
    float up=max(d.y,0.); float fade=smoothstep(.0,.10,up); vec2 dp=d.xz/(up+.075);
    float ci=texture2D(uNoise,dp*vec2(.035,.13)+uTime*.0003).r*.7+texture2D(uNoise,dp*vec2(.11,.42)+uTime*.0004).r*.3; ci=smoothstep(.54,.86,ci)*.40*fade; col=mix(col,sky*.8+uSunCol*.09,ci);
    float T=1.; vec3 acc=vec3(0.); float ph=.42+1.9*pow(max(mu*.5+.5,0.),10.); vec3 top=skyAt(vec3(0.,1.,0.)),hz=skyAt(normalize(vec3(d.x,.06,d.z))); vec2 sl=uSunDir.xz*.30/(max(uSunDir.y,.0)+.45);
    float jt=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
    for(int i=0;i<STEPS;i++){ if(T<.03) break; float h=(float(i)+jt*.8)/float(STEPS); vec2 p=dp*(1.+h*.42)*1.25; float n=dn(p,h); if(n<=0.) continue;
      float a=1.-exp(-n*60./float(STEPS)); float s1=max(dn(p+sl*.55,min(h+.22,1.)),0.),s2=max(dn(p+sl*1.5,min(h+.5,1.)),0.); float od=s1*2.2+s2*1.6+n*.8+(1.-h)*.45; float lit=exp(-od*1.25)*.80+exp(-od*.30)*.34; float pw=1.-.55*exp(-n*7.);
      vec3 c=uSunCol*lit*ph*.72*pw+(top*1.1+hz*.55)*mix(.70,1.,h)*.86; acc+=T*a*c; T*=1.-a; }
    float cv=(1.-T)*fade; vec3 cc=acc/max(1.-T,.001); cc=mix(cc,hz,.55*(1.-smoothstep(.02,.24,up))); col=mix(col,cc,cv);
  }
  if(uEnv>.5) col=mix(vec3(dot(col,vec3(.25,.6,.15))),col,.62); gl_FragColor=vec4(max(col,0.),1.); }`;

export class Sky {
  constructor(renderer, scene, city) {
    this.r = renderer; this.scene = scene; this.hour = 16.75; this.raw = new THREE.Vector3(); this.moon = new THREE.Vector3(); this.cloud = .455; this.lastEnv = -99; this.exposure = 1;
    const ro = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.lut = new THREE.WebGLRenderTarget(256, 128, ro); this.lut.texture.wrapS = THREE.RepeatWrapping; U.uSkyLUT.value = this.lut.texture;
    this.atm = fsPass(ATM, { uSun: { value: this.raw }, uMoon: { value: this.moon }, uGlow: { value: 0 } });
    this.du = { uSkyLUT: U.uSkyLUT, uNoise: U.uNoise, uSunDir: U.uSunDir, uSunCol: U.uSunCol, uSunRaw: { value: this.raw }, uMoonDir: { value: this.moon }, uTime: U.uTime, uNight: U.uNight, uCloud: { value: this.cloud }, uEnv: { value: 0 } };
    const dm = new THREE.ShaderMaterial({ defines: { STEPS: Q.physical ? 14 : Q.ao ? 9 : 6 }, uniforms: this.du, side: THREE.BackSide, depthWrite: false, depthTest: true, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: DOME_F });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), dm); this.dome.frustumCulled = false; this.dome.renderOrder = 50; scene.add(this.dome); this.dome.layers.enable(1);
    this.envU = { ...this.du, uEnv: { value: 1 } }; const em = dm.clone(); em.uniforms = this.envU; this.envScene = new THREE.Scene(); const ed = new THREE.Mesh(this.dome.geometry, em); ed.frustumCulled = false; this.envScene.add(ed);
    this.pm = new THREE.PMREMGenerator(renderer);
    const L = this.sun = new THREE.DirectionalLight(0xffffff, 3); L.castShadow = true; L.shadow.mapSize.set(Q.shadow, Q.shadow); const c = L.shadow.camera, R = Q.shadowR; c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 700; L.shadow.bias = -.0004; L.shadow.normalBias = .05; L.shadow.radius = 2.5; scene.add(L, L.target);
    // shadow-height bake over the whole city
    this.sh = new THREE.WebGLRenderTarget(Q.map, Q.map, { ...ro }); U.uShadMap.value = this.sh.texture;
    this.shp = fsPass(/* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D uH; uniform vec3 uS; uniform float uSize; void main(){ vec2 d=normalize(uS.xz)/uSize; float tn=uS.y/max(length(uS.xz),.001),m=0.; float mx=min(210./max(tn,.02),900.); for(int i=0;i<110;i++){float a=float(i)/110.; float s=3.+mx*a*a; vec2 q=vUv+d*s; if(max(abs(q.x-.5),abs(q.y-.5))>.5)break; m=max(m,texture2D(uH,q).r*220.-s*tn);} gl_FragColor=vec4(m,0.,0.,1.); }`, { uH: { value: city.heightTex }, uS: { value: new THREE.Vector3() }, uSize: { value: U.uMapS.value } });
    this.setHour(this.hour, true);
  }
  setHour(h, force) {
    this.hour = (h + 24) % 24; const k = (this.hour - 6) / 12, el = Math.sin(k * Math.PI) * 1.02, az = lerp(-.35, 2.65, clamp(k, -.5, 1.5)); // rises over the harbour, sets over the sea to the south-west
    const night = this.hour < 6 || this.hour > 18; const e = night ? -Math.sin(((this.hour + (this.hour < 6 ? 24 : 0)) - 18) / 12 * Math.PI) * 1.0 : el;
    this.raw.set(Math.cos(az) * Math.cos(e), Math.sin(e), Math.sin(az) * Math.cos(e)).normalize();
    const mk = ((this.hour + (this.hour < 12 ? 24 : 0)) - 17.2) / 13.6; const me = Math.sin(clamp(mk, 0, 1) * Math.PI) * .85 - .05, ma = lerp(.4, 2.6, mk); this.moon.set(Math.cos(ma) * Math.cos(me), Math.sin(me), Math.sin(ma) * Math.cos(me)).normalize();
    const s = this.raw.y; U.uNight.value = smooth(.02, -.14, s) ; this.lightsT = smooth(.10, -.03, s);
    const day = smooth(-.035, .05, s), X = 1 / (Math.max(s, 0) + .15 * Math.pow(Math.max(s, 0) * 57.3 + 3.885, -1.253)), t = c => Math.exp(-c * X);
    const sun = U.uSunCol.value; sun.setRGB(t(.055), t(.125), t(.29)).multiplyScalar(12.5 * day);
    const useMoon = day < .02; this.useMoon = useMoon; const L = this.sun;
    if (useMoon) { const mv = smooth(0, .15, this.moon.y) * U.uNight.value; L.color.setRGB(.55, .72, 1); L.intensity = .22 * mv; U.uSunDir.value.copy(this.moon); } else { L.color.copy(sun); const mx = Math.max(sun.r, sun.g, sun.b, .001); L.color.multiplyScalar(1 / mx); L.intensity = mx; U.uSunDir.value.copy(this.raw); }
    this.exposure = lerp(.75, .84, smooth(.42, .02, s)) * lerp(1, 2.1, smooth(.04, -.16, s)); this.atm.u.uGlow.value = this.lightsT * 1.6; this.scene.environmentIntensity = lerp(1.10, 3.0, this.lightsT);
    U.uFogDen.value = lerp(.00020, .00030, smooth(.4, .02, s));
    if (force || Math.abs(this.hour - this.lastEnv) > .11) { this.lastEnv = this.hour; this.bake(); }
  }
  bake() {
    const r = this.r, prev = r.getRenderTarget(); this.atm.render(r, this.lut);
    const nv = this.pm.fromScene(this.envScene, 0, .1, 100); if (this.env) this.env.dispose(); this.env = nv; this.scene.environment = nv.texture;
    const d = U.uSunDir.value; if (d.y > .015) { this.shp.u.uS.value.copy(d); this.shp.render(r, this.sh); U.uShadOn.value = 1; } else U.uShadOn.value = 0;
    r.setRenderTarget(prev);
  }
  follow(x, y, z) { // texel-snapped shadow frustum
    const d = U.uSunDir.value, L = this.sun, tx = 2 * Q.shadowR / Q.shadow; const up = Math.abs(d.y) > .98 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), rx = new THREE.Vector3().crossVectors(up, d).normalize(), ry = new THREE.Vector3().crossVectors(d, rx), p = new THREE.Vector3(x, y, z);
    const a = Math.round(p.dot(rx) / tx) * tx, b = Math.round(p.dot(ry) / tx) * tx, c = p.dot(d); p.set(0, 0, 0).addScaledVector(rx, a).addScaledVector(ry, b).addScaledVector(d, c); L.target.position.copy(p); L.position.copy(p).addScaledVector(d, 330); L.target.updateMatrixWorld(); L.updateMatrixWorld(); L.castShadow = L.intensity > .02;
  }
}
