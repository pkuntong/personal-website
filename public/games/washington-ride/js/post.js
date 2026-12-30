// The picture after the scene is drawn: contact shadow (ambient occlusion), glow, tone and grade.
import { THREE, scene } from './core.js';
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const cam = new THREE.Camera(), mesh = new THREE.Mesh(tri, null), sc = new THREE.Scene(); mesh.frustumCulled = false; sc.add(mesh);
const VS = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (fragmentShader, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false, ...o });
const LINZ = 'float lz(float d){ return uN*uF/(uF-d*(uF-uN)); }\n';
// how much sky each point can see, from the depth picture alone
const ao = pass(`varying vec2 vUv; uniform highp sampler2D tD; uniform vec2 uPx,uT; uniform float uN,uF,uR;
${LINZ}
vec3 vp(vec2 u){ vec2 sz=vec2(textureSize(tD,0)); u=(floor(u*sz+.01)+.5)/sz; float z=lz(texture2D(tD,u).x); return vec3((u*2.-1.)*uT*z,-z); }
float ig(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){ float d0=texture2D(tD,vUv).x; vec3 p=vp(vUv); float z=-p.z; if(d0>=1.||z>170.){ gl_FragColor=vec4(1.); return; }
 vec3 a=vp(vUv+vec2(uPx.x,0.))-p,b=p-vp(vUv-vec2(uPx.x,0.)),c=vp(vUv+vec2(0.,uPx.y))-p,d=p-vp(vUv-vec2(0.,uPx.y)); vec3 dx=abs(a.z)<abs(b.z)?a:b,dy=abs(c.z)<abs(d.z)?c:d; vec3 n=normalize(cross(dx,dy));
 float sum=0.,ang=ig(gl_FragCoord.xy)*6.2832; float R=uR*(1.+z*.018); float pr=min(R/(uT.y*2.*z),.16); const int N=14;
 for(int i=0;i<N;i++){ float t=(float(i)+.5+.4*ig(gl_FragCoord.yx+3.))/float(N); float r=pr*t*t+uPx.y*1.5; ang+=2.399963; vec2 o=vec2(cos(ang)*uT.y/uT.x,sin(ang))*r; vec3 v=vp(vUv+o)-p; float l2=dot(v,v); float h=max(0.,dot(v,n)-.012*z*.12-.015)/(sqrt(l2)+.02); sum+=h*smoothstep(R*R*1.6,R*R*.15,l2); }
 float o=clamp(1.-sum/float(N)*2.3,0.,1.); o=o*o*(1.6-.6*o); gl_FragColor=vec4(mix(o,1.,smoothstep(80.,165.,z)),0.,0.,1.); }`, { tD: null, uPx: new THREE.Vector2(), uT: new THREE.Vector2(), uN: .45, uF: 3e4, uR: 1.5 });
