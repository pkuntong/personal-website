// HDR pipeline: multisampled scene, bloom pyramid, sun shafts, grade, grain.
import * as THREE from 'three';
import { MOB, SUN } from './core.js';
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const vs = `varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
const M = (fs, uni) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: `varying vec2 u;` + fs, uniforms: uni, depthTest: false, depthWrite: false });
export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.mesh = new THREE.Mesh(tri, null); this.mesh.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.mesh);
    const t = () => ({ value: null }), v2 = () => ({ value: new THREE.Vector2() }); this.lv = MOB ? 5 : 6;
    this.mD = M(`uniform sampler2D t;uniform vec2 px;uniform float first;void main(){vec3 a=texture2D(t,u+px*vec2(-1.,-1.)).rgb,b=texture2D(t,u+px*vec2(1.,-1.)).rgb,c=texture2D(t,u+px*vec2(-1.,1.)).rgb,d=texture2D(t,u+px).rgb,e=texture2D(t,u).rgb;
      if(first>.5){vec4 w=vec4(1./(1.+max(a.r,max(a.g,a.b))),1./(1.+max(b.r,max(b.g,b.b))),1./(1.+max(c.r,max(c.g,c.b))),1./(1.+max(d.r,max(d.g,d.b))));e=(a*w.x+b*w.y+c*w.z+d*w.w)/dot(w,vec4(1.));float l=max(e.r,max(e.g,e.b));e*=smoothstep(.75,2.2,l);gl_FragColor=vec4(min(e,vec3(24.)),1.);}
      else gl_FragColor=vec4((a+b+c+d)*.2+e*.2,1.);}`, { t: t(), px: v2(), first: { value: 0 } });
    this.mU = M(`uniform sampler2D t,b;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture2D(t,u+px*vec2(x,y)).rgb*w;}gl_FragColor=vec4(texture2D(b,u).rgb+c/16.*.92,1.);}`, { t: t(), b: t(), px: v2() });
    this.mR = M(`uniform sampler2D t,z;uniform vec2 s;uniform float on;void main(){vec3 c=vec3(0.);vec2 d=(s-u)/28.*.9;vec2 p=u+d*fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5);float w=1.;for(int i=0;i<28;i++){float k=step(.99995,texture2D(z,p).r);c+=min(texture2D(t,p).rgb,vec3(3.))*k*w*smoothstep(1.1,.0,distance(p,s));w*=.955;p+=d;}gl_FragColor=vec4(c/28.*on,1.);}`, { t: t(), z: t(), s: v2(), on: { value: 0 } });
    this.mF = M(`uniform sampler2D t,bl,ray;uniform vec2 px;uniform float time,hurt,flash,dead,fade,zoom,letter;
      vec3 aces(vec3 x){x*=.62;const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=A*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(B*x,0.,1.);}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 q=u-.5;float r2=dot(q,q);vec2 ca=q*r2*(.006+.02*hurt);vec3 c=vec3(texture2D(t,u-ca).r,texture2D(t,u).g,texture2D(t,u+ca).b);
       vec3 e=(texture2D(t,u+vec2(px.x,0.)).rgb+texture2D(t,u-vec2(px.x,0.)).rgb+texture2D(t,u+vec2(0.,px.y)).rgb+texture2D(t,u-vec2(0.,px.y)).rgb)*.25;c=max(c+(c-min(e,vec3(4.)))*.28,0.);
       c+=texture2D(bl,u).rgb*.085+texture2D(ray,u).rgb*vec3(1.,.72,.5)*.62;c+=flash*vec3(1.,.9,.8)*2.5;
       c=aces(c*1.62);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.10-.8*dead);c=mix(c,c*c*(3.-2.*c),.22);c=mix(c*vec3(.90,1.0,1.13)+vec3(.0,.004,.012),c*vec3(1.05,1.,.94),smoothstep(.1,.7,l));
       c*=1.-r2*(.85+.5*zoom);c=mix(c,vec3(.32,.02,.01)*(l+.25),smoothstep(.08,.55,r2+hurt*.18)*hurt*.85);
       c=pow(max(c,0.),vec3(1./2.2));c+=(h(u*vec2(917.,613.)+fract(time)*7.)-.5)*.035*(1.-l*.6);c*=fade;c*=step(letter,u.y)*step(u.y,1.-letter);gl_FragColor=vec4(c,1.);}`,
      { t: t(), bl: t(), ray: t(), px: v2(), time: { value: 0 }, hurt: { value: 0 }, flash: { value: 0 }, dead: { value: 0 }, fade: { value: 1 }, zoom: { value: 0 }, letter: { value: 0 } });
  }
  size(w, h) {
    this.w = w; this.h = h; const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; for (const k of ['main', 'ray']) this[k]?.dispose(); this.d?.forEach(x => x.dispose()); this.up?.forEach(x => x.dispose());
    this.main = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: MOB ? 2 : 4 }); this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.d = []; this.up = []; let a = w, b = h;
    for (let i = 0; i < this.lv; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.d.push(new THREE.WebGLRenderTarget(a, b, o)); this.up.push(new THREE.WebGLRenderTarget(a, b, o)); }
    this.ray = new THREE.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), o);
  }
  q(m, target) { this.mesh.material = m; this.r.setRenderTarget(target); this.r.render(this.sc, this.cam); }
  render(scene, cam) {
    const r = this.r; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam); let src = this.main;
    const s = SUN.clone().multiplyScalar(1000).add(cam.position).project(cam), f = cam.getWorldDirection(new THREE.Vector3()).dot(SUN); this.mR.uniforms.s.value.set(s.x * .5 + .5, s.y * .5 + .5); this.mR.uniforms.on.value = Math.max(0, f) ** 2; this.mR.uniforms.t.value = src.texture; this.mR.uniforms.z.value = src.depthTexture; this.q(this.mR, this.ray);
    for (let i = 0; i < this.lv; i++) { const d = this.d[i]; this.mD.uniforms.t.value = src.texture; this.mD.uniforms.px.value.set(1 / src.width, 1 / src.height); this.mD.uniforms.first.value = i ? 0 : 1; this.q(this.mD, d); src = d; }
    let up = this.d[this.lv - 1]; for (let i = this.lv - 2; i >= 0; i--) { this.mU.uniforms.t.value = up.texture; this.mU.uniforms.b.value = this.d[i].texture; this.mU.uniforms.px.value.set(1 / up.width, 1 / up.height); this.q(this.mU, this.up[i]); up = this.up[i]; }
    const u = this.mF.uniforms; u.t.value = this.main.texture; u.bl.value = up.texture; u.ray.value = this.ray.texture; u.px.value.set(1 / this.w, 1 / this.h); this.q(this.mF, null);
  }
}
