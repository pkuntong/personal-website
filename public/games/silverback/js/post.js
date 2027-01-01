// HDR pipeline: multisampled scene, contact shading, bloom pyramid, sun shafts, filmic grade.
import * as THREE from 'three';
import { MOB, SUN } from './core.js';
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const M = (fs, u) => new THREE.ShaderMaterial({ vertexShader: 'varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;' + fs, uniforms: u, depthTest: false, depthWrite: false }), t = () => ({ value: null }), v2 = () => ({ value: new THREE.Vector2() });
export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.mesh = new THREE.Mesh(tri, null); this.mesh.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.mesh); this.lv = MOB ? 5 : 6; this.ao = !MOB;
    this.mA = M(`uniform sampler2D z;uniform vec2 px,nf;uniform float tf,asp;float lin(float d){return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}
      vec3 P(vec2 q){float d=lin(texture2D(z,q).r);return vec3((q*2.-1.)*vec2(tf*asp,tf)*d,-d);}
      void main(){vec3 p=P(u);if(-p.z>45.){gl_FragColor=vec4(1.);return;}vec3 a=P(u+vec2(px.x,0.))-p,b=p-P(u-vec2(px.x,0.)),c=P(u+vec2(0.,px.y))-p,d=p-P(u-vec2(0.,px.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
      float h=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))),o=0.,R=.55;for(int i=0;i<12;i++){float f=(float(i)+h)/12.,an=(float(i)+h)*2.4;vec2 q=u+vec2(cos(an),sin(an)*asp)*f*R/(-p.z*tf*asp*2.);vec3 v=P(q)-p;float l=length(v);o+=max(0.,dot(v,n)/(l+1e-3)-.12)*smoothstep(R*1.6,0.,l);}gl_FragColor=vec4(pow(clamp(1.-o/12.*2.3,0.,1.),1.25));}`, { z: t(), px: v2(), nf: v2(), tf: { value: 1 }, asp: { value: 1 } });
    this.mB = M(`uniform sampler2D t,z;uniform vec2 px;void main(){float c=0.,w=0.,d0=texture2D(z,u).r;for(int x=-2;x<=1;x++)for(int y=-2;y<=1;y++){vec2 q=u+px*(vec2(x,y)+.5);float k=exp(-abs(texture2D(z,q).r-d0)*6000.*(1.-d0)*40.)+.001;c+=texture2D(t,q).r*k;w+=k;}gl_FragColor=vec4(c/w);}`, { t: t(), z: t(), px: v2() });
    this.mD = M(`uniform sampler2D t;uniform vec2 px;uniform float first;void main(){vec3 a=texture2D(t,u+px*vec2(-1.,-1.)).rgb,b=texture2D(t,u+px*vec2(1.,-1.)).rgb,c=texture2D(t,u+px*vec2(-1.,1.)).rgb,d=texture2D(t,u+px).rgb,e=texture2D(t,u).rgb;
      if(first>.5){vec4 w=1./(1.+vec4(max(a.r,max(a.g,a.b)),max(b.r,max(b.g,b.b)),max(c.r,max(c.g,c.b)),max(d.r,max(d.g,d.b))));e=(a*w.x+b*w.y+c*w.z+d*w.w)/dot(w,vec4(1.));float l=max(e.r,max(e.g,e.b));e*=smoothstep(.9,2.8,l);gl_FragColor=vec4(min(e,vec3(20.)),1.);}else gl_FragColor=vec4((a+b+c+d)*.2+e*.2,1.);}`, { t: t(), px: v2(), first: { value: 0 } });
    this.mU = M(`uniform sampler2D t,b;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture2D(t,u+px*vec2(x,y)).rgb*w;}gl_FragColor=vec4(texture2D(b,u).rgb+c/16.*.92,1.);}`, { t: t(), b: t(), px: v2() });
    this.mR = M(`uniform sampler2D t,z;uniform vec2 s;uniform float on;void main(){vec3 c=vec3(0.);vec2 d=(s-u)/26.*.92;vec2 p=u+d*fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5);float w=1.;for(int i=0;i<26;i++){float k=step(.9985,texture2D(z,p).r);c+=min(texture2D(t,p).rgb,vec3(4.))*k*w*smoothstep(1.2,.0,distance(p,s));w*=.95;p+=d;}gl_FragColor=vec4(c/26.*on,1.);}`, { t: t(), z: t(), s: v2(), on: { value: 0 } });
    this.mF = M(`uniform sampler2D t,bl,ray,ao;uniform vec2 px;uniform float time,hurt,flash,dead,fade,rage,kick,aoOn,low;
      vec3 aces(vec3 x){x*=.60;const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=A*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(B*x,0.,1.);}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 q=u-.5;float r2=dot(q,q);vec2 ca=q*r2*(.005+.03*kick+.014*hurt);vec3 c;
       if(kick>.02){c=vec3(0.);for(int i=0;i<6;i++){vec2 o=q*(float(i)/6.)*kick*.085*smoothstep(.02,.3,r2);c+=vec3(texture2D(t,u-ca-o).r,texture2D(t,u-o).g,texture2D(t,u+ca-o).b);}c/=6.;}else c=vec3(texture2D(t,u-ca).r,texture2D(t,u).g,texture2D(t,u+ca).b);
       vec3 e=(texture2D(t,u+vec2(px.x,0.)).rgb+texture2D(t,u-vec2(px.x,0.)).rgb+texture2D(t,u+vec2(0.,px.y)).rgb+texture2D(t,u-vec2(0.,px.y)).rgb)*.25;c=max(c+(c-min(e,vec3(4.)))*.22*(1.-kick),0.);
       if(aoOn>.5){float a=texture2D(ao,u).r;float l=dot(c,vec3(.33));c*=mix(a,1.,smoothstep(.5,2.5,l));}
       c+=texture2D(bl,u).rgb*.075+texture2D(ray,u).rgb*vec3(1.,.74,.46)*.26;c+=flash*vec3(1.,.9,.75)*1.4;
       c=aces(c*1.95);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.10-.82*dead-.25*low);c=mix(c,c*c*(3.-2.*c),.25);c=mix(c*vec3(.90,1.0,1.10)+vec3(0.,.004,.010),c*vec3(1.05,1.,.93),smoothstep(.06,.65,l));
       c=mix(c,c*vec3(1.22,.84,.66),rage*.55*smoothstep(.03,.42,r2)+rage*.10);c*=1.-r2*(.46+.5*low);float pul=.75+.25*sin(time*6.);c=mix(c,vec3(.34,.02,.01)*(l+.22),smoothstep(.10,.56,r2+hurt*.16)*clamp(hurt+low*.45*pul,0.,1.)*.85);
       c=pow(max(c,0.),vec3(1./2.2));c+=(h(u*vec2(917.,613.)+fract(time)*7.)-.5)*.032*(1.-l*.6);gl_FragColor=vec4(c*fade,1.);}`,
      { t: t(), bl: t(), ray: t(), ao: t(), px: v2(), time: { value: 0 }, hurt: { value: 0 }, flash: { value: 0 }, dead: { value: 0 }, fade: { value: 1 }, rage: { value: 0 }, kick: { value: 0 }, aoOn: { value: 0 }, low: { value: 0 } });
  }
  size(w, h) {
    this.w = w; this.h = h; const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; for (const k of ['main', 'ray', 'a1', 'a2']) this[k]?.dispose(); this.d?.forEach(x => x.dispose()); this.up?.forEach(x => x.dispose());
    this.main = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: MOB ? 2 : 4 }); this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.d = []; this.up = []; let a = w, b = h;
    for (let i = 0; i < this.lv; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.d.push(new THREE.WebGLRenderTarget(a, b, o)); this.up.push(new THREE.WebGLRenderTarget(a, b, o)); }
    this.ray = new THREE.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), o); const ob = { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; if (this.ao) { this.a1 = new THREE.WebGLRenderTarget(w >> 1, h >> 1, ob); this.a2 = new THREE.WebGLRenderTarget(w >> 1, h >> 1, ob); }
  }
  q(m, rt) { this.mesh.material = m; this.r.setRenderTarget(rt); this.r.render(this.sc, this.cam); }
  render(scene, cam) {
    const r = this.r; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = !MOB || (this.odd = !this.odd); r.setRenderTarget(this.main); r.clear(); r.render(scene, cam); let src = this.main; const z = this.main.depthTexture;
    if (this.ao) { const u = this.mA.uniforms; u.z.value = z; u.px.value.set(1 / this.w, 1 / this.h); u.nf.value.set(cam.near, cam.far); u.tf.value = Math.tan(cam.fov * Math.PI / 360); u.asp.value = cam.aspect; this.q(this.mA, this.a1); this.mB.uniforms.t.value = this.a1.texture; this.mB.uniforms.z.value = z; this.mB.uniforms.px.value.set(2 / this.w, 2 / this.h); this.q(this.mB, this.a2); }
    const s = SUN.clone().multiplyScalar(1000).add(cam.position).project(cam), f = cam.getWorldDirection(new THREE.Vector3()).dot(SUN); this.mR.uniforms.s.value.set(s.x * .5 + .5, s.y * .5 + .5); this.mR.uniforms.on.value = Math.max(0, f) ** 2; this.mR.uniforms.t.value = src.texture; this.mR.uniforms.z.value = z; this.q(this.mR, this.ray);
    for (let i = 0; i < this.lv; i++) { const d = this.d[i]; this.mD.uniforms.t.value = src.texture; this.mD.uniforms.px.value.set(1 / src.width, 1 / src.height); this.mD.uniforms.first.value = i ? 0 : 1; this.q(this.mD, d); src = d; }
    let up = this.d[this.lv - 1]; for (let i = this.lv - 2; i >= 0; i--) { this.mU.uniforms.t.value = up.texture; this.mU.uniforms.b.value = this.d[i].texture; this.mU.uniforms.px.value.set(1 / up.width, 1 / up.height); this.q(this.mU, this.up[i]); up = this.up[i]; }
    const u = this.mF.uniforms; u.t.value = this.main.texture; u.bl.value = up.texture; u.ray.value = this.ray.texture; u.aoOn.value = this.ao ? 1 : 0; u.ao.value = this.ao ? this.a2.texture : null; u.px.value.set(1 / this.w, 1 / this.h); this.q(this.mF, null);
  }
}