const blur = pass(`varying vec2 vUv; uniform sampler2D tA; uniform highp sampler2D tD; uniform vec2 uDir; uniform float uN,uF;
${LINZ}
void main(){ float z0=lz(texture2D(tD,vUv).x),s=texture2D(tA,vUv).r*.2,w=.2; for(int i=1;i<=4;i++) for(int k=-1;k<=1;k+=2){ vec2 u=vUv+uDir*float(i*k); float z=lz(texture2D(tD,u).x); float q=(.18-.03*float(i))*max(0.,1.-abs(z-z0)/(.04*z0+.05)); s+=texture2D(tA,u).r*q; w+=q; } gl_FragColor=vec4(s/w,0.,0.,1.); }`, { tA: null, tD: null, uDir: new THREE.Vector2(), uN: .45, uF: 3e4 });
const bright = pass(`varying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx; uniform float uE; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i&1,i>>1)*2.-1.; vec3 q=min(texture2D(tC,vUv+o*uPx).rgb,vec3(24.)); c+=q/(1.+max(q.r,max(q.g,q.b))*.25); } c*=.25*uE; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.95,2.4,l),1.); }`, { tC: null, uPx: new THREE.Vector2(), uE: 1 });
const soft = pass(`varying vec2 vUv; uniform sampler2D tC; uniform vec2 uDir; void main(){ vec3 c=texture2D(tC,vUv).rgb*.227; c+=(texture2D(tC,vUv+uDir*1.385).rgb+texture2D(tC,vUv-uDir*1.385).rgb)*.316; c+=(texture2D(tC,vUv+uDir*3.23).rgb+texture2D(tC,vUv-uDir*3.23).rgb)*.0703; gl_FragColor=vec4(c,1.); }`, { tC: null, uDir: new THREE.Vector2() });
const last = pass(`varying vec2 vUv; uniform sampler2D tC,tA,tK,tB,tB2; uniform float uK,uE,uAo; uniform vec2 uPx;
void main(){ vec3 c=texture2D(tC,vUv).rgb; float a=texture2D(tA,vUv).r; float l=dot(c,vec3(.25,.6,.15)); a=mix(a,1.,clamp(l*.16*uE,0.,.45)); c*=mix(vec3(1.),pow(vec3(a),vec3(1.,1.06,1.12)),uAo);
 if(uK>.5){ vec4 k=texture2D(tK,vUv); c=c*(1.-k.a)+k.rgb; }
 c+=(texture2D(tB,vUv).rgb*.10+texture2D(tB2,vUv).rgb*.09)/uE; vec2 q=vUv-.5; c*=1.-.30*dot(q,q)*1.4;
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`, { tC: null, tA: null, tK: null, tB: null, tB2: null, uK: 0, uE: 1, uAo: 1, uPx: new THREE.Vector2() }, { toneMapped: true });
export const Post = {
  on: false, w: 0, h: 0, main: null,
  set(on) { this.on = on; if (!on) this.free(); },
  free() { for (const k of ['main', 'cock', 'a', 'b', 'b1', 'b2', 'c1', 'c2']) { this[k]?.depthTexture?.dispose(); this[k]?.dispose(); this[k] = null; } this.w = 0; },
  size(r) {
    const s = r.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(2, s.x), h = Math.max(2, s.y); if (w === this.w && h === this.h && this.main) return; this.free(); this.w = w; this.h = h; const H = { type: THREE.HalfFloatType, samples: 4 };
    this.main = new THREE.WebGLRenderTarget(w, h, H); this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType); this.main.depthTexture.minFilter = this.main.depthTexture.magFilter = THREE.NearestFilter; this.cock = new THREE.WebGLRenderTarget(w, h, H); const h2 = [w, h].map(v => Math.ceil(v / 2)), o = { depthBuffer: false }, B = { type: THREE.HalfFloatType, depthBuffer: false };
    this.a = new THREE.WebGLRenderTarget(...h2, o); this.b = new THREE.WebGLRenderTarget(...h2, o); this.b1 = new THREE.WebGLRenderTarget(Math.ceil(w / 4), Math.ceil(h / 4), B); this.b2 = this.b1.clone(); this.c1 = new THREE.WebGLRenderTarget(Math.ceil(w / 16), Math.ceil(h / 16), B); this.c2 = this.c1.clone();
  },
  run(r, m, t) { mesh.material = m; r.setRenderTarget(t); r.render(sc, cam); },
  // scene in this.main (and, over the handlebars, the bike in this.cock) -> screen
  finish(r, camera, cock) {
    const au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.autoClear = true; const D = this.main.depthTexture, A = ao.uniforms, n = camera.near, f = camera.far, ty = Math.tan(camera.fov * Math.PI / 360);
    A.tD.value = D; A.uPx.value.set(1 / this.a.width, 1 / this.a.height); A.uT.value.set(ty * camera.aspect, ty); A.uN.value = n; A.uF.value = f; this.run(r, ao, this.a);
    const b = blur.uniforms; b.tD.value = D; b.uN.value = n; b.uF.value = f; b.tA.value = this.a.texture; b.uDir.value.set(1 / this.a.width, 0); this.run(r, blur, this.b); b.tA.value = this.b.texture; b.uDir.value.set(0, 1 / this.a.height); this.run(r, blur, this.a);
    const E = r.toneMappingExposure; bright.uniforms.tC.value = this.main.texture; bright.uniforms.uE.value = E; bright.uniforms.uPx.value.set(1 / this.w, 1 / this.h); this.run(r, bright, this.b1); const s = soft.uniforms, go = (x, y, k = 1) => { s.tC.value = x.texture; s.uDir.value.set(k / x.width, 0); this.run(r, soft, y); s.tC.value = y.texture; s.uDir.value.set(0, k / x.height); this.run(r, soft, x); }; go(this.b1, this.b2);
    s.tC.value = this.b1.texture; s.uDir.value.set(1 / this.b1.width, 1 / this.b1.height); this.run(r, soft, this.c1); go(this.c1, this.c2); go(this.c1, this.c2, 1.6);
    const L = last.uniforms; L.tC.value = this.main.texture; L.tA.value = this.a.texture; L.tK.value = this.cock.texture; L.uK.value = cock ? 1 : 0; L.tB.value = this.b1.texture; L.tB2.value = this.c1.texture; L.uE.value = E; if (window.__dbg === 'ao') { L.tC.value = L.tB.value = L.tB2.value = this.a.texture; L.uK.value = 0; } this.run(r, last, null); r.shadowMap.autoUpdate = au;
  }
};
