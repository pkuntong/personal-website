import * as THREE from 'three';
import { h1, n1, n2, sm, rng, clamp, mix } from './util.js';
import { row, Hr, H, cx, rx, wv, WALL, getSeed, baseline, GRADE, feature, SLOT } from './track.js';
import * as TX from './textures.js';
import { arch, node, root, PITCH, DROP } from './city.js';

export const SUN = new THREE.Vector3(-.66, .70, .28).normalize();
// ---------- shared haze: every solid surface also stores its distance in alpha, which drives the motion blur ----------
export const HAZE = `
vec3 haze(vec3 c,float dist,float ry){float f=1.-exp(-max(dist-60.,0.)*.00030);vec3 h=mix(vec3(.085,.185,.33),vec3(.23,.43,.74),smoothstep(-.55,.10,ry));return mix(c,h,f*.96);}`;
THREE.ShaderChunk.fog_pars_vertex = `
#ifdef USE_FOG
varying vec3 vFogP;
#endif
`;
THREE.ShaderChunk.fog_vertex = `
#ifdef USE_FOG
vFogP=mvPosition.xyz;
#endif
`;
THREE.ShaderChunk.fog_pars_fragment = `
#ifdef USE_FOG
varying vec3 vFogP;` + HAZE + `
#endif
`;
THREE.ShaderChunk.fog_fragment = `
#ifdef USE_FOG
{float fd=length(vFogP);float ry=dot(vFogP/fd,(viewMatrix*vec4(0.,1.,0.,0.)).xyz);gl_FragColor.rgb=haze(gl_FragColor.rgb,fd,ry);gl_FragColor.a=fd;}
#endif
`;
const HV = `varying vec3 vWp;`, HF = `varying vec3 vWp;` + HAZE + `
vec3 hz2(vec3 c,float d,float ry,float k){return mix(c,mix(vec3(.075,.17,.30),vec3(.23,.43,.74),smoothstep(-.40,.03,ry)),(1.-exp(-d*k))*.97);}
vec4 out4(vec3 c){vec3 r=vWp-cameraPosition;float d=length(r);return vec4(haze(c,d,r.y/d),d);}`;
const inst = (geo, mat, n, cast = false) => { const m = new THREE.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.castShadow = cast; return m; };
// only what stands close to the rider is drawn a second time for shadows
const near = m => { m.near = 0; m.onBeforeShadow = () => { m.full = m.count; m.count = Math.min(m.count, m.near); }; m.onAfterShadow = () => { m.count = m.full; }; return m; };
const IW = { morphTargetInfluences: [] }, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), SC = new THREE.Vector3(), AX = new THREE.Vector3(), AY = new THREE.Vector3(), AZ = new THREE.Vector3();

export const CH = 120, NR = 80, AHEAD = 7;
const US = (() => { const h = [0]; let u = 0; while (u < 300) { u += u < 3.4 ? .42 : u < 7 ? .8 : u < 30 ? 1.5 : u < 70 ? 4.2 : u * .24; h.push(u); } return [...h.slice(1).reverse().map(x => -x), ...h]; })(), NC = US.length;

