// HDR pipeline: multisampled scene, ambient occlusion, bloom, light shafts, speed blur, filmic grade. Resolution adapts to frame time.
import { THREE, Q, U, clamp } from './core.js';
import { fsPass } from './sky.js';

const DOWN = `precision highp float;varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 c=texture2D(t,vUv).rgb*4.;c+=texture2D(t,vUv+px*vec2(1,1)).rgb*2.+texture2D(t,vUv+px*vec2(-1,1)).rgb*2.+texture2D(t,vUv+px*vec2(1,-1)).rgb*2.+texture2D(t,vUv+px*vec2(-1,-1)).rgb*2.;c+=texture2D(t,vUv+px*vec2(2,0)).rgb+texture2D(t,vUv-px*vec2(2,0)).rgb+texture2D(t,vUv+px*vec2(0,2)).rgb+texture2D(t,vUv-px*vec2(0,2)).rgb;c/=16.;if(th>0.){c=min(c,vec3(24.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(th,th*2.6,l)*.9+.035;}gl_FragColor=vec4(max(c,0.),1.);}`;
const UP = `precision highp float;varying vec2 vUv;uniform sampler2D t,b;uniform vec2 px;void main(){vec3 c=texture2D(t,vUv).rgb*.25;c+=(texture2D(t,vUv+px*vec2(1,1)).rgb+texture2D(t,vUv+px*vec2(-1,1)).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb+texture2D(t,vUv+px*vec2(-1,-1)).rgb)*.1875;gl_FragColor=vec4(texture2D(b,vUv).rgb+c*.92,1.);}`;
const AO = `precision highp float;varying vec2 vUv;uniform sampler2D tD;uniform mat4 iP;uniform vec2 px;uniform float uS;
vec3 vp(vec2 u){u=(floor(u/px)+.5)*px;float d=texture2D(tD,u).r;vec4 p=iP*vec4(u*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
void main(){vec2 C=(floor(vUv/px+.01)+.5)*px;vec3 p=vp(C);if(-p.z>170.){gl_FragColor=vec4(1.);return;}vec3 r=vp(C+vec2(px.x,0.))-p,l=p-vp(C-vec2(px.x,0.)),t=vp(C+vec2(0.,px.y))-p,b=p-vp(C-vec2(0.,px.y));vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
float a=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283,o=0.;float R=clamp(uS*1.15/-p.z,px.x*5.,.12);for(int i=0;i<11;i++){float f=(float(i)+.6)/11.,g=a+float(i)*2.3999;vec2 q=vec2(cos(g),sin(g)*px.y/px.x)*R*f;vec2 tq=C+q;if(min(tq.x,tq.y)<0.||max(tq.x,tq.y)>1.)continue;vec3 v=vp(C+q)-p;float d=length(v);if(d<.004)continue;o+=max(0.,dot(v/d,n)-.11)*smoothstep(1.9,.2,d);}
gl_FragColor=vec4(vec3(mix(pow(clamp(1.-o/11.*2.1,0.,1.),1.25),1.,smoothstep(35.,95.,-p.z))),1.);}`;
const BLUR = `precision highp float;varying vec2 vUv;uniform sampler2D t;uniform vec2 px;void main(){float s=0.;for(int i=0;i<4;i++)for(int j=0;j<4;j++)s+=texture2D(t,vUv+px*(vec2(i,j)-1.5)).r;gl_FragColor=vec4(vec3(s/16.),1.);}`;
const RAYS = `precision highp float;varying vec2 vUv;uniform sampler2D tD,t;uniform vec2 uC;uniform vec3 uSc;void main(){vec2 d=(uC-vUv)*.62/26.;vec2 u=vUv;float s=0.,w=1.;u+=d*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));for(int i=0;i<26;i++){s+=step(.99999,texture2D(tD,clamp(u,.001,.999)).r)*w;w*=.945;u+=d;}float r=length((vUv-uC)*vec2(1.6,1.));gl_FragColor=vec4(uSc*s/14.*exp(-r*2.1),1.);}`;
const COMP = `precision highp float;varying vec2 vUv;uniform sampler2D t,tB,tA,tR;uniform float uE,uAO,uV,uSp,uTime,uHurt,uSat,uFade;uniform vec2 uRes;
vec3 aces(vec3 c){mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=a*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(b*c,0.,1.);}
void main(){vec2 d=vUv-.5;vec3 c;if(uSp>.002){c=vec3(0.);float k=uSp*dot(d,d);for(int i=0;i<7;i++)c+=texture2D(t,vUv-d*k*float(i)/6.).rgb;c/=7.;}else c=texture2D(t,vUv).rgb;
#ifdef FXAA
vec2 p=1./uRes;vec3 L=vec3(.3,.59,.11);float m=dot(min(c,2.),L),n=dot(min(texture2D(t,vUv+vec2(0,p.y)).rgb,2.),L),s=dot(min(texture2D(t,vUv-vec2(0,p.y)).rgb,2.),L),e=dot(min(texture2D(t,vUv+vec2(p.x,0)).rgb,2.),L),w=dot(min(texture2D(t,vUv-vec2(p.x,0)).rgb,2.),L);float mx=max(m,max(max(n,s),max(e,w))),mn=min(m,min(min(n,s),min(e,w)));if(mx-mn>.06*mx+.01){vec2 g=vec2(s-n,w-e);g=g/(max(abs(g.x),abs(g.y))+.001);c=.5*c+.25*(texture2D(t,vUv+g*p*.6).rgb+texture2D(t,vUv-g*p*.6).rgb);}
#endif
c*=mix(1.,texture2D(tA,vUv).r,uAO);c+=texture2D(tB,vUv).rgb*.085;c+=texture2D(tR,vUv).rgb;c*=uE;c=aces(c*1.08);
c=pow(c,vec3(1./2.2));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,uSat);c=mix(c,c*c*(3.-2.*c),.34);c+=(1.-l)*vec3(-.004,.001,.008);c*=1.-dot(d,d)*uV;c=mix(c,vec3(.45,.05,.03),uHurt*smoothstep(.15,.75,length(d)));
float g=fract(sin(dot(vUv*uRes+fract(uTime)*91.7,vec2(12.9898,78.233)))*43758.5453);c+=(g-.5)*.012;gl_FragColor=vec4(c*uFade,1.);}`;

export class Post {
  constructor(r) {
    this.r = r; this.scale = Q.start || 1; const V = () => new THREE.Vector2(); const nul = this.nul = U.uRefl.value;
    this.down = fsPass(DOWN, { t: { value: null }, px: { value: V() }, th: { value: 0 } }); this.up = fsPass(UP, { t: { value: null }, b: { value: null }, px: { value: V() } });
    this.ao = fsPass(AO, { tD: { value: null }, iP: { value: new THREE.Matrix4() }, px: { value: V() }, uS: { value: 1 } }); this.blur = fsPass(BLUR, { t: { value: null }, px: { value: V() } }); this.rays = fsPass(RAYS, { tD: { value: null }, t: { value: null }, uC: { value: V() }, uSc: { value: new THREE.Color() } });
    this.comp = fsPass(COMP, { t: { value: null }, tB: { value: null }, tA: { value: nul }, tR: { value: nul }, uE: { value: 1 }, uAO: { value: 0 }, uV: { value: .26 }, uSp: { value: 0 }, uTime: U.uTime, uHurt: { value: 0 }, uSat: { value: 1.03 }, uFade: { value: 1 }, uRes: { value: V() } }, { defines: Q.msaa ? {} : { FXAA: 1 } });
  }
  size(w, h) { // css pixels
    this.w = w; this.h = h; const p = Math.min(devicePixelRatio || 1, Q.px); this.r.setPixelRatio(p); this.r.setSize(w, h, false); this.W = w * p; this.H = h * p; this.alloc();
  }
  alloc() {
    for (const t of this.all || []) t.dispose(); const W = Math.max(2, Math.round(this.W * this.scale)), H = Math.max(2, Math.round(this.H * this.scale)), O = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }, mk = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { ...O, ...o });
    const dt = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); this.main = mk(W, H, { depthBuffer: true, samples: Q.msaa, depthTexture: dt }); this.bl = []; for (let i = 0, a = W, b = H; i < 6; i++) { a /= 2; b /= 2; this.bl.push(mk(a, b)); } this.bu = this.bl.slice(0, 5).map(t => mk(t.width, t.height)); this.all = [this.main, ...this.bl, ...this.bu];
    const A = { type: THREE.UnsignedByteType }; if (Q.ao) { this.a1 = mk(W / 2, H / 2, A); this.a2 = mk(W / 2, H / 2, A); this.all.push(this.a1, this.a2); } if (Q.rays) { this.ry = mk(W / 4, H / 4); this.all.push(this.ry); } this.rw = W; this.rh = H;
  }
  setScale(s) { s = clamp(s, Q.minScale, 1); if (Math.abs(s - this.scale) < .04) return; this.scale = s; this.alloc(); }
  render(scene, cam, o) {
    const r = this.r; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam); let src = this.main.texture; const D = this.down, B = this.bl;
    B.forEach((t, i) => { D.u.t.value = src; const s = i ? B[i - 1] : this.main; D.u.px.value.set(1 / s.width, 1 / s.height); D.u.th.value = i ? 0 : 1.05 / o.exposure; D.render(r, t); src = t.texture; }); let hi = B[5]; for (let i = 4; i >= 0; i--) { const u = this.up.u; u.t.value = hi.texture; u.b.value = B[i].texture; u.px.value.set(1 / hi.width, 1 / hi.height); this.up.render(r, this.bu[i]); hi = this.bu[i]; }
    const c = this.comp.u; c.t.value = this.main.texture; c.tB.value = hi.texture; if (Q.ao) { const a = this.ao.u; a.tD.value = this.main.depthTexture; a.iP.value.copy(cam.projectionMatrixInverse); a.px.value.set(1 / this.rw, 1 / this.rh); a.uS.value = .5 * cam.projectionMatrix.elements[5]; this.ao.render(r, this.a1); this.blur.u.t.value = this.a1.texture; this.blur.u.px.value.set(2 / this.rw, 2 / this.rh); this.blur.render(r, this.a2); c.tA.value = this.a2.texture; c.uAO.value = .85; }
    if (Q.rays) { const p = new THREE.Vector3().copy(cam.position).addScaledVector(o.sunDir, 1000).project(cam), f = new THREE.Vector3(); cam.getWorldDirection(f); const k = clamp(f.dot(o.sunDir) * 1.6 - .25, 0, 1) * o.rays; if (k > .01 && o.sunDir.y > -.03) { const u = this.rays.u; u.tD.value = this.main.depthTexture; u.uC.value.set(p.x * .5 + .5, p.y * .5 + .5); u.uSc.value.copy(o.sunCol).multiplyScalar(.012 * k); this.rays.render(r, this.ry); c.tR.value = this.ry.texture; } else c.tR.value = this.nul; }
    c.uE.value = o.exposure; c.uSp.value = o.speed; c.uHurt.value = o.hurt; c.uFade.value = o.fade ?? 1; c.uRes.value.set(this.rw, this.rh); this.comp.render(r, null);
  }
}