export class World {
  constructor(scene, models) {
    this.scene = scene; const nt = this.nt = TX.noiseTex();
    scene.fog = new THREE.Fog(0x88aadd, 1, 2);
    this.A = models; this.bend = { value: new THREE.Vector2(0, .00075) }; this.terrain(nt); this.greens(nt); this.city(); this.far(nt); this.props(models); this.cliffs(); this.dustInit();
  }
  // ---------- ridge ----------
  terrain(nt) {
    const mat = this.tMat = new THREE.MeshLambertMaterial(), X = this.A.tex, U = { gT: { value: X.grass }, dT: { value: X.dirt }, rT: { value: X.rock }, dN: { value: X.dirt_n }, rN: { value: X.rock_n }, nT: { value: nt }, bd: this.bend };
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aT;uniform vec2 bd;varying vec4 vT;varying vec3 vWp;varying vec3 vWn;`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvT=aT;vWp=position;vWn=normal;{float b=max(-position.z-bd.x-230.,0.);transformed.y-=b*b*bd.y;}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D gT,dT,rT,dN,rN,nT;varying vec4 vT;varying vec3 vWp;varying vec3 vWn;vec3 gN;float gC;`).replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(gN,0.)).xyz);').replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directDiffuse*=gC;').replace('#include <map_fragment>', `
      vec3 N0=normalize(vWn);float cd=distance(vWp,cameraPosition);vec2 xz=vWp.xz;
      vec4 na=texture2D(nT,xz*.0061),nb=texture2D(nT,xz*.037),nc=texture2D(nT,xz*.19);
      // turf: real blades baked from Blender, broken up at three scales
      vec3 gr=mix(texture2D(gT,xz*.3125).rgb,texture2D(gT,mat2(.8,.6,-.6,.8)*xz*.083).rgb,smoothstep(5.,38.,cd)*.55+.15);
      gr*=mix(vec3(.74,.84,.70),vec3(1.32,1.20,1.02),smoothstep(.32,.68,na.r*.6+nb.g*.4));gr=mix(gr,gr*vec3(1.42,1.16,.86),smoothstep(.54,.72,nb.r)*.5);gr*=vec3(1.42,1.18,1.95);
      float a=abs(vT.x),ne=texture2D(nT,xz*.83).r-.5,edge=(nb.r-.5)*1.7+(nc.r-.5)*1.5+ne*.75;
      vec2 du=xz*vec2(.34,.15);vec3 di=mix(texture2D(dT,xz*.2778).rgb,texture2D(dT,du).rgb,smoothstep(vT.y+.2,vT.y*.4,a)*.8)*mix(.86,1.14,nb.g);di=mix(di,texture2D(dT,xz*vec2(.09,.04)).rgb,.35);di=mix(vec3(dot(di,vec3(.3333)))*vec3(1.22,1.,.78),di,.72);
      di*=vec3(.90,.75,.66)*mix(.78,1.16,smoothstep(vT.y+.45,vT.y*.25,a+ne*.25));
      float t=smoothstep(vT.y+.16,vT.y-.12,a+edge*.36);
      float t0=t;float scat=vT.z*smoothstep(4.6,.8,a)*smoothstep(.50,.60,nc.r*.6+nb.b*.2+nb.r*.25);
      float worn=smoothstep(vT.y+1.5,vT.y,a)*smoothstep(.52,.68,nc.g)*.45;t=max(t,max(scat,worn));
      // limestone, projected from three sides; only worked out where rock can show
      vec3 rk=vec3(0.),rn=vec3(0.);float rm=max(smoothstep(.72,.56,N0.y+(nb.r-.5)*.34+(nc.r-.5)*.24),smoothstep(.3,.8,-vT.w)*smoothstep(.93,.8,N0.y+(nb.r-.5)*.3));
      vec3 px=dFdx(vWp),py=dFdy(vWp);
      if(rm>.004){
      #define TG(T,A,K,O) textureGrad(T,vWp.A*vec2(K,-(K))+O,px.A*vec2(K,-(K)),py.A*vec2(K,-(K)))
      vec3 w=pow(abs(N0),vec3(5.));w/=w.x+w.y+w.z;
      rk=TG(rT,zy,.085,0.).rgb*w.x+TG(rT,xy,.085,0.).rgb*w.z+TG(rT,xz,.085,0.).rgb*w.y;
      vec3 rk2=TG(rT,zy,.021,.3).rgb*w.x+TG(rT,xy,.021,.3).rgb*w.z+TG(rT,xz,.021,0.).rgb*w.y;
      rk=rk*mix(vec3(1.),rk2*2.3,.6)*mix(vec3(.88,.85,.80),vec3(1.12),na.g)*1.12;
      vec3 r1=TG(rN,zy,.085,0.).xyz*2.-1.,r2=TG(rN,xy,.085,0.).xyz*2.-1.,r3=TG(rN,xz,.085,0.).xyz*2.-1.;
      rn=vec3(0.,r1.y,r1.x)*w.x+vec3(r2.x,r2.y,0.)*w.z+vec3(r3.x,0.,r3.y)*w.y;
      rm*=(1.-smoothstep(.54,.70,nc.g+rn.y*.10)*smoothstep(.34,.66,N0.y)*.85)*smoothstep(5.,9.5,a+nb.r*2.);}
      vec3 dn=texture2D(dN,du).xyz*2.-1.;float dk=t*(1.-rm)*smoothstep(45.,8.,cd);
      vec3 col=mix(gr,rk,rm);col=mix(col,di,t*(1.-rm));col*=mix(1.,.40,max(vT.w,0.));
      // soft lip where turf meets trail
      float lip=smoothstep(.0,.5,t0)*smoothstep(1.,.5,t0),lp2=smoothstep(.0,.5,t)*smoothstep(1.,.5,t);col=mix(col,di*vec3(.42,.36,.32),max(lip*.62*step(.001,vT.y),lp2*.22));
      gN=normalize(N0+rn*rm*.95+vec3(dn.x,0.,-dn.y)*dk*.45-vec3(sign(vT.x)*lip*(1.-rm)*.14*smoothstep(60.,20.,cd),0.,0.)+vec3(nc.r-.5,0.,nc.g-.5)*(1.-rm)*(1.-t)*.55);
      gC=1.-.55*smoothstep(.56,.70,texture2D(nT,xz*.0017+.13).r);
      diffuseColor.rgb=col;`);
    };
    const n = NR * (NC - 1) * 6, ix = new Uint16Array(n); let o = 0;
    for (let r = 0; r < NR; r++) for (let c = 0; c < NC - 1; c++) { const a = r * NC + c, b = a + NC; ix[o++] = a; ix[o++] = a + 1; ix[o++] = b; ix[o++] = a + 1; ix[o++] = b + 1; ix[o++] = b; }
    const index = new THREE.BufferAttribute(ix, 1); this.chunks = [];
    for (let i = 0; i < AHEAD + 2; i++) {
      const g = new THREE.BufferGeometry(), V = (NR + 1) * NC; g.setIndex(index);
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(V * 3), 3)); g.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(V * 4), 4));
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.visible = false; m.frustumCulled = false; this.scene.add(m);
      this.chunks.push({ m, k: -99, at: 0, hs: new Float32Array((NR + 3) * NC), xs: new Float32Array(NR + 3) });
    }
  }
  forest(d, u, q) { const s = u < 0 ? 0 : 1, a = Math.abs(u), c = q['c' + s], w = q['w' + s] - (s ? q.wv : -q.wv); return (sm(.25, .55, n1(d / 95, 300 + s) + .22 - c * .3) * sm(w + 1, w + 9, a) + c * sm(w + 20, w + 34, a) * .9) * (1 - sm(230, 290, a)); }
  cliffs() { // limestone modelled in Blender, set along every drop and beside the trail
    const X = this.A.tex, m = new THREE.MeshLambertMaterial({ vertexColors: true }), U = { rT: { value: X.rock }, rN: { value: X.rock_n }, gT: { value: X.grass }, nT: { value: this.nt }, bd: this.bend };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 bd;varying vec3 vWp;varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(instanceMatrix*vec4(position,1.)).xyz;vWn=normalize(mat3(instanceMatrix)*normal);{float b=max(-vWp.z-bd.x-230.,0.);transformed.y-=b*b*bd.y/length(instanceMatrix[1].xyz);}');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D gT,rT,rN,nT;varying vec3 vWp;varying vec3 vWn;vec3 gN;').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);').replace('#include <map_fragment>', `
      vec3 N0=normalize(vWn),w=pow(abs(N0),vec3(4.));w/=w.x+w.y+w.z;vec4 na=texture2D(nT,vWp.xz*.0061+vWp.y*.011),nb=texture2D(nT,vWp.xz*.05+vWp.y*.04);
      vec3 rk=texture2D(rT,vWp.zy*vec2(.12,-.12)).rgb*w.x+texture2D(rT,vWp.xy*vec2(.12,-.12)).rgb*w.z+texture2D(rT,vWp.xz*.12).rgb*w.y,r2=texture2D(rT,vWp.zy*vec2(.031,-.031)+.3).rgb*w.x+texture2D(rT,vWp.xy*vec2(.031,-.031)+.3).rgb*w.z+texture2D(rT,vWp.xz*.031).rgb*w.y;
      rk=mix(vec3(.30,.27,.22),rk,.78)*mix(vec3(1.),r2*2.4,.5);rk*=mix(vec3(1.10,.90,.68),vec3(1.20,1.13,1.02),smoothstep(.35,.65,na.r));
      float st=texture2D(nT,vec2(vWp.x*.09+vWp.z*.09,vWp.y*.008)).g;rk*=1.-.38*smoothstep(.52,.72,st)*(1.-abs(N0.y));
      vec3 n1=texture2D(rN,vWp.zy*vec2(.12,-.12)).xyz*2.-1.,n2=texture2D(rN,vWp.xy*vec2(.12,-.12)).xyz*2.-1.,n3=texture2D(rN,vWp.xz*.12).xyz*2.-1.;gN=normalize(N0+(vec3(0.,n1.y,n1.x)*w.x+vec3(n2.x,n2.y,0.)*w.z+vec3(n3.x,0.,n3.y)*w.y)*.8);
      vec3 gr=texture2D(gT,vWp.xz*.3125).rgb*vec3(1.05,.92,1.2)*mix(.7,1.1,nb.g);vec4 nf=texture2D(nT,vWp.xz*.31+vWp.y*.13);float gm=smoothstep(.62,.95,N0.y)*smoothstep(.44,.60,nf.r*.6+nb.g*.4);rk=mix(vec3(dot(rk,vec3(.3333))),rk,.72);diffuseColor.rgb=mix(rk*1.08,gr*1.0,gm);`); };
    { const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=vec3(1.42,1.30,1.22);'); }; }
    this.cliffM = this.A.cliffs.map(g => { const o = inst(g, m, 30, true); o.frustumCulled = false; o.receiveShadow = true; near(o); this.scene.add(o); return o; });
  }
  buildRows(c, budget) {
    const A = c.m.geometry.attributes, p = A.position.array, nn = A.normal.array, t = A.aT.array, d0 = c.k * CH, st = CH / NR;
    while (c.at < NR + 3 && budget-- > 0) { const r = c.at++, q = row(d0 + (r - 1) * st); c.xs[r] = q.cx; for (let i = 0; i < NC; i++) c.hs[r * NC + i] = Hr(q, US[i]); (c.q ||= [])[r] = q; }
    if (c.at < NR + 3) return false;
    let o = 0, w = 0; const hs = c.hs;
    for (let r = 0; r <= NR; r++) { const R = r + 1, d = d0 + r * st, q = c.q[R];
      for (let i = 0; i < NC; i++) {
        const y = hs[R * NC + i], iL = i ? i - 1 : i, iR = i < NC - 1 ? i + 1 : i, du = US[iR] - US[iL], dh = hs[R * NC + iR] - hs[R * NC + iL], dx = c.xs[R + 1] - c.xs[R - 1], dv = hs[(R + 1) * NC + i] - hs[(R - 1) * NC + i], dz = -2 * st;
        // tangent u=(du,dh,0), tangent d=(dx,dv,dz)
        let nx = dh * dz, ny = -du * dz, nz = du * dv - dh * dx; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        p[o] = c.xs[R] + US[i]; p[o + 1] = y; p[o + 2] = -d; nn[o] = nx; nn[o + 1] = ny; nn[o + 2] = nz; o += 3;
        t[w] = US[i] * q.cs; t[w + 1] = q.tw; t[w + 2] = q.gr; t[w + 3] = q[US[i] + q.wv < 0 ? 'a0' : 'a1'] > .3 && Math.abs(US[i] + q.wv) > q[US[i] + q.wv < 0 ? 'w0' : 'w1'] + .6 ? -1 : this.forest(d, US[i], q) * .8; w += 4;
      } }
    A.position.needsUpdate = A.normal.needsUpdate = A.aT.needsUpdate = true; c.m.geometry.computeBoundingSphere(); c.m.visible = true; this.plant(c); return true;
  }
  // ---------- trees, grass, flowers ----------
  greens(nt) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.treeQuad = g;
    const S = this.A.trees; this.treeMat = new THREE.ShaderMaterial({ uniforms: { t: { value: this.A.tex.trees }, bd: this.bend, S: { value: S.map(s => new THREE.Vector2(s[0], s[1])) } }, side: 2,
      vertexShader: `attribute vec4 aP;attribute vec3 aS;uniform vec2 bd;uniform vec2 S[8];varying vec2 vU;varying float vL;${HV}
      void main(){vec3 b=aP.xyz;{float e=max(-b.z-bd.x-230.,0.);b.y-=e*e*bd.y;}int k=int(aS.x+.5);vec2 s=S[k];vec3 to=cameraPosition-b;vec3 r=normalize(cross(vec3(0.,1.,0.),to));vec3 cu=normalize(cross(normalize(to),r));vec3 up=normalize(mix(vec3(0.,1.,0.),cu,.35));
      vec3 w=b+(r*(position.x*s.x+s.y)+up*(position.y*s.x-.03))*aP.w*step(0.,aS.z);vU=vec2((mod(aS.x+.01,4.)-mod(aS.x+.01,1.)+.004+(position.x+.5)*.992)/4.,(floor(aS.x/4.+.01)+.996-position.y*.992)/2.);vL=abs(aS.z)*(.6+.4*smoothstep(-.05,.5,position.y));vWp=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: `uniform sampler2D t;varying vec2 vU;varying float vL;${HF}
      void main(){vec4 c=texture2D(t,vU);float d=distance(vWp,cameraPosition);if(c.a<mix(.5,.16,smoothstep(25.,160.,d)))discard;gl_FragColor=out4(c.rgb*vL*vec3(.90,.80,.82));}` });
    const lm = new THREE.MeshLambertMaterial({ map: this.A.tex.leaf, vertexColors: true, alphaTest: .4, side: 2, color: '#979a8c' }); lm.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };
    this.tree3 = this.A.trees3d.map(q => { const m = inst(q, lm, 9, true); m.frustumCulled = false; m.receiveShadow = false; this.scene.add(m); return m; }); this.tT = 0;
    this.treeBufs = this.chunks.map(c => { const q = g.clone(), N = 560, a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), s = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); const G = new THREE.InstancedBufferGeometry(); G.index = g.index; G.setAttribute('position', g.attributes.position); G.setAttribute('aP', a); G.setAttribute('aS', s); G.instanceCount = 0; const m = new THREE.Mesh(G, this.treeMat); m.frustumCulled = false; this.scene.add(m); c.tree = m; return m; });
    // grass: tufts of tapered blades, five 26 m cells leapfrogging ahead of the rider
    const B = 8, gp = [], R = rng(4); for (let i = 0; i < B; i++) { const a = R() * 6.28, r = R() * .13, h = .55 + R() * .5, w = .011 + R() * .008, l = .12 + R() * .3, bx = Math.cos(a) * r, bz = Math.sin(a) * r, f = R() * 3.14; gp.push(bx - Math.cos(f) * w, 0, bz - Math.sin(f) * w, bx + Math.cos(f) * w, 0, bz + Math.sin(f) * w, bx + Math.cos(a) * l, h, bz + Math.sin(a) * l); }
    const ga = new THREE.Float32BufferAttribute(gp, 3); this.gN = 2600; this.gCells = [];
    this.gMat = new THREE.ShaderMaterial({ side: 2, uniforms: { nT: { value: nt }, time: { value: 0 } },
      vertexShader: `attribute vec4 aP;attribute vec2 aS;uniform sampler2D nT;uniform float time;varying vec3 vC;${HV}
      void main(){vec3 b=aP.xyz;float d=distance(b,cameraPosition);float k=smoothstep(105.,45.,d);float s=sin(aS.x),c=cos(aS.x);vec3 p=position;p.xz*=1.+d*.022;p.xz=mat2(c,s,-s,c)*p.xz;float h=p.y;p*=aP.w;p.y*=k;
      p.x+=h*h*.05*sin(time*2.3+b.x*.4+b.z*.3);vec3 w=b+p;w.y-=.02+(1.-k)*.2;
      vec4 na=texture2D(nT,b.xz*.0061),nb=texture2D(nT,b.xz*.037);float m=smoothstep(.32,.68,na.r*.6+nb.g*.4);
      vec3 col=mix(vec3(.055,.095,.018),vec3(.24,.34,.065),h)*mix(vec3(.72,.86,.62),vec3(1.42,1.22,.92),m);col=mix(col,col*vec3(1.6,1.18,.7),smoothstep(.56,.72,nb.r)*.55);
      
      col*=vec3(1.27,1.04,1.72);col*=1.-.42*smoothstep(.56,.70,texture2D(nT,b.xz*.0017+.13).r);vC=col;vWp=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: `varying vec3 vC;${HF}void main(){gl_FragColor=out4(clamp(vC,vec3(.022,.045,.010),vec3(1.)));}` });
    // flowers: drifts of small daisies and buttercups, each a flat head on the turf
    { const N = this.fN = 1500, fg = [], hx = [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]; for (let i = 0; i < 6; i++) fg.push(Math.cos(i * 1.0472), 0, Math.sin(i * 1.0472)); const G = new THREE.InstancedBufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(fg, 3)); G.setIndex(hx); G.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4)); G.instanceCount = 0;
      this.flowers = new THREE.Mesh(G, new THREE.ShaderMaterial({ side: 2, vertexShader: `attribute vec4 aP;varying vec3 vC;${HV}void main(){float k=abs(aP.w),d=distance(aP.xyz,cameraPosition);vec3 w=aP.xyz+vec3(position.x,position.z*.55+.2,position.z*.8)*k*smoothstep(70.,30.,d)*smoothstep(3.5,8.,d);vC=aP.w<0.?vec3(.85,.56,.05):vec3(.86,.86,.80);vC*=.8+.3*position.z;vWp=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`, fragmentShader: `varying vec3 vC;${HF}void main(){gl_FragColor=out4(clamp(vC,vec3(.45,.35,.04),vec3(1.)));}` })); this.flowers.frustumCulled = false; this.scene.add(this.flowers); this.fk = -99; }
    for (let i = 0; i < 5; i++) { const G = new THREE.InstancedBufferGeometry(); G.setAttribute('position', ga); G.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(this.gN * 4), 4)); G.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(this.gN * 2), 2)); G.instanceCount = 0; const m = new THREE.Mesh(G, this.gMat); m.frustumCulled = false; this.scene.add(m); this.gCells.push({ m, k: -99 }); }
  }
  ground2(d, u, out) { // height and x of the drawn surface itself, so nothing hovers over a berm
    const k = Math.floor(d / CH), c = this.chunks.find(c => c.k === k && c.at >= NR + 3); if (!c) return false;
    const f = (d - k * CH) / CH * NR, r = Math.min(NR - 1, Math.floor(f)), t = f - r; let lo = 0, hi = NC - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; US[m] <= u ? lo = m : hi = m; }
    const s = (u - US[lo]) / (US[hi] - US[lo]), a = (r + 1) * NC, b = a + NC, h = c.hs; out[0] = mix(c.xs[r + 1], c.xs[r + 2], t) + u; out[1] = mix(mix(h[a + lo], h[a + hi], s), mix(h[b + lo], h[b + hi], s), t); return true;
  }
  grassCell(c, k) {
    c.k = k; const G = c.m.geometry, a = G.attributes.aP.array, s = G.attributes.aS.array, R = rng(k * 77 + 5), rows = 14, L = 26, qs = []; for (let i = 0; i <= rows; i++) qs.push(row(k * L + i * L / rows)); let n = 0; const g2 = [0, 0];
    for (let i = 0; i < (this.low ? 1100 : this.gN); i++) {
      const f = R() * rows, r = Math.min(rows, Math.round(f)), q = qs[r], u0 = q.tw + .1 + Math.pow(R(), 1.75) * 12, u = (R() < .5 ? -u0 : u0) / q.cs, d = q.d + (R() - .5) * .3, y = Hr(q, u), y2 = Hr(q, u + .5); if (Math.abs(y2 - y) > .62) continue;
      if (q.gr > .5 && u0 < 4 && R() < .55) continue; const fl = 0;
      if (!this.ground2(d, u, g2)) { g2[0] = q.cx + u; g2[1] = y; } a[n * 4] = g2[0]; a[n * 4 + 1] = g2[1]; a[n * 4 + 2] = -d; a[n * 4 + 3] = (.13 + R() * .2) * (fl ? 1.25 : 1) * sm(q.tw - .3, q.tw + 1.6, u0) + .05; s[n * 2] = R() * 6.28; s[n * 2 + 1] = fl; n++;
    }
    G.instanceCount = n; G.attributes.aP.needsUpdate = G.attributes.aS.needsUpdate = true;
  }
  sow(k0) { // three cells of flowers, clumped by noise
    this.fk = k0; const a = this.flowers.geometry.attributes.aP.array, g2 = [0, 0]; let n = 0; for (let k = k0; k < k0 + 3; k++) { const R = rng(k * 131 + 17); for (let i = 0; i < 1100 && n < this.fN; i++) { const d = (k + R()) * 26, q = R() < .5 ? -1 : 1, u = q * (.9 + Math.pow(R(), 1.4) * 15), z = R(), big = R(); if (n1(d / 5, 31) * .5 + n1(u / 3.4 + d / 11, 32) * .5 < .52 + z * .2) continue; if (!this.ground2(d, u, g2)) continue; a[n * 4] = g2[0]; a[n * 4 + 1] = g2[1] + .05 + R() * .08; a[n * 4 + 2] = -d; a[n * 4 + 3] = (.011 + R() * .010) * (n1(d / 13, 33) > .62 ? -1 : 1); n++; } }
    this.flowers.geometry.instanceCount = n; this.flowers.geometry.attributes.aP.needsUpdate = true;
  }
  plant(c) {
    c.sw = null;
    const G = c.tree.geometry, a = G.attributes.aP.array, s = G.attributes.aS.array, R = rng(c.k * 991 + 3 + getSeed() * 101), N = 560; let n = 0; const d0 = c.k * CH;
    for (let i = 0; i < 1500 && n < N; i++) {
      const side = R() < .6 ? 1 : -1, u = side * (8 + Math.pow(R(), 1.5) * 170), d = d0 + R() * CH, far = Math.abs(u), q = row(d), f = this.forest(d, u, q), bush = R(); if (R() > f && !(bush < .010 && far > 20)) continue;
      if (q.wl * side > 0 && far < 22) continue; const y = Hr(q, u); if (Math.abs(Hr(q, u + 1) - y) > 2.1) continue; if (q['a' + (side > 0 ? 1 : 0)] > .1 && far < 30) continue;
      const con = n1(d / 60, side + 70) + R() * .4 > .62, near = sm(8, 22, far), z = R(), t = con ? (z < .4 ? 2 : z < .85 ? 3 : 6) : z < .30 + near * .3 ? (R() < .5 ? 0 : R() < .7 ? 4 : 7) : (R() < .6 ? 1 : 5), h = t === 1 || t === 5 ? 1.8 + R() * 2.4 : (con ? 6.5 + R() * 9 : 5.5 + R() * 6) * (.45 + .55 * near);
      a[n * 4] = q.cx + u; a[n * 4 + 1] = y - .2; a[n * 4 + 2] = -d; a[n * 4 + 3] = h; s[n * 3] = t; s[n * 3 + 1] = R() * 6.28; s[n * 3 + 2] = .72 + R() * .45; n++;
    }
    G.instanceCount = n; G.attributes.aP.needsUpdate = G.attributes.aS.needsUpdate = true;
  }
  // ---------- the city: arches that carry it over the ridge, and the lattice it belongs to ----------
  city() {
    const mk = (body, pale) => { const m = new THREE.MeshLambertMaterial({ map: this.A.tex.city, vertexColors: true }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb*=vColor*1.7;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{float up=dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz);float d=length(vFogP);' + body + 'vec3 lum=diffuseColor.rgb;totalEmissiveRadiance+=lum*smoothstep(.45,.8,lum.r-lum.b)*1.4;}'); if (pale) s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', '#include <fog_fragment>\n{float fd=length(vFogP);gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.40,.54,.72),(1.-exp(-max(fd-150.,0.)*.00042))*.62);}'); }; return m; };
    const dark = mk('reflectedLight.directDiffuse*=mix(.10,.95,smoothstep(.12,.45,up));reflectedLight.indirectDiffuse*=mix(vec3(2.3,2.35,2.5),mix(vec3(1.40,1.42,1.48),vec3(1.),smoothstep(.1,.5,up)),smoothstep(-.95,.0,up));'), pale = mk('reflectedLight.directDiffuse*=mix(.72,1.,smoothstep(.1,.5,up));', true), im = (g, m, n) => { const o = inst(g, m, n); o.frustumCulled = false; this.scene.add(o); return o; };
    const V = [{ px: 128, w: 62, r: 60, T: 74 }, { px: 150, w: 70, r: 84, T: 92 }]; const A = V.map((v, i) => arch(11 + i * 5, v)), Nd = node(3); this.aF = A.map(a => im(a[0], dark, 4)); this.aN = A.map(a => im(a[1], dark, 2)); this.nF = im(Nd[0], pale, 80); this.nN = im(Nd[1], pale, 14); this.nR = im(root(), pale, 44); this.AL = 460;
  }
  cityShow(d) { // arches stand still; the lattice stays the same depth below the rider, as the valley does
    const L = this.AL, n = [0, 0], f = [0, 0], near = this.low ? 200 : 430, k0 = Math.floor((d - 200) / L);
    for (let k = k0; k < k0 + 4; k++) { const d0 = k * L + 215, g = d0 - d; if (g < -110) continue; const v = (k & 1), r = rng(k * 31 + 7 + getSeed() * 13), q = row(Math.max(d0, 0)), x = rx(Math.max(d0, 0)) + (r() - .5) * 60, yaw = (k % 3 - 1) * .26 + (r() - .5) * .22; M4.makeRotationY(yaw).setPosition(x, q.base + 62 + r() * 14 + GRADE * Math.max(0, g - 110), -d0); if (f[v] < 4) this.aF[v].setMatrixAt(f[v]++, M4); if (g < near && n[v] < 2) this.aN[v].setMatrixAt(n[v]++, M4); }
    for (const [a, c] of [[this.aN, n], [this.aF, f]]) a.forEach((m, i) => { m.count = c[i]; m.instanceMatrix.needsUpdate = true; });
    // grid turned against the trail so the beams run off at an angle
    const th = .56, c = Math.cos(th), s = Math.sin(th), X = rx(d), Z = -d, gx = (X * c - Z * s) / PITCH, gz = (X * s + Z * c) / PITCH, y = baseline(d) - 215, lim = this.low ? 2200 : 3200, L2 = []; for (let i = Math.floor(gx) - 6; i < gx + 6; i++) for (let j = Math.floor(gz) - 6; j < gz + 6; j++) { const px = (i * c + j * s) * PITCH, pz = (-i * s + j * c) * PITCH, dx = px - X, dz = -(pz - Z), r = Math.hypot(dx, dz); if (r > lim || dz < -900 || Math.abs(dx) > 900 + dz * 1.0) continue; L2.push([r, px, pz]); }
    L2.sort((a, b) => a[0] - b[0]); let nn = 0, nf = 0, nt = 0; const nr = this.low ? 400 : 950; for (const [r, px, pz] of L2) for (const lv of [0, 1]) { if (lv && r > 2100) continue; M4.makeRotationY(th).setPosition(px, y - lv * DROP, pz); if (r < nr && nn < 14 && !lv) this.nN.setMatrixAt(nn++, M4); if (nf < 80) this.nF.setMatrixAt(nf++, M4); if (nt < 44 && (lv || r > 2100)) { M4.setPosition(px, y - (lv + 1) * DROP, pz); this.nR.setMatrixAt(nt++, M4); } }
    this.nN.count = nn; this.nF.count = nf; this.nR.count = nt; this.nR.instanceMatrix.needsUpdate = true; this.nN.instanceMatrix.needsUpdate = this.nF.instanceMatrix.needsUpdate = true;
  }
  // ---------- sky, countryside, clouds ----------
  far(nt) {
    const sky = this.sky = new THREE.Mesh(new THREE.SphereGeometry(9000, 24, 16), new THREE.ShaderMaterial({ side: 1, depthWrite: false, uniforms: { nT: { value: nt }, t: { value: this.A.tex.farm }, hg: { value: 1500 } }, vertexShader: `varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D nT,t;uniform float hg;varying vec3 vD;void main(){vec3 d=normalize(vD);float h=max(d.y,0.),g=max(-d.y,.0004);
      vec3 c=mix(vec3(.23,.43,.72),vec3(.022,.105,.36),pow(min(h*2.6,1.),.62));vec2 p=d.xz/(h+.14)*.09;float n=texture2D(nT,p).r*.6+texture2D(nT,p*3.1).g*.3+texture2D(nT,p*9.).b*.14;c=mix(c,mix(vec3(.62,.72,.86),vec3(1.5),smoothstep(.55,.78,n)),smoothstep(.53,.72,n)*smoothstep(.02,.16,h)*.8);
      float r=hg/g;vec2 q=cameraPosition.xz+d.xz*r;vec3 a=texture2D(t,q*.00036).rgb,b=texture2D(t,mat2(.8,.6,-.6,.8)*q*.00023+.4).rgb;float m=smoothstep(.42,.58,texture2D(nT,q*.00011).r);vec3 f=mix(a,b,m);f=pow(f,vec3(1.18))*vec3(.98,1.02,.90);
      float sh=smoothstep(.5,.66,texture2D(nT,q*.00023+.21).r);f*=1.-.55*sh;float wd=smoothstep(.56,.66,texture2D(nT,q*.0007+.6).g);f=mix(f,vec3(.018,.040,.020),wd*.7);
      f=mix(f,mix(vec3(.030,.125,.25),vec3(.23,.43,.72),smoothstep(.16,.0,g)),1.-exp(-r*.00013));
      gl_FragColor=vec4(mix(c,f,smoothstep(.0,-.004,d.y)),9000.);}` }));
    sky.frustumCulled = false; sky.renderOrder = -5; this.scene.add(sky);
    const N = 150, G = new THREE.InstancedBufferGeometry(); G.index = this.treeQuad.index; G.setAttribute('position', this.treeQuad.attributes.position); const a = this.cA = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), s = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); const R = rng(66); this.cl = []; for (let i = 0; i < N; i++) { this.cl.push([(R() * 2 - 1) * 4200, R() < .2 ? 260 + R() * 500 : -1250 + R() * 620, R() * 6500, 150 + Math.pow(R(), 1.8) * 480]); s.array[i] = R() * 4 | 0; } G.setAttribute('aP', a); G.setAttribute('aS', s);
    const cm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: this.A.tex.clouds } }, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `attribute vec4 aP;attribute float aS;varying vec2 vU;${HV}void main(){vec3 to=cameraPosition-aP.xyz;vec3 r=normalize(cross(vec3(0.,1.,0.),to));vec3 up=normalize(mix(vec3(0.,1.,0.),cross(normalize(to),r),.5));vec3 w=aP.xyz+r*position.x*aP.w*2.1+up*(position.y-.4)*aP.w*1.05;vU=vec2((mod(aS,2.)+.5+position.x*sign(sin(aP.w*7.)))*.5,(floor(aS*.5)+1.-position.y)*.5);vWp=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: `uniform sampler2D t;varying vec2 vU;${HF}void main(){vec4 c=texture2D(t,vU);if(c.a<.01)discard;vec3 k=mix(c.rgb*1.75,vec3(.42,.55,.78),.22);vec4 o=out4(k);gl_FragColor=vec4(mix(o.rgb,k,.45),c.a*smoothstep(150.,420.,length(vWp-cameraPosition)));}` });
    const m = new THREE.Mesh(G, cm); m.frustumCulled = false; m.renderOrder = 5; this.scene.add(m);
  }
  // ---------- animals, people, rocks ----------
  props(md) {
    const A = this.A, vc = new THREE.MeshLambertMaterial({ vertexColors: true }), rk = new THREE.MeshLambertMaterial({ map: A.tex.rock, vertexColors: true, color: '#fff4e2' }), lift = rk.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=1.7;'); }, pm = (t, o = {}) => new THREE.MeshLambertMaterial({ map: A.tex[t], vertexColors: true, ...o });
    const wool = pm('sheep'); wool.onBeforeCompile = s => { s.uniforms.nT = { value: this.nt }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;uniform sampler2D nT;vec2 wl;').replace('#include <color_fragment>', '#include <color_fragment>\n{float w=smoothstep(.16,.34,dot(diffuseColor.rgb,vec3(.333)));vec4 a=texture2D(nT,vO.zy*vec2(1.7,2.1)+vO.x*.9),b=texture2D(nT,vO.xz*vec2(4.3,3.7)+vO.y*1.3);float k=a.b*.55+b.b*.45;wl=(vec2(a.g+b.r,a.r+b.g)-1.)*w;diffuseColor.rgb*=mix(1.,.50+1.35*smoothstep(.25,.75,k),w)*mix(vec3(1.),vec3(1.10,1.06,.98),w);}').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+vec3(wl*1.5,0.));'); };
    const an = (k, n) => { const m = inst(A[k], k === 'sheep' ? wool : pm(k), n, true); m.frustumCulled = false; m.count = n; m.morphTargetInfluences = [0, 0, 0]; m.setMorphAt(0, { morphTargetInfluences: [0, 0, 0] }); this.scene.add(m); return near(m); };
    this.anM = { sheep: an('sheep', 48), goat: an('goat', 22), cow: an('cow', 10) }; this.hikM = [1, 2, 3, 4].map(i => { const m = inst(A['hiker' + i], pm('hiker' + i, { alphaTest: .4, side: 2 }), 5, true); m.frustumCulled = false; m.count = 5; m.morphTargetInfluences = [0]; m.setMorphAt(0, { morphTargetInfluences: [0] }); this.scene.add(m); return near(m); });
    this.rockM = A.rocks.map(g => { const m = inst(g, rk, 130, true); m.frustumCulled = false; m.receiveShadow = true; this.scene.add(m); return m; });
    this.sheep = []; this.hik = []; this.rocks = []; this.slots = new Map();
    this.hitC = new THREE.Color('#dedad2'); this.okC = new THREE.Color('#ffffff'); this.rockM.forEach(m => m.setColorAt(0, this.okC)); this.flagM = inst(md.flag, vc, 16, true); this.flagM.frustumCulled = false; this.scene.add(this.flagM); this.sheep = []; this.hik = []; this.rocks = []; this.slots = new Map();
  }
  spawn(i) {
    const f = feature(i), R = rng(i * 53 + 11 + getSeed() * 7919), o = { sheep: [], hik: [], rocks: [], flags: f.type === 'kicker' ? [[f.d - .2, -1.75 / row(f.d).cs], [f.d - .2, 1.75 / row(f.d).cs]] : [] }, d0 = i * SLOT;
    const wd = wv(f.d ?? d0 + 40) > 0 ? -1 : 1; /* the roomier side of the ridge */
    if (f.type === 'sheep') { const s = wd, n = 15 + (R() * 8 | 0), k0 = 'sheep'; for (let k = 0; k < n; k++) o.sheep.push({ d: f.d + (R() - .5) * 5 + k * .55, u: s * (1.5 + k * .62 + R() * 1.6), v: -s * (.3 + R() * .35), ph: R() * 6, cross: true, kind: k0, yaw: s > 0 ? Math.PI / 2 : -Math.PI / 2, sc: .9 + R() * .2 }); }
    if (f.type !== 'sheep' && f.type !== 'wall' && i > 0 && R() < .5) { const z = R(), k0 = z < .55 ? 'sheep' : z < .78 ? 'goat' : 'cow', n = k0 === 'cow' ? 2 + R() * 3 | 0 : 4 + R() * 6 | 0; for (let k = 0; k < n; k++) { const dd = d0 + 12 + R() * 55, s = wv(dd) > 0 ? -1 : 1; o.sheep.push({ d: dd, u: s * ((k0 === 'cow' ? 5 : 3.6) + R() * 8), v: 0, ph: R() * 6, kind: k0, yaw: R() * 6.28, sc: .82 + R() * .28 }); } }
    if (f.type === 'hikers' || i === 1) { const n = 2 + (R() * 3 | 0), d = i === 1 ? 128 : f.d, s = wv(d) > 0 ? -1 : 1, t0 = R() * 4 | 0; for (let k = 0; k < n; k++) o.hik.push({ d: d + k * 1.15 + R() * .7, u: s * (3.1 + R() * 1.8), t: (t0 + k) % 4, sc: .95 + R() * .08, ph: R() * 6 }); }
    if (f.type === 'rocks') for (let k = 0; k < 3; k++) o.rocks.push({ d: f.d - 12 + k * 18 + R() * 4, u: (R() * 2 - 1) * .5 + (k & 1 ? .55 : -.55), s: .36 + R() * .16, hit: true, ry: R() * 6 });
    const q = row(d0 + 40), n = 12 + q.gr * 46; for (let k = 0; k < n; k++) { const s = R() < .5 ? -1 : 1; o.rocks.push({ d: d0 + R() * SLOT, u: s * (q.tw + 1.1 + R() * R() * 7), s: R() < .75 ? .04 + R() * .10 : .10 + Math.pow(R(), 3) * .85, ry: R() * 6 }); }
    o.cl = []; const lip = (d, s) => { const q = row(d), r = q['w' + (s < 0 ? 0 : 1)]; return [q, s * r - q.wv]; };
    for (let k = 0; k < 6; k++) { const d = d0 + 7 + k * 14; for (const s of [-1, 1]) { const [q, u] = lip(d, s); if (q['c' + (s < 0 ? 0 : 1)] < .35 || i < 1) continue; const A = lip(d + 6, s), B = lip(d - 6, s), dx = (A[0].cx + A[1]) - (B[0].cx + B[1]), sc = .82 + R() * .4, o2 = 2.2 + R() * 2.4; o.cl.push({ v: R() * 3 | 0, x: q.cx + u + s * o2, y: Hr(q, u + s * 1.2) - 2.2 - R() * 1.8, z: -d, ry: (s < 0 ? Math.PI : 0) - Math.atan2(dx, 12) + (R() - .5) * .3, sc }); } }
    if (f.type === 'wall') for (let k = -1; k <= 1; k++) { const d = f.d + k * f.l * .72, q = row(d), dx = cx(d + 5) - cx(d - 5), sc = .74 + R() * .16 - Math.abs(k) * .16, u = f.s * (WALL + 5.0 * sc + 4.0) / q.cs; o.cl.push({ v: (k + 4 + i) % 3, x: q.cx + u, y: Hr(q, u) + 10 + R() * 6 - Math.abs(k) * 5, z: -d, ry: (f.s < 0 ? 0 : Math.PI) - Math.atan2(dx, 10), sc, tilt: .15 }); }
    this.slots.set(i, o);
  }
  nearTrees(d, cam) { // swap the closest sprites for real tree meshes
    const c3 = new Array(8).fill(0), L = []; for (const c of this.chunks) { if (c.k < 0 && c.k !== 0 || (c.k + 1) * CH < d - 6 || c.k * CH > d + 52 || !c.m.visible) { if (c.sw) { this.unswap(c); } continue; } if (c.sw) this.unswap(c); const G = c.tree.geometry, a = G.attributes.aP.array; for (let i = 0; i < G.instanceCount; i++) { const dx = a[i * 4] - cam.x, dz = a[i * 4 + 2] - cam.z, r = dx * dx + dz * dz; if (r < 2300 && dz < 9) L.push([r, c, i]); } }
    L.sort((x, y) => x[0] - y[0]); let tot = 0; const cap = this.low ? 8 : 26; for (const [, c, i] of L) { if (tot >= cap) break; const G = c.tree.geometry, a = G.attributes.aP.array, s = G.attributes.aS.array, t = s[i * 3]; if (c3[t] >= 9) continue; P.set(a[i * 4], a[i * 4 + 1], a[i * 4 + 2]); M4.compose(P, Q.setFromEuler(E.set(0, s[i * 3 + 1], 0)), SC.setScalar(a[i * 4 + 3])); this.tree3[t].setMatrixAt(c3[t]++, M4); s[i * 3 + 2] = -s[i * 3 + 2]; (c.sw ||= []).push(i); G.attributes.aS.needsUpdate = true; tot++; }
    this.tree3.forEach((m, i) => { m.count = c3[i]; m.instanceMatrix.needsUpdate = true; });
  }
  unswap(c) { const A = c.tree.geometry.attributes.aS; for (const i of c.sw) A.array[i * 3 + 2] = Math.abs(A.array[i * 3 + 2]); c.sw = null; A.needsUpdate = true; }
  dustInit() {
    const N = this.dN = 130, G = new THREE.InstancedBufferGeometry(); G.index = this.treeQuad.index; G.setAttribute('position', this.treeQuad.attributes.position); this.dA = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.dB = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); G.setAttribute('aP', this.dA); G.setAttribute('aS', this.dB); this.dust = []; this.dI = 0; for (let i = 0; i < N; i++) this.dust.push({ l: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1, m: 1, a: 0 });
    const mt = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: TX.puffTex() } }, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `attribute vec4 aP;attribute vec2 aS;varying vec2 vU;varying float vA;void main(){vec4 p=viewMatrix*vec4(aP.xyz,1.);float c=cos(aS.y),s=sin(aS.y);vec2 q=vec2(position.x,position.y-.5);p.xy+=mat2(c,s,-s,c)*q*aP.w;vU=q+.5;vA=aS.x*smoothstep(1.,4.,-p.z);gl_Position=projectionMatrix*p;}`, fragmentShader: `uniform sampler2D t;varying vec2 vU;varying float vA;void main(){float a=texture2D(t,vU).a*vA;gl_FragColor=vec4(vec3(.72,.54,.39)*1.05,a);}` });
    const m = new THREE.Mesh(G, mt); m.frustumCulled = false; m.renderOrder = 8; this.scene.add(m);
  }
  puff(x, y, z, vx, vy, vz, s, a) { const p = this.dust[this.dI++ % this.dN]; Object.assign(p, { l: 1, x, y, z, vx, vy, vz, s, a, m: .7 + Math.random() * .7, r: Math.random() * 6 }); }
  reset() { this.chunks.forEach(c => { c.k = -99; c.m.visible = false; c.tree.geometry.instanceCount = 0; }); this.gCells.forEach(c => c.k = -99); this.slots.clear(); }
  update(d, cam, dt, time, all) {
    const k0 = Math.floor((d - 15) / CH); let work = false;
    for (let k = k0; k < k0 + AHEAD + 1; k++) { let c = this.chunks.find(c => c.k === k); if (!c) { c = this.chunks.find(c => c.k < k0 || c.k > k0 + AHEAD + 1); if (!c) continue; if (!all && work) continue; c.k = k; c.at = 0; c.m.visible = false; c.tree.geometry.instanceCount = 0; } if (c.at < NR + 3) { if (all) this.buildRows(c, 1e9); else if (!work) { this.buildRows(c, 7); work = true; } } }
    const g0 = Math.floor((d - 3) / 26); for (let k = g0; k < g0 + 5; k++) if (!this.gCells.find(c => c.k === k)) { const c = this.gCells.find(c => c.k < g0 || c.k >= g0 + 5); if (c) { this.grassCell(c, k); if (!all) break; } }
    if (this.fk !== g0) this.sow(g0);
    this.cityShow(d); this.bend.value.set(d, .00075);
    const s0 = Math.floor((d - 12) / SLOT); for (let i = s0; i < s0 + 5; i++) if (!this.slots.has(i) && i >= 0) this.spawn(i); for (const i of this.slots.keys()) if (i < s0 || i > s0 + 5) this.slots.delete(i);
    this.tT -= dt; if (this.tT <= 0 || all) { this.tT = .16; this.nearTrees(d, cam); }
    this.gMat.uniforms.time.value = time; this.sky.position.copy(cam); this.sky.material.uniforms.hg.value = 1300 + cam.y - baseline(d);
    const A = this.cA.array; this.cl.forEach((c, i) => { const z = ((c[2] - d) % 6500 + 6500) % 6500; A[i * 4] = c[0]; A[i * 4 + 1] = c[1] + baseline(d) - 150; A[i * 4 + 2] = -d - z + 200; A[i * 4 + 3] = c[3]; }); this.cA.needsUpdate = true;
    // props
    const nr = [0, 0, 0, 0]; let nf = 0; const nh = [0, 0, 0, 0], na = { sheep: 0, goat: 0, cow: 0 }; this.sheep.length = 0; this.rocks.length = 0; for (const m of [...this.hikM, ...Object.values(this.anM)]) m.near = 0;
    for (const o of this.slots.values()) {
      for (const s of o.sheep) { if (s.cross && s.d - d < 85) { s.u += (s.v + (s.run || 0)) * dt; if (Math.abs(s.u) > 9) { s.v = 0; s.run = 0; } } const mv = s.v || s.run ? 1 : 0, q = row(s.d), M = this.anM[s.kind], j = na[s.kind]; if (j >= M.instanceMatrix.count) continue; const sl = (Hr(q, s.u + .5) - Hr(q, s.u - .5)), sp = 7 + Math.abs(s.run || 0) * 2.5, w = mv ? Math.sin(time * sp + s.ph) : 0; P.set(q.cx + s.u, Hr(q, s.u) - .02 + mv * Math.abs(w) * .03, -s.d); const yw = s.yaw + (mv ? 0 : Math.sin(time * .15 + s.ph) * .2); if (s.run) s.yaw += ((s.run > 0 ? -Math.PI / 2 : Math.PI / 2) - s.yaw) * Math.min(1, dt * 8); E.set(clamp(Math.atan(sl), -.24, .24) * -Math.sin(yw), yw, 0, 'YXZ'); M4.compose(P, Q.setFromEuler(E), SC.setScalar(s.sc)); M.setMatrixAt(j, M4); IW.morphTargetInfluences = [mv * Math.max(0, w), mv * Math.max(0, -w), mv ? 0 : sm(-.1, .5, Math.sin(time * .35 + s.ph * 2))]; M.setMorphAt(j, IW); na[s.kind]++; if (s.d - d < 55) M.near = na[s.kind]; this.sheep.push(s); }
      for (const h of o.hik) { const q = row(h.d), x = q.cx + h.u, M = this.hikM[h.t], j = nh[h.t]; if (j >= 5) continue; P.set(x, Hr(q, h.u) - .02, -h.d); E.set(0, Math.atan2(cam.x - x, cam.z + h.d) + Math.PI, 0, 'YXZ'); M4.compose(P, Q.setFromEuler(E), SC.setScalar(h.sc)); M.setMatrixAt(j, M4); IW.morphTargetInfluences = [.5 + .5 * Math.sin(time * [8.5, 7, 2, 13][h.t] + h.ph)]; M.setMorphAt(j, IW); nh[h.t]++; if (h.d - d < 55) M.near = nh[h.t]; }
      for (const [d, u] of o.flags) { const q = row(d); if (nf < 16) this.flagM.setMatrixAt(nf++, M4.makeTranslation(q.cx + u, Hr(q, u) - .1, -d)); }
      for (const r of o.rocks) { if (!r.m) { const q = row(r.d); P.set(q.cx + r.u, Hr(q, r.u) + r.s * (r.hit ? -.16 : .02), -r.d); E.set(0, r.ry, 0); r.m = new THREE.Matrix4().compose(P, Q.setFromEuler(E), SC.set(r.s, r.s * (r.hit ? 1.3 : .9), r.s)); } if (r.s < .16 && r.d - d > 60) continue; const ri = (r.v ??= Math.random() * 4 | 0), rm = this.rockM[ri]; if (nr[ri] < 130) { rm.setMatrixAt(nr[ri], r.m); rm.setColorAt(nr[ri]++, r.hit ? this.hitC : this.okC); } if (r.hit) this.rocks.push(r); }
    }
    const nc = [0, 0, 0, 0, 0, 0], cs = this.cs ||= []; cs.length = 0; for (const o of this.slots.values()) for (const c of o.cl) if (-c.z > d - 28) cs.push(c); cs.sort((a, b) => b.z - a.z); this.cliffM.forEach(m => { m.near = 0; });
    for (const c of cs) { const v = c.v + (-c.z - d > 125 ? 3 : 0); if (nc[v] >= 30) continue; c.m ||= new THREE.Matrix4().compose(P.set(c.x, c.y, c.z), Q.setFromEuler(E.set(0, c.ry, c.tilt || 0)), SC.setScalar(c.sc)); this.cliffM[v].setMatrixAt(nc[v]++, c.m); if (-c.z - d < 62) this.cliffM[v].near = nc[v]; } this.cliffM.forEach((m, i) => { m.count = nc[i]; m.instanceMatrix.needsUpdate = true; });
    this.rockM.forEach((m, i) => { m.count = nr[i]; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }); this.flagM.count = nf; for (const k in this.anM) { const m = this.anM[k]; m.count = na[k]; m.instanceMatrix.needsUpdate = true; if (m.morphTexture) m.morphTexture.needsUpdate = true; } this.hikM.forEach((m, i) => { m.count = nh[i]; m.instanceMatrix.needsUpdate = true; if (m.morphTexture) m.morphTexture.needsUpdate = true; }); this.flagM.instanceMatrix.needsUpdate = true;
    const D = this.dA.array, B = this.dB.array; this.dust.forEach((p, i) => { if (p.l > 0) { p.l -= dt / p.m; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - dt * 1.5; p.vz *= 1 - dt * 1.5; p.vy *= 1 - dt; } const l = Math.max(0, p.l); D[i * 4] = p.x; D[i * 4 + 1] = p.y; D[i * 4 + 2] = p.z; D[i * 4 + 3] = l > 0 ? p.s * (1 + (1 - l) * 3.6) : 0; B[i * 2] = p.a * l * l; B[i * 2 + 1] = p.r || 0; }); this.dA.needsUpdate = this.dB.needsUpdate = true;
  }
}
