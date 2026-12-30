/* Outer Reef renderer.
   One HDR frame is built in five steps: shadow and mirror image of the surfer, the opaque scene,
   half-size lit spray that fades softly against scene depth, bloom, then exposure and film tone. */
export function createRenderer(T, A, ctx) {
  const { G, S, C_, TAU, NC, NR, D0, DS, PER, look, look2, pt, faceCol, flow, save } = ctx;
  let sp = ctx.spot();
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v) };
  const R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
  const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

  const rd = new T.WebGLRenderer({ canvas: ctx.canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  rd.autoClear = false; rd.info.autoReset = false; rd.toneMapping = T.NoToneMapping; rd.outputColorSpace = T.LinearSRGBColorSpace;
  const scene = new T.Scene(), fx = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .14, 9500);
  scene.matrixWorldAutoUpdate = true;

  /* ---------- frame buffers ---------- */
  const q = { dpr: Math.min(devicePixelRatio || 1, 2), msaa: 4, spray: .5 };
  if (/Android/.test(navigator.userAgent)) { q.dpr = Math.min(q.dpr, 1.75); q.msaa = 2 }
  let W = 2, H_ = 2, main, spray, blooms = [], mirror;
  const half = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false };
  function size() {
    const w = innerWidth, h = innerHeight; rd.setPixelRatio(q.dpr); rd.setSize(w, h, false); W = Math.floor(w * q.dpr); H_ = Math.floor(h * q.dpr);
    main?.dispose(); main?.depthTexture?.dispose(); spray?.dispose(); mirror?.dispose(); blooms.forEach(b => b.dispose());
    main = new T.WebGLRenderTarget(W, H_, { type: T.HalfFloatType, samples: q.msaa, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthTexture: new T.DepthTexture(W, H_, T.UnsignedIntType) });
    spray = new T.WebGLRenderTarget(Math.ceil(W * q.spray), Math.ceil(H_ * q.spray), half);
    mirror = new T.WebGLRenderTarget(Math.ceil(W / 2), Math.ceil(H_ / 2), { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: true });
    blooms = []; let bw = W / 4, bh = H_ / 4; for (let i = 0; i < 5; i++) { blooms.push(new T.WebGLRenderTarget(Math.max(2, Math.ceil(bw)), Math.max(2, Math.ceil(bh)), half)); bw /= 2; bh /= 2 }
    cam.aspect = w / h; cam.updateProjectionMatrix();
    U.uRes.value.set(W, H_); U.uDepth.value = main.depthTexture; U.uMir.value = mirror.texture; if (typeof sprayU !== 'undefined') sprayU.uSR.value.set(spray.width, spray.height); if (typeof F !== 'undefined') F.uSR.value.set(spray.width, spray.height);
  }

  /* ---------- textures ---------- */
  const wrap = k => { const t = A[k]; t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.NoColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t };
  const raw = k => { const t = A[k]; t.colorSpace = T.NoColorSpace; t.needsUpdate = true; return t };
  // the swell map is also read on the CPU, so the board rides the same bumps that are drawn
  const SW = 128, swell = new Float32Array(SW * SW); { const c = document.createElement('canvas'); c.width = c.height = SW; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(A['swell.png'].image, 0, 0); const d = g.getImageData(0, 0, SW, SW).data; for (let i = 0; i < SW * SW; i++)swell[i] = d[i * 4] / 127.5 - 1 }
  const swT = new T.DataTexture(new Uint16Array(SW * SW).map((_, i) => T.DataUtils.toHalfFloat(swell[i])), SW, SW, T.RedFormat, T.HalfFloatType); swT.wrapS = swT.wrapT = T.RepeatWrapping; swT.minFilter = swT.magFilter = T.LinearFilter; swT.needsUpdate = true;
  const swAt = (u, v) => { u = (u - Math.floor(u)) * SW - .5; v = (v - Math.floor(v)) * SW - .5; const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, m = SW - 1, s = (x, y) => swell[(y & m) * SW + (x & m)]; return mix(mix(s(i, j), s(i + 1, j), a), mix(s(i, j + 1), s(i + 1, j + 1), a), b) };
  const bump = tau => tau < 6 ? mix(.6, 1, ss(6, 3, tau)) : tau < 19 ? mix(1, .5, ss(6, 11, tau)) : 1;
  const chop = (x, f, tau) => sp.chop * bump(tau) * (swAt(x / 64, f / 64) + .45 * swAt(x / 25.6 + .3, f / 25.6 + .6));

  // soft noise used to break things up
  const N = 128, nz = new Uint8Array(N * N * 4); { const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77); for (let ch = 0; ch < 4; ch++) { const h = new Float32Array(N * N); for (let o = 0, f = [4, 8, 4, 16][ch], a = .5; f <= 64; o++, f *= 2, a *= .55) { const g = new Float32Array(f * f).map(() => rnd()); for (let y = 0; y < N; y++)for (let x = 0; x < N; x++) { const u = x / N * f, v = y / N * f, i = u | 0, j = v | 0; let p = u - i, r = v - j; p = p * p * (3 - 2 * p); r = r * r * (3 - 2 * r); const i1 = (i + 1) % f, j1 = (j + 1) % f; h[y * N + x] += a * mix(mix(g[j * f + i], g[j * f + i1], p), mix(g[j1 * f + i], g[j1 * f + i1], p), r) } } let lo = 9, hi = -9; for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v) } for (let i = 0; i < N * N; i++)nz[i * 4 + ch] = (h[i] - lo) / (hi - lo) * 255 } }
  const nt = new T.DataTexture(nz, N, N, T.RGBAFormat); nt.wrapS = nt.wrapT = T.RepeatWrapping; nt.minFilter = T.LinearMipmapLinearFilter; nt.magFilter = T.LinearFilter; nt.generateMipmaps = true; nt.needsUpdate = true;

  const U = { uN: { value: nt }, uO: { value: wrap('ocean.webp') }, uRib: { value: wrap('rib.webp') }, uF: { value: wrap('foam.jpg') }, uSw: { value: swT }, uSky: { value: null }, uE1: { value: null }, uE2: { value: null }, uT1: { value: null }, uT2: { value: null }, uTrail: { value: null }, uMir: { value: null }, uDepth: { value: null }, uRes: { value: new T.Vector2(2, 2) },
    uX: { value: 0 }, uD: { value: 0 }, uH: { value: 12 }, uLs: { value: 1 }, uW: { value: 0 }, uTm: { value: 0 }, uChop: { value: .2 }, uHol: { value: 1 }, uFace: { value: .1 }, uRough: { value: 1 },
    uSun: { value: v3() }, uSunE: { value: v3() }, uAmb: { value: v3() }, uDeep: { value: v3() }, uMid: { value: v3() }, uGlow: { value: v3() }, uFog: { value: 1500 },
    uShM: { value: new T.Matrix4() }, uShT: { value: null }, uShOn: { value: 0 }, uRid: { value: v3() } };
  const SKY = `uniform sampler2D uSky;uniform vec3 uSun,uSunE,uAmb;
  vec3 skyDec(vec3 e){e*=e;return -log(1.-e*.9985)/.6;}
  vec3 skyL(vec3 d,float l){vec2 u=vec2(atan(d.z,d.x)*.15915494+.5,sqrt(clamp(asin(clamp(d.y,0.,1.))*.63661977,0.,1.)));u.y=clamp(u.y,.012,.995);return skyDec(textureLod(uSky,u,l).rgb);}
  uniform sampler2D uE1,uE2;vec3 skyB(vec3 d,float l){vec2 u=vec2(atan(d.z,d.x)*.15915494+.5,sqrt(clamp(asin(clamp(d.y,0.,1.))*.63661977,0.,1.)));return mix(textureLod(uE1,u,0.).rgb,textureLod(uE2,u,0.).rgb,l);}`;
  const FOG = `uniform float uFog;vec3 haze(vec3 c,vec3 d,float D){float f=1.-exp(-pow(D/uFog,1.35));return mix(c,skyB(normalize(vec3(d.x,.022,d.z)),0.),f);}`;

  /* ---------- sky, coast and far sea ---------- */
  const dome = new T.Mesh(new T.SphereGeometry(5000, 48, 24), new T.ShaderMaterial({ uniforms: U, side: T.BackSide, depthWrite: false, vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
    fragmentShader: `${SKY} varying vec3 d;void main(){vec3 v=normalize(d);float a=atan(v.z,v.x)*.15915494+.5,b=fract(a+.5)-.5;vec2 u=vec2(a,sqrt(clamp(asin(clamp(v.y,0.,1.))*.63661977,0.,1.)));u.y=clamp(u.y,.0015,.995);float fa=fwidth(a),fb=fwidth(b);vec2 dx=vec2(fa<fb?dFdx(a):dFdx(b),dFdx(u.y)),dy=vec2(fa<fb?dFdy(a):dFdy(b),dFdy(u.y));
      vec3 c=skyDec(textureGrad(uSky,u,dx,dy).rgb);float s=max(dot(v,uSun),0.);float open=smoothstep(1.2,.3,dot(c,vec3(.3)));c+=uSunE*(smoothstep(.99994,.99997,s)*30.*open+pow(s,900.)*.10+pow(s,90.)*.012);gl_FragColor=vec4(min(c,vec3(60.)),1.);}` })); dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome);
  const coastU = { uMap: { value: null } }, coastM = new T.ShaderMaterial({ uniforms: Object.assign(coastU, { uSky: U.uSky, uSun: U.uSun, uSunE: U.uSunE, uAmb: U.uAmb }), transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`, fragmentShader: `uniform sampler2D uMap;${SKY} varying vec2 u;void main(){vec4 t=texture2D(uMap,u);vec3 c=skyDec(t.rgb);c=mix(c,skyB(vec3(.6,.05,.4),.4),.24*(1.-.5*u.y));gl_FragColor=vec4(c*t.a,t.a);}` });
  let coast;
  function setCoast() {
    if (coast) { scene.remove(coast); coast.geometry.dispose(); coast = null } const t = A['coast_' + sp.id + '.webp']; if (!t) return; t.colorSpace = T.NoColorSpace; t.anisotropy = 8; t.wrapS = T.ClampToEdgeWrapping; t.needsUpdate = true; coastU.uMap.value = t;
    const [a0, a1, e0, e1] = sp.plate.map(v => v * Math.PI / 180), n = 96, m = 10, p = [], u = [], ix = []; for (let i = 0; i <= n; i++)for (let j = 0; j <= m; j++) { const a = mix(a0, a1, i / n), e = mix(e0, e1, j / m); p.push(Math.cos(a) * Math.cos(e) * 4000, Math.sin(e) * 4000, Math.sin(a) * Math.cos(e) * 4000); u.push(i / n, j / m) } for (let i = 0; i < n; i++)for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, b, a + 1, b, b + 1, a + 1) }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); coast = new T.Mesh(g, coastM); coast.renderOrder = -9; coast.frustumCulled = false; scene.add(coast)
  }
  const SEA = `uniform sampler2D uO,uF;uniform vec3 uDeep,uMid;uniform float uW,uTm,uX,uRough;`;
  const SEAF = `vec3 seaC(vec3 p,vec3 V,float D){vec2 q=vec2(p.x+uX,-p.z-uW);       vec2 b=(texture2D(uO,q/64.).rg-.5)*.9*exp(-D*.0016)+(texture2D(uO,q/256.+uTm*.002).rg-.5)*.8+(texture2D(uO,q.yx/512.).gr-.5)*.6;b*=uRough;float sw=q.y*.0449+(texture2D(uO,q/2048.).r-.5)*7.;b.y+=cos(sw)*.09*smoothstep(130.,900.,D);float wc=smoothstep(.70,.80,texture2D(uF,q/90.).r*.6+texture2D(uF,q/23.).r*.25+.18*sin(sw)+(texture2D(uO,q/700.).b-.5)*.5)*exp(-D*.0011)*smoothstep(90.,320.,D)*uRough*.42;vec3 N=normalize(vec3(b.x,1.,-b.y));float nv=max(dot(N,V),.02);float f=.02+.98*pow(1.-nv,5.);f=f/(1.+f*.75);       vec3 Rf=reflect(-V,N);Rf.y=sqrt(Rf.y*Rf.y+.045)+.06;vec3 c=mix((uDeep+uMid*.35)*(uAmb*2.+uSunE*.10),skyB(normalize(Rf),.8),f);vec3 h=normalize(uSun+V);c+=uSunE*pow(max(dot(N,h),0.),260.)*2.2;       c=mix(c,(uSunE*.19+uAmb*1.1),wc);return mix(c,haze(c,-V,D),mix(1.,.55,smoothstep(250.,1800.,D)));}`;
  const sea = new T.Mesh(new T.RingGeometry(40, 8800, 96, 10).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: U, vertexShader: `varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `${SEA}${SKY}${FOG} ${SEAF} varying vec3 p;void main(){vec3 V=cameraPosition-p;float D=length(V);V/=D;gl_FragColor=vec4(seaC(p,V,D),1.);}` })); sea.frustumCulled = false; sea.renderOrder = -5; scene.add(sea);

  /* ---------- foam that stays where it was laid ----------
     The board stamps into a map fixed to the water itself, so the wake is carried up the face with it. */
  const TW = 128, TH = 64, trail = new T.WebGLRenderTarget(1024, 512, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, depthBuffer: false }); U.uTrail.value = trail.texture;
  const flat = new T.OrthographicCamera(0, 1, 1, 0, -1, 1), fadeS = new T.Scene(), stampS = new T.Scene();
  const fadeM = new T.ShaderMaterial({ uniforms: { k: { value: new T.Vector2() } }, vertexShader: `void main(){gl_Position=vec4(position.xy*2.-1.,0.,1.);}`, fragmentShader: `uniform vec2 k;void main(){gl_FragColor=vec4(k,0.,0.);}`, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendEquation: T.ReverseSubtractEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor });
  { const g = new T.PlaneGeometry(1, 1); g.translate(.5, .5, 0); const m = new T.Mesh(g, fadeM); m.frustumCulled = false; fadeS.add(m) }
  const SMAX = 420, sg = new T.InstancedBufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); sg.setIndex([0, 1, 2, 0, 2, 3]); const sA = new T.InstancedBufferAttribute(new Float32Array(SMAX * 4), 4), sB = new T.InstancedBufferAttribute(new Float32Array(SMAX * 4), 4); sg.setAttribute('a', sA); sg.setAttribute('b', sB);
  const stampM = new T.ShaderMaterial({ uniforms: { uN: U.uN }, vertexShader: `attribute vec4 a,b;varying vec2 q,w;varying vec2 k;void main(){float c=cos(b.x),s=sin(b.x);vec2 p=position.xy*a.zw;p=vec2(p.x*c-p.y*s,p.x*s+p.y*c)+a.xy;q=position.xy;w=p;k=b.yz;gl_Position=vec4(p/vec2(${TW}.,${TH}.)*2.-1.,0.,1.);}`, fragmentShader: `uniform sampler2D uN;varying vec2 q,w;varying vec2 k;void main(){float r=length(q);float f=smoothstep(1.,.15,r+.55*(texture2D(uN,w*.42).r-.5)+.5*(texture2D(uN,w*1.31).a-.5))*(.72+.5*texture2D(uN,w*.19).b);gl_FragColor=vec4(k*f,0.,0.);}`, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor });
  const stampMesh = new T.Mesh(sg, stampM); stampMesh.frustumCulled = false; stampS.add(stampMesh); let sn = 0;
  function stamp(x, f, w, l, rot, foam, fresh) { x = ((x % TW) + TW) % TW; f = ((f % TH) + TH) % TH; const e = Math.max(w, l); for (let i = -1; i < 2; i++)for (let j = -1; j < 2; j++) { const X = x + i * TW, Y = f + j * TH; if (X < -e || X > TW + e || Y < -e || Y > TH + e || sn >= SMAX) continue; sA.setXYZW(sn, X, Y, w, l); sB.setXYZW(sn, rot, foam, fresh, 0); sn++ } }
  let trailClean = true; const wash = [];

  /* ---------- the wave ---------- */
  const xs = []; { let x = -1, w = .7; const neg = []; while (x > -420) { neg.push(x); x -= w; if (x < -46) w *= 1.11 } neg.reverse(); xs.push(...neg); x = -.3; w = .7; while (x < 1500) { xs.push(x); x += w; if (x > 40) w *= 1.08 } }
  const nx = xs.length, pos = new Float32Array(nx * NC * 3), idx = new Uint32Array((nx - 1) * (NC - 1) * 6);
  for (let i = 0, o = 0; i < nx; i++)for (let j = 0; j < NC; j++) { pos[o++] = xs[i]; pos[o++] = j; pos[o++] = TAU[j] }
  for (let i = 0, o = 0; i < nx - 1; i++)for (let j = 0; j < NC - 1; j++) { const a = i * NC + j, b = a + NC; idx[o++] = a; idx[o++] = b; idx[o++] = a + 1; idx[o++] = b; idx[o++] = b + 1; idx[o++] = a + 1 }
  const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.BufferAttribute(pos, 3)); wg.setIndex(new T.BufferAttribute(idx, 1));
  const water = new T.Mesh(wg, new T.ShaderMaterial({ uniforms: U, side: T.DoubleSide, vertexShader: `
  uniform highp sampler2D uT1,uT2;uniform sampler2D uN,uSw;uniform float uX,uD,uH,uLs,uW,uTm,uChop,uHol;
  varying vec3 vP,vN,vTx,vTs;varying vec4 vI;varying vec2 vQ;varying float vB;
  void main(){
    float X=position.x,tau=position.z;int j=int(position.y+.5);
    float r=clamp((((X+uD)/uLs)-(${D0.toFixed(1)}))/${DS.toFixed(2)},0.,${(NR - 1.001).toFixed(3)});int i=int(r);float f=r-float(i);
    vec4 a=mix(texelFetch(uT1,ivec2(j,i),0),texelFetch(uT1,ivec2(j,i+1),0),f),b=mix(texelFetch(uT2,ivec2(j,i),0),texelFetch(uT2,ivec2(j,i+1),0),f);
    vQ=vec2(X+uX,a.z*uH-uW);
    vec3 Ts=normalize(vec3(0.,b.y,b.x)),Tx=normalize(vec3(1.,uH/uLs*b.w,uH/uLs*b.z)),n=normalize(cross(Tx,Ts));
    vec3 p=vec3(X,a.y*uH,a.x*uH);float k=a.w;
    float bm=tau<6.?mix(.6,1.,smoothstep(6.,3.,tau)):tau<19.?mix(1.,.5,smoothstep(6.,11.,tau)):1.;
    p+=n*uChop*bm*(textureLod(uSw,vQ/64.,0.).r+.45*textureLod(uSw,vQ/25.6+vec2(.3,.6),0.).r);
    // broken water: lobes on lobes, rolling forward
    float br=smoothstep(3.92,4.75,k)*smoothstep(5.2,7.2,tau)*smoothstep(27.,21.5,tau);
    vec2 bq=vQ+vec2(0.,uTm*2.2);float l1=1.-abs(textureLod(uN,bq/36.5714,0.).r*2.-1.),l2=1.-abs(textureLod(uN,bq/14.6286+.4,0.).g*2.-1.),l3=textureLod(uN,bq/6.0952,0.).b;
    float lobe=l1*.55+l2*.30+l3*.15;vB=lobe;
    p+=n*br*(lobe-.30)*uH*.52*(1.-.6*smoothstep(5.,7.,k));
    // the lip never throws as a ruler edge: it sags, frays and pulses along its length
    float lp=smoothstep(14.2,17.,tau)*smoothstep(20.5,17.,tau)*smoothstep(.75,2.,k)*(1.-br);
    float e1=textureLod(uN,vec2(vQ.x/26.9474,uTm*.04),2.5).r-.5,e2=textureLod(uN,vec2(vQ.x/7.0137,uTm*.10+.3),4.2).g-.5;
    p+=lp*uH*(e1*vec3(0.,.12,.17)+e2*vec3(0.,.05,.07));
    float cr=smoothstep(12.5,14.5,tau)*smoothstep(23.5,20.,tau)*(1.-lp);float c3=textureLod(uN,vQ/vec2(5.12,9.1429),4.4).b-.5,c4=textureLod(uN,vQ/vec2(18.2857,32.),2.8).g-.5;p.y+=cr*(c3*.018+c4*.05)*uH*smoothstep(-.8,.9,k);{float q0=vQ.x*.0122718,w1=(sin(q0*5.)+sin(q0*8.+1.7)+.7*sin(q0*13.+4.1))*.20,w2=(sin(q0*21.+.6)+sin(q0*34.+2.9)+.8*sin(q0*55.+5.2))*.17,w=smoothstep(12.6,16.,tau)*smoothstep(26.,20.,tau);p+=w*uH*(w1*vec3(0.,.10,.17)+w2*vec3(0.,.045,.085));}
    vP=p;vN=n;vTx=Tx;vTs=Ts;vI=vec4(tau,k,br,a.y);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`, fragmentShader: `
  uniform sampler2D uN,uO,uRib,uF,uTrail,uMir;uniform highp sampler2D uShT;uniform mat4 uShM;uniform vec3 uDeep,uMid,uGlow,uRid;uniform vec2 uRes;uniform float uTm,uH,uHol,uFace,uShOn,uRough,uW,uX;
  ${SKY}${FOG}${SEAF}
  varying vec3 vP,vN,vTx,vTs;varying vec4 vI;varying vec2 vQ;varying float vB;
  float up(vec4 c){return dot(c,vec4(1.,1./255.,1./65025.,1./16581375.)*255./256.);}
  float shade(vec3 p){float dr=distance(p,uRid);if(uShOn<.5||dr>6.)return 1.;vec4 s=uShM*vec4(p,1.);vec3 c=s.xyz/s.w;if(any(lessThan(c.xy,vec2(.01)))||any(greaterThan(c.xy,vec2(.99)))||c.z>1.)return 1.;float o=0.;vec2 t=vec2(1.6/1024.);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)o+=step(c.z-.004,up(texture2D(uShT,c.xy+vec2(float(i),float(j))*t)));return mix(o/9.,1.,smoothstep(2.5,6.,dr));}
  void main(){
    float tau=vI.x,k=vI.y,br=vI.z,y=vI.w;vec3 V=cameraPosition-vP;float D=length(V);V/=D;
    float face=smoothstep(6.,8.5,tau)*smoothstep(20.5,15.,tau),lipT=smoothstep(11.,17.,tau)*smoothstep(23.,18.,tau);
    float n16=exp(-D*.028),n40=exp(-D*.011);
    vec4 nA=texture2D(uN,vQ/64.),nB=texture2D(uN,vQ/20.48);
    // what the board has done to the water
    vec2 tq=vQ/vec2(${TW}.,${TH}.);vec4 tr=max(texture2D(uTrail,tq),0.);float wk=clamp(tr.r,0.,1.2),fr_=clamp(tr.g,0.,1.);
    // surface detail: long chop, short chop, and ribs pulled up the face by the flow
    vec3 o1=texture2D(uO,vQ/51.2+vec2(uTm*.004,0.)).rgb,o2=texture2D(uO,vQ.yx/vec2(16.,14.2222)+vec2(uTm*.012,-uTm*.008)).rgb,o3=texture2D(uO,vQ/vec2(4.2667,5.12)+vec2(-uTm*.03,uTm*.02)).rgb,o4=texture2D(uO,vQ/vec2(1.28,1.4222)+uTm*.04).rgb;
    vec3 r1=texture2D(uRib,vQ/vec2(9.3091,42.6667)).rgb,r2=texture2D(uRib,vQ/vec2(3.5310,18.2857)+.31).rgb;
    float flatW=1.-face;
    vec2 bp=(o1.rg-.5)*mix(.30,.46,flatW)+(o2.gr-.5)*mix(.32,.50,flatW)*mix(.45,1.,n40)+(o3.rg-.5)*mix(.58,.46,flatW)*mix(.25,1.,n40)+(o4.rg-.5)*.44*n16;
    bp+=((r1.rg-.5)*.50*mix(.5,1.,n40)*(.35+1.1*nA.b)+(r2.rg-.5)*.62*mix(.25,1.,n40)*(.3+1.2*nA.r))*face*vec2(1.,.5);
    bp*=uRough;bp+=(texture2D(uF,vQ/3.2).r-.5)*fr_*.5;
    float nv0=max(dot(normalize(vN),V),0.);vec3 dN=vTx*bp.x+vTs*bp.y;float dv=dot(dN,V);float sx=1.+dv/max(nv0,.03),sq=(sx+sqrt(sx*sx+.30))/2.1402;dN*=abs(dv)<2e-4?.90:clamp((sq-1.)*max(nv0,.03)/dv,0.,1.);vec3 N=normalize(vN+dN);float nv=clamp(max(nv0,.03)*sq,.015,1.);
    float sh=shade(vP);
    float pitch=smoothstep(.5,1.5,k)*(1.-br),tube=smoothstep(2.35,3.,k)*smoothstep(4.5,3.9,k);
    // ---- where the foam is
    float crest=smoothstep(12.6,16.5,tau)*smoothstep(23.,18.5,tau);
    float f=uFace*2.6*smoothstep(.50,.95,nA.g*.8+nB.r*.28)*mix(1.,.45,face);
    f+=crest*mix(.10,.44,smoothstep(.1,1.6,k))*(.55+.9*nB.g);
    f+=pitch*smoothstep(15.4,17.,tau)*smoothstep(19.8,17.3,tau)*.62;
    f=max(f,smoothstep(2.6,3.2,k)*smoothstep(4.4,5.7,tau)*smoothstep(7.6,6.3,tau)*mix(.7,1.02,uHol));
    f=max(f,br*1.3);f=max(f,smoothstep(3.7,4.7,k)*smoothstep(3.,5.6,tau)*smoothstep(27.5,22.5,tau));
    f=max(f,smoothstep(1.2,3.2,k)*smoothstep(18.,20.,tau)*smoothstep(27.,21.5,tau)*.66*(.6+.7*nA.r));
    // veins: old foam from the last wave, dragged up the face in branching threads
    float vein=smoothstep(.52,.78,nA.b+.22*nB.r)*face*smoothstep(-.5,2.2,k)*uFace*3.4;
    float cur=smoothstep(.9,1.8,k)*(1.-br)*smoothstep(13.,16.,tau)*smoothstep(24.,20.5,tau);vec2 fq=vQ/12.8,fs=vQ/vec2(10.6667,42.6667);float fA=mix(texture2D(uF,fq).r,texture2D(uF,fs).r,face),fB=texture2D(uF,vQ/vec2(4.2667,mix(4.2667,10.6667,face))+.37).r,fC=texture2D(uF,vQ/1.7778+.11).r;
    if(cur>0.){float ca=texture2D(uN,vec2(vQ.x/6.0952,vQ.y/85.3333)).a*.5+texture2D(uN,vec2(vQ.x/1.9692,vQ.y/28.4444)).g*.32+texture2D(uN,vec2(vQ.x/.7314,vQ.y/12.8)).b*.18;fA=mix(fA,ca*1.02,cur*.90);fB=mix(fB,texture2D(uN,vec2(vQ.x/2.6122,vQ.y/21.3333)).r,cur*.85);}
    float web=fA*.50+fB*.33+fC*.17*n40+.085*(1.-n40);web=web*1.06+(nA.a-.5)*.16;
    f=max(f,vein*(.30+.42*smoothstep(.55,.95,fA)));
    float fI=texture2D(uF,vQ/5.12+.2).r*.55+texture2D(uF,vQ/2.0480+.6).r*.45;float wm=smoothstep(.06,.5,wk);web=mix(web,fI*1.02,wm);f=max(f,wk*(.80+.25*fI));
    float th=1.03-f,soft=mix(.12,.24,smoothstep(20.,140.,D)),fm=smoothstep(th-.02,th+soft,web)*smoothstep(.02,.16,f);fm=max(fm,smoothstep(.92,1.15,f));fm=max(fm,fr_*smoothstep(.30,.75,fB*.6+fC*.4+fr_*.35));
    float under=smoothstep(th-.34,th+.10,web)*smoothstep(.10,.45,f)*(1.-fm); // drowned bubbles
    // shredded curtain
    float tip=1.-abs(tau-17.),cov=1.;
    if(tip>0.&&k>1.1&&br<.35){float s1=texture2D(uN,vec2(vQ.x/8.9825,vQ.y/46.5455+uTm*.10)).g,s2=texture2D(uN,vec2(vQ.x/2.2958,vQ.y/18.963+uTm*.22)).a;float s=s1*.55+s2*.45;float cu_=tip*mix(.52,.66,smoothstep(1.5,3.,k));cov=smoothstep(cu_-.045,cu_+.045,s);if(cov<.02)discard;fm=max(fm,smoothstep(.10,.75,tip)*(.55+.45*s2));}
    // ---- light in the water
    vec3 E=uSunE*sh*max(dot(N,uSun),0.)*.55+uAmb*3.14;
    float cav=1.-tube*smoothstep(5.8,8.,tau)*smoothstep(17.5,14.5,tau)*.45;
    float lift=clamp(.12+.88*smoothstep(.05,1.,y)*face+.20*(o1.b-.5)*2.,0.,1.);
    vec3 body=mix(uDeep,uMid,lift*(.84+.32*r1.b));
    vec3 col=body*(uAmb*3.0+uSunE*.115)*cav;
    // sun through the thin upper wave: brightest looking into it
    float thin=clamp(lipT*mix(.22,1.,pitch)+.55*pow(clamp(y,0.,1.05),3.)*face*smoothstep(-.6,1.2,k)+.30*tube*smoothstep(8.,12.,tau)*smoothstep(18.,15.,tau),0.,1.2);
    float back=pow(clamp(dot(-V,normalize(uSun*vec3(1.,.55,1.)))*.5+.5,0.,1.),2.4);
    vec3 rb=texture2D(uRib,vQ/vec2(51.2,102.4)+.17).rgb;float rib=(.76+.26*r1.b+.20*r2.b)*(.74+.48*smoothstep(.1,.9,rb.b*.30+nA.a*.70));
    col+=uGlow*thin*(uSunE*.085*(.35+1.5*back)*mix(1.,sh,.5)+uAmb*.55)*rib;
    // mirror of the sky, rougher with distance
    vec3 Rf=reflect(-V,N);float lod=mix(.55,1.,smoothstep(3.,60.,D))*(1.-.45*face);float inTube=tube*smoothstep(5.6,7.5,tau)*smoothstep(17.3,15.,tau);
    float upw=smoothstep(-.55,.30,Rf.y);vec3 sk=skyB(normalize(vec3(Rf.x,sqrt(Rf.y*Rf.y+mix(.045,.012,face))+mix(.06,.02,face),Rf.z)),lod);vec3 rc=mix(body*(uAmb*3.+uSunE*.10)*1.1,sk,upw*(1.-.80*inTube));
    float fr=.02+.98*pow(1.-nv,5.);fr=mix(fr,.02+.98*pow(1.-max(dot(normalize(vN),V),.03),4.)*.72,.45*flatW);fr=fr/(1.+fr*mix(1.15,.75,n40));
    // the surfer's reflection
    vec2 mu=gl_FragCoord.xy/uRes+(bp-(o4.rg-.5)*.44)*vec2(.010,.020);vec2 mo=vec2(3.,7.)/uRes;vec4 mr=(texture2D(uMir,mu)*2.+texture2D(uMir,mu+mo)+texture2D(uMir,mu-mo)+texture2D(uMir,mu+mo*vec2(-1.6,1.6))+texture2D(uMir,mu+mo*vec2(1.6,-1.6)))/6.;float nearR=smoothstep(7.,2.,distance(vP,uRid))*smoothstep(13.,6.,D);
    col=mix(col,rc,fr);col=mix(col,mix(vec3(dot(mr.rgb/max(mr.a,.01),vec3(.33))),body*(uAmb*2.),.45),mr.a*nearR*clamp(fr*1.6+.05,0.,.42)*(1.-fm)*clamp(1.55-uRough*.75,.3,1.));
    vec3 h=normalize(uSun+V);float ndh=max(dot(N,h),0.);float sp=pow(ndh,mix(120.,620.,n40))*mix(1.2,4.2,n40)*(1.-.55*face);col+=uSunE*sp*fr*7.*sh*(1.-.85*inTube);
    vec3 bub=mix(uGlow,vec3(.55,.72,.74),.35)*(uSunE*.075*sh+uAmb*1.1);col=mix(col,bub,clamp(under,0.,1.)*.55);
    // ---- foam is a rough white solid with its own shadows
    vec3 Nf=normalize(vN+vTx*((o3.r-.5)*1.1+(fA-.5)*.5+(o4.r-.5)*.9*n16)+vTs*((o3.g-.5)*1.1-(fB-.5)*.5+(o4.g-.5)*.9*n16));
    float hgt=mix(1.,.42+.75*smoothstep(.10,.85,vB)*(.62+.5*fB),br);
    vec3 fo=vec3(.90,.93,.94)*(uSunE*.275*sh*(max(dot(Nf,uSun),0.)*.80+max(-dot(Nf,uSun),0.)*.34+.08)+uAmb*1.25)*(.52+.42*fB+.22*fC+.18*(tip>0.?texture2D(uN,vec2(vQ.x/1.2047,vQ.y/16.+uTm*.3)).a:.5))*hgt*mix(1.,.62,inTube)*cav;
    fo+=uGlow*lipT*(uSunE*.045*(.4+back)+uAmb*.4)*(.5+.6*r1.b);float dens=(1.-.74*lipT*smoothstep(1.2,2.4,k)*(1.-br)*(1.-smoothstep(.50,.78,web))*smoothstep(0.,.8,abs(tau-17.)*.5))*clamp(fm*mix(.80,1.,smoothstep(.5,1.,f)),0.,1.);col=mix(col,fo,dens);
    col=haze(clamp(col,0.,40.),-V,D);{float e=max(max(smoothstep(-3.2,-6.,vP.z/uH),smoothstep(3.2,6.,vP.z/uH)),smoothstep(95.,150.,abs(vP.x)))*smoothstep(.12,.03,y);if(e>0.)col=mix(col,seaC(vP,V,D),e);}if(any(isnan(col))||any(isinf(col)))col=body*.2;gl_FragColor=vec4(col,cov);
  }` })); water.material.alphaToCoverage = true; water.frustumCulled = false; scene.add(water);

  /* ---------- light for the solid models ---------- */
  const sunL = new T.DirectionalLight(0xffffff, 1); scene.add(sunL, sunL.target); rd.shadowMap.enabled = true; rd.shadowMap.type = T.PCFShadowMap; sunL.castShadow = true; sunL.shadow.mapSize.set(1024, 1024); Object.assign(sunL.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 4, far: 90 }); sunL.shadow.bias = -.0005; sunL.shadow.normalBias = .010;
  const fill = new T.HemisphereLight(0xffffff, 0x224455, 0); scene.add(fill);
  const pm = new T.PMREMGenerator(rd), envS = new T.Scene(); envS.add(new T.Mesh(new T.SphereGeometry(50, 48, 32), new T.ShaderMaterial({ uniforms: U, side: T.BackSide, vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `uniform vec3 uMid,uGlow;${SKY} varying vec3 d;void main(){vec3 v=normalize(d);vec3 w=mix(uMid,uGlow,.30)*(uAmb*3.+uSunE*.12);vec3 c=mix(w,skyL(v,1.),smoothstep(-.05,.05,v.y));gl_FragColor=vec4(min(c,vec3(12.)),1.);}` }))); let envRT;

  // --- models made in Blender: surfer (rigged), board, jet ski, helmet ---
  const tl=(m,cs=T.SRGBColorSpace)=>{const t=A[m];t.colorSpace=cs;t.flipY=false;t.anisotropy=8;return t};
  const rider=new T.Group();rider.matrixAutoUpdate=false;scene.add(rider);
  const boardG=new T.Group();boardG.matrixAutoUpdate=false;scene.add(boardG);
  const prep=(o,f)=>{o.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=true;m.frustumCulled=false;f?.(m)}});return o};
  boardG.add(prep(A['board.json'].scene,m=>{if(m.material.name==='BoardArt'){m.material.map=tl('board.jpg');m.material.roughness=.16}m.material.side=T.DoubleSide}));
  const sNorm=tl('s_norm.jpg',T.NoColorSpace),sOrm=tl('s_orm.jpg',T.NoColorSpace);
  const kit=map=>new T.MeshStandardMaterial({map,normalMap:sNorm,normalScale:new T.Vector2(1.25,1.25),roughnessMap:sOrm,roughness:.92,aoMap:sOrm,aoMapIntensity:.9,side:T.DoubleSide,envMapIntensity:1});
  const t1=v3(),t2=v3(),t3=v3(),m4=new T.Matrix4(),e1=v3(),e2=v3(),e3=v3(),q9=new T.Quaternion();
  // orientation whose first axis is d and second axis leans toward s
  const axes=(d,s)=>{e1.copy(d).normalize();e2.copy(s).addScaledVector(e1,-e1.dot(s)).normalize();e3.crossVectors(e1,e2);return new T.Quaternion().setFromRotationMatrix(m4.makeBasis(e1,e2,e3))};
  const UP=v3(0,1,0);
  /* The rig is solved here rather than played back: each bone gets a position and a turn
     away from its rest pose, so the body answers the wave instead of looping a clip. */
  function makeRig(src,map,sil){
    src.updateMatrixWorld(true);let mesh;src.traverse(o=>{if(o.isSkinnedMesh)mesh=o});const r={P:{},rest:{},bone:{},A:{},mesh};
    for(const b of mesh.skeleton.bones){const n=b.name;r.bone[n]=b;r.rest[n]=b.matrixWorld.clone();r.P[n]=v3().setFromMatrixPosition(b.matrixWorld);r.A[n]={p:v3(),q:new T.Quaternion()}}
    mesh.removeFromParent();for(const b of mesh.skeleton.bones){b.matrixAutoUpdate=false}
    mesh.material=kit(map);mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.bind(mesh.skeleton,new T.Matrix4());mesh.bindMode='attached';
    const P=r.P,L=(a,b)=>P[a].distanceTo(P[b]);r.r0={};
    for(const s of ['L','R']){const S=P['uarm'+s],E=P['farm'+s],H=P['hand'+s],d=t1.subVectors(H,S).normalize().clone(),pole=v3().subVectors(E,S);pole.addScaledVector(d,-pole.dot(d)).normalize();
      r.r0['uarm'+s]=axes(v3().subVectors(E,S),pole).invert();r.r0['farm'+s]=axes(v3().subVectors(H,E),pole).invert();r['a1'+s]=L('uarm'+s,'farm'+s);r['a2'+s]=L('farm'+s,'hand'+s);
      const k=v3(0,0,1);r.r0['thigh'+s]=axes(v3().subVectors(P['shin'+s],P['thigh'+s]),k).invert();r.r0['shin'+s]=axes(v3().subVectors(P['foot'+s],P['shin'+s]),k).invert();r['l1'+s]=L('thigh'+s,'shin'+s);r['l2'+s]=L('shin'+s,'foot'+s)}
    r.set=(n,p,q)=>{r.A[n].p.copy(p);r.A[n].q.copy(q)};
    r.at=(n,c)=>v3().subVectors(P[c],P[n]).applyQuaternion(r.A[n].q).add(r.A[n].p); // where child joint c sits when n is posed
    return r}
  const bodyQ=(up,front)=>{const u=up.clone().normalize(),f=front.clone().addScaledVector(u,-u.dot(front)).normalize(),l=v3().crossVectors(u,f);return new T.Quaternion().setFromRotationMatrix(m4.makeBasis(l,u,f))};
  function limb(r,a,b,c,start,target,pole,l1,l2,s){
    t1.subVectors(target,start);let d=t1.length();const m=(l1+l2)*.992;if(d>m)d=m;d=Math.max(d,Math.abs(l1-l2)+.03);t1.normalize();
    const x=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-x*x));t2.copy(pole).addScaledVector(t1,-pole.dot(t1)).normalize();
    const el=v3().copy(start).addScaledVector(t1,x).addScaledVector(t2,h),en=v3().copy(start).addScaledVector(t1,d),po=t2.clone();
    r.set(a+s,start,axes(v3().subVectors(el,start),po).multiply(r.r0[a+s]));r.set(b+s,el,axes(v3().subVectors(en,el),po).multiply(r.r0[b+s]));return en}
  function solve(r,o){
    const h=bodyQ(o.up0,o.front0),c=bodyQ(o.up1,o.front1);r.set('hips',o.hip,h);
    r.set('spine',r.at('hips','spine'),h.clone().slerp(c,.5));r.set('chest',r.at('spine','chest'),c);
    const hd=bodyQ(o.headUp,o.look);r.set('neck',r.at('chest','neck'),c.clone().slerp(hd,.5));r.set('head',r.at('neck','head'),hd);
    for(const s of ['L','R']){
      r.set('clav'+s,r.at('chest','clav'+s),c);
      const hand=limb(r,'uarm','farm','hand',r.at('clav'+s,'uarm'+s),o['hand'+s],o['elbow'+s],r['a1'+s],r['a2'+s],s);r.set('hand'+s,hand,r.A['farm'+s].q);
      const f=o['foot'+s],an=limb(r,'thigh','shin','foot',r.at('hips','thigh'+s),f.p,f.knee,r['l1'+s],r['l2'+s],s),fq=bodyQ(f.up||UP,f.dir);r.set('foot'+s,an,fq);r.set('toe'+s,r.at('foot'+s,'toe'+s),fq)}
  }
  const mb=new T.Matrix4(),ONE=v3(1,1,1);
  function placeRig(r,world){for(const n in r.bone){const a=r.A[n],P=r.P[n];t1.copy(P).applyQuaternion(a.q);mb.compose(t2.subVectors(a.p,t1),a.q,ONE);r.bone[n].matrixWorld.copy(world).multiply(mb).multiply(r.rest[n])}}
  const body=makeRig(A['surfer.json'].scene,tl('s_base.jpg'));rider.add(body.mesh);

  const J={hip:v3(-.06,.86,.1),hf:v3(.7,1.2,-.2),hb:v3(-.7,1.2,-.1),yaw:.4},O={hip:J.hip,up0:v3(),up1:v3(),front0:v3(),front1:v3(),headUp:v3(),look:v3(1,-.1,-.3),handR:J.hf,handL:J.hb,elbowR:v3(),elbowL:v3(),
    footR:{p:v3(.335,.152,.075),dir:v3(.42,0,-1),knee:v3(.45,.25,-1)},footL:{p:v3(-.435,.138,.07),dir:v3(-.10,0,-1),knee:v3(.40,.10,-1)}};
  const F0={R:O.footR.p.clone(),L:O.footL.p.clone()};
  function pose(dt,tm){
    const tube=S.tube>0,air=!!S.air,tow=G.mode==='tow',wip=G.mode==='wipe'||G.mode==='over'&&S.why,l=clamp(S.lean,-1,1),cr2=wip?.6:air?.8:tube?.9:clamp(.60+.34*Math.abs(l)+.45*(S.tk||0)+.15*(S.st||0));
    S.crouch+=(cr2-S.crouch)*Math.min(1,dt*7);const c=S.crouch,f=Math.min(1,dt*8),rough=Math.min(1,S.v/22);
    const bob=(Math.sin(tm*9.1)*.010+Math.sin(tm*14.7+1)*.006)*rough;
    // the board chatters over the water and the knees soak it up; l>0 leans right, away from the wave
    J.hip.lerp(t3.set(-.055-.09*(S.st||0)+.06*(S.tk||0),mix(.90,.50,c)+bob,.055+.045*c+l*.13),f);
    const hf=air?t3.set(.42,.34,.24):tow?t3.set(.62,.98,-.20):tube?t3.set(.60,.92,-.16):t3.set(.72-.06*c,mix(1.02,.84,c)+l*.10+bob*2,-.34+l*.42);if(save.cam===2&&!tow)hf.set(-.15,.72,-.50);J.hf.lerp(hf,f);
    const hb=air?t3.set(-.72,1.30,-.42):tow?t3.set(.58,.96,-.24):tube||S.st>.3?t3.set(-.50,.90,-.74):t3.set(-.70-.04*Math.abs(l),mix(1.22,1.10,c)-l*.16-bob*3,-.20+l*.40);J.hb.lerp(hb,f);
    if(wip){const w=S.wipeT*9;J.hf.set(.45+.3*Math.sin(w),1.25+.3*Math.cos(w*1.3),.35*Math.sin(w*.8));J.hb.set(-.45+.3*Math.sin(w*1.1+2),1.2+.35*Math.cos(w*.9+1),.35*Math.sin(w*1.2+2));O.footR.p.set(.22+.2*Math.sin(w*.8),.15+.18*Math.sin(w*1.1),.1+.2*Math.cos(w));O.footL.p.set(-.25+.2*Math.sin(w+1),.18+.18*Math.cos(w*.9),.1+.2*Math.sin(w*1.2))}
    else{O.footR.p.copy(F0.R);O.footL.p.copy(F0.L)}
    J.yaw+=((tow?.95:tube?.75:.42-l*.45)-J.yaw)*f;const y0=J.yaw*.45,y1=J.yaw,ln=mix(.30,.92,c)+(S.tk||0)*.16;
    O.front0.set(Math.sin(y0),0,-Math.cos(y0));O.front1.set(Math.sin(y1),0,-Math.cos(y1));
    const vz=air||wip?0:clamp(S.upz||0,-.8,.8);O.up0.set(0,1,l*.14+vz*.12).addScaledVector(O.front0,ln*.55);O.up1.set(tow?-.22:0,1,l*.26+vz*.26).addScaledVector(O.front1,ln);
    O.look.set(1,-.10-.05*c,-.28+l*.35);O.headUp.set(.05,1,-.08+l*.12);
    O.elbowR.set(.1,-1,.5);O.elbowL.set(-.2,-1,.45);solve(body,O)}

  const ski=new T.Group();ski.matrixAutoUpdate=false;scene.add(ski);const skiB=new T.Group();ski.add(skiB);skiB.add(prep(A['ski.json'].scene));
  const driver=makeRig(A['driver'].scene,tl('s_driver.jpg'));scene.add(driver.mesh);
  {const X=v3(1,0,0);solve(driver,{hip:v3(-.50,.80,0),up0:v3(.18,1,0),up1:v3(.40,1,.02),front0:X,front1:X,look:v3(1,-.05,.12),headUp:v3(.05,1,0),handR:v3(.21,1.02,.35),handL:v3(.21,1.02,-.35),elbowR:v3(-.3,-.6,1),elbowL:v3(-.3,-.6,-1),footR:{p:v3(-.28,.13,.41),dir:v3(1,0,.12),knee:v3(1,.5,.35)},footL:{p:v3(-.28,.13,-.41),dir:v3(1,0,-.12),knee:v3(1,.5,-.35)}});
   const h=prep(A['helmet.json'].scene);h.position.copy(driver.A.head.p).add(t1.set(-.045,-.012,0));h.rotation.y=-.12;skiB.add(h)}
  const rg=new T.BufferGeometry();rg.setAttribute('position',new T.BufferAttribute(new Float32Array(48),3));const rope=new T.Line(rg,new T.LineBasicMaterial({color:'#ffcf33'}));rope.frustumCulled=false;scene.add(rope);
  const grip=new T.Mesh(new T.CylinderGeometry(.018,.018,.40,10),new T.MeshStandardMaterial({color:'#1a1c1e',roughness:.7}));grip.matrixAutoUpdate=false;grip.frustumCulled=false;scene.add(grip);const palm=n=>v3().copy(body.A[n].p); // hand joints, for the rope



  /* ---------- explosion flipbooks: a fluid simulation lit from six sides ---------- */
  const BMAX = 96, bursts = []; const bg = new T.InstancedBufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); bg.setIndex([0, 1, 2, 0, 2, 3]); const bA = new T.InstancedBufferAttribute(new Float32Array(BMAX * 4), 4), bB = new T.InstancedBufferAttribute(new Float32Array(BMAX * 4), 4), bC = new T.InstancedBufferAttribute(new Float32Array(BMAX * 4), 4); bg.setAttribute('a', bA); bg.setAttribute('b', bB); bg.setAttribute('c', bC);
  const sprayU = Object.assign({}, U, { uSR: { value: new T.Vector2(2, 2) }, uA1: { value: raw('burst1a.webp') }, uB1: { value: raw('burst1b.webp') }, uA2: { value: raw('burst2a.webp') }, uB2: { value: raw('burst2b.webp') }, uAt: { value: raw('splash.jpg') }, uS: { value: 500 }, uNF: { value: new T.Vector2(.14, 9500) } });
  const DEPTH = `uniform highp sampler2D uDepth;uniform vec2 uSR,uNF;float sceneZ(){float z=texture2D(uDepth,gl_FragCoord.xy/uSR).r;return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}`;
  const over = { transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor };
  const burstM = new T.ShaderMaterial({ uniforms: sprayU, ...over, vertexShader: `attribute vec4 a,b,c;varying vec2 u;varying vec4 k;varying vec3 rt,fw,wp;varying float vz,fl;void main(){
      vec3 toC=cameraPosition-a.xyz;vec3 f=normalize(vec3(toC.x,toC.y*.35,toC.z));vec3 r=normalize(cross(vec3(0.,1.,0.),f)),up=cross(f,r);rt=r;fw=f;fl=b.z;u=vec2(position.x*b.z+.5,position.y);
      vec3 p=a.xyz+r*position.x*a.w*c.x+up*(position.y-.06)*a.w*c.y;wp=p;k=vec4(b.x,b.y,b.w,a.w);vec4 v=viewMatrix*vec4(p,1.);vz=-v.z;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `uniform sampler2D uA1,uB1,uA2,uB2,uN,uAt;uniform float uTm;${SKY}${FOG}${DEPTH} varying vec2 u;varying vec4 k;varying vec3 rt,fw,wp;varying float vz,fl;
      vec2 cell(float f){f=clamp(f,0.,35.);return vec2(mod(f,6.),5.-floor(f/6.));}
      void main(){float f0=floor(k.x),t=fract(k.x);vec2 gq=vec2(dot(wp,rt)+k.z*7.,wp.y-k.x*.10);vec4 w1=texture2D(uN,gq*.105),w2=texture2D(uN,gq*.37+.4),w3=texture2D(uN,gq*1.1+.2);vec2 wq=(w1.ar-.5)*.55/k.w+(w2.ar-.5)*.62/k.w+(w3.ar-.5)*.42/k.w+(texture2D(uN,gq*2.7+.6).ar-.5)*.13/k.w;vec2 i=clamp(u+wq*(.6+.8*k.x/35.),.004,.996);vec2 c0=(cell(f0)+i)/6.,c1=(cell(f0+1.)+i)/6.;vec4 A;vec3 B;
        if(k.z<.5){A=mix(texture2D(uA1,c0),texture2D(uA1,c1),t);B=mix(texture2D(uB1,c0).rgb,texture2D(uB1,c1).rgb,t);}else{A=mix(texture2D(uA2,c0),texture2D(uA2,c1),t);B=mix(texture2D(uB2,c0).rgb,texture2D(uB2,c1).rgb,t);}
        float h1=texture2D(uN,gq*.52).a,h2=texture2D(uAt,vec2(fract(gq.x*.31)*.98+.01,.51+fract(gq.y*.155)*.48)).r,h3=texture2D(uN,gq*1.35+.3).g;float gr=h1*.45+h3*.30+h2*.55;float g1=texture2D(uN,vec2(dot(wp,rt)*.21+k.z*.4,wp.y*.21-k.x*.030)).b,g2=texture2D(uAt,fract(vec2(dot(wp,rt)*.16+k.w,wp.y*.16-k.x*.02))*vec2(1.,.5)).r;A.a*=smoothstep(.98,.66,u.y+.16*(g1-.5)+.08*(h1-.5))*smoothstep(0.,.10,u.x)*smoothstep(1.,.90,u.x);float grit=g1*.45+gr*.62;float al=smoothstep(.20,.86,A.a*(.42+.95*grit))*k.y;al=max(al,smoothstep(.50,.80,h2)*smoothstep(.03,.30,A.a)*k.y*.8);float Am=0.;{float ja=k.w+h1*2.;for(int m=0;m<5;m++){vec2 o=vec2(cos(ja),sin(ja))*(.030+.024*float(m));ja+=2.4;vec2 cc=(cell(f0)+clamp(u+wq+o,.004,.996))/6.;Am+=(k.z<.5?texture2D(uA1,cc).a:texture2D(uA2,cc).a)*.2;}}float mst=smoothstep(.02,.55,Am)*(.25+.75*g1)*.30*k.y*smoothstep(.98,.7,u.y);al=al+(1.-al)*mst;al*=smoothstep(0.,.13,u.x+.10*(g1-.5))*smoothstep(1.,.87,u.x-.10*(g1-.5));if(al<.004)discard;float zs=sceneZ();al*=clamp((zs-vz)/(k.w*.16)+.12,0.,1.)*smoothstep(1.5,9.,vz);
        vec3 s=vec3(dot(uSun,rt)*fl,uSun.y,dot(uSun,fw));vec3 q=s*s;float lit=(s.x>0.?A.r:A.g)*q.x+A.b*q.y+(s.z>0.?B.g:B.b)*q.z;float amb=(A.r+A.g+A.b*1.7+B.r*.55+B.g+B.b*.5)/5.75;
        lit=pow(lit,1.35)*(.62+.62*gr);vec3 c=uSunE*.3183*lit*.82+uAmb*3.14*(.16+.50*amb*amb)*vec3(.80,.96,1.10);c*=(.70+.18*g1+.22*gr)*(.62+.50*smoothstep(.12,.66,amb));c+=uSunE*.022*pow(max(dot(normalize(wp-cameraPosition),uSun),0.),6.)*(1.-A.a*.6);
        gl_FragColor=vec4(haze(c,normalize(wp-cameraPosition),vz)*al,al);}` });
  const burstMesh = new T.Mesh(bg, burstM); burstMesh.frustumCulled = false; burstMesh.renderOrder = 1; fx.add(burstMesh);
  function burst(x, y, z, size, life, o = {}) { if (bursts.length >= BMAX) bursts.shift(); bursts.push({ x, y, z, size, life, t: o.t || 0, vx: o.vx || 0, vz: o.vz || 0, vy: o.vy || 0, flip: Math.random() < .5 ? -1 : 1, v: Math.random() < .5 ? 0 : 1, sx: o.sx || R(.95, 1.25), sy: o.sy || R(.85, 1.15), a: o.a || 1, g: o.g || .1, d: 0 }) }

  /* ---------- spindrift: the veil the offshore wind peels off the crest ---------- */
  const VN = 96, VM = 12, ty = new Float32Array(VN), tz = new Float32Array(VN), vp = new Float32Array(VN * VM * 3), vq = new Float32Array(VN * VM * 4), veilG = new T.BufferGeometry(); { const ix = []; for (let i = 0; i < VN - 1; i++)for (let j = 0; j < VM - 1; j++) { const a = i * VM + j, b = a + VM; ix.push(a, b, a + 1, b, b + 1, a + 1) } veilG.setAttribute('position', new T.BufferAttribute(vp, 3)); veilG.setAttribute('q', new T.BufferAttribute(vq, 4)); veilG.setIndex(ix) }
  const veil = new T.Mesh(veilG, new T.ShaderMaterial({ uniforms: sprayU, ...over, side: T.DoubleSide, vertexShader: `attribute vec4 q;varying vec4 k;varying float vz;varying vec3 w,nn;void main(){k=q;w=position;nn=normal;vec4 v=viewMatrix*vec4(position,1.);vz=-v.z;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `uniform sampler2D uN;uniform float uTm;${SKY}${FOG}${DEPTH} varying vec4 k;varying float vz;varying vec3 w,nn;void main(){float x=k.x,v=k.y;
      float a=texture2D(uN,vec2(x/48.-v*.16,v*.22-uTm*.30)).r,b=texture2D(uN,vec2(x/15.-v*.34,v*.34-uTm*.55)).a,c=texture2D(uN,vec2(x/5.-v*.8,v*.62-uTm*.95)).g;
      float n=a*.60+b*.28+c*.12;float al=smoothstep(.30+v*.20,.98,n+.24*(1.-v)*(1.-v))*pow(1.-v,1.25)*smoothstep(0.,.16,v)*k.z*.68;al*=clamp((sceneZ()-vz)/2.5,0.,1.)*smoothstep(1.5,7.,vz);al*=smoothstep(.02,.55,abs(dot(normalize(nn+1e-6),normalize(w-cameraPosition))));if(al<.003)discard;
      vec3 d=normalize(w-cameraPosition);float fs=pow(max(dot(d,uSun),0.),5.);vec3 col=uSunE*.3183*(.52+1.9*fs)+uAmb*2.1;gl_FragColor=vec4(haze(col,d,vz)*al,al);}` })); veil.frustumCulled = false; veil.renderOrder = 0; fx.add(veil);

  /* ---------- droplets ---------- */
  const PM = 3200, P = new Float32Array(PM * 9), pg = new T.BufferGeometry(), pp = new Float32Array(PM * 3), pa = new Float32Array(PM * 4), pw = new Float32Array(PM * 3); let pi = 0; const kind = new Uint8Array(PM);
  pg.setAttribute('position', new T.BufferAttribute(pp, 3)); pg.setAttribute('a', new T.BufferAttribute(pa, 4)); pg.setAttribute('v', new T.BufferAttribute(pw, 3));
  const drops = new T.Points(pg, new T.ShaderMaterial({ uniforms: sprayU, ...over, vertexShader: `attribute vec4 a;attribute vec3 v;uniform float uS;uniform vec2 uSR;varying vec4 q;varying float vz;varying vec3 w;void main(){q=a;w=position;if(dot(v,v)>.01){vec4 e=viewMatrix*vec4(v,0.);q.w=(abs(e.x)+abs(e.y)>.001?atan(e.x,e.y):0.)+a.w*.35;}vec4 m=viewMatrix*vec4(position,1.);vz=-m.z;gl_Position=projectionMatrix*m;float px=a.x*uS/max(.1,vz);gl_PointSize=clamp(px,1.5,300.);q.y*=pow(min(1.,px/1.5),1.6);if(a.z>=4.)q.y*=smoothstep(1.5,5.,vz);q.y*=smoothstep(.7,2.4,vz)*(1.-.92*smoothstep(uSR.y*.09,uSR.y*.26,gl_PointSize));if(a.y<=0.)gl_Position=vec4(2.,2.,2.,1.);}`,
    fragmentShader: `uniform sampler2D uAt;${SKY}${DEPTH} varying vec4 q;varying float vz;varying vec3 w;void main(){vec2 p=gl_PointCoord-.5;float an=q.w;p=mat2(cos(an),-sin(an),sin(an),cos(an))*p;if(max(abs(p.x),abs(p.y))>.5)discard;float mist=step(1.,q.z)*step(q.z,2.),spr=step(2.,q.z)*(1.-step(3.,q.z)),id=floor(fract(q.z)*8.);vec2 u=(vec2(mod(id,4.),floor(id/4.)+mist*2.)+.5+clamp(p,-.49,.49))/4.;u.y=1.-u.y;float n=texture2D(uAt,u,-1.2).r;float er=1.-clamp(q.y*1.7,0.,1.);if(q.z>=4.){vec2 e=(gl_PointCoord-.5);float c=cos(q.w),s=sin(q.w);e=mat2(c,-s,s,c)*e;e.x*=2.6;float d=length(e);n=smoothstep(.5,.05,d)*.8;}float al=q.z>=4.?n*min(1.,q.y):mix(mix(smoothstep(.10+.45*er,.62+.30*er,n),smoothstep(.46+.2*er,.80+.15*er,n),spr)*min(1.,q.y*2.4),smoothstep(.03,.9,n)*q.y,mist)*clamp((sceneZ()-vz)/(.35+q.x*.3)+.15,0.,1.);if(al<.004)discard;
      vec3 d=normalize(w-cameraPosition);float fs=pow(max(dot(d,uSun),0.),6.);vec3 c=uSunE*.3183*(.50+1.5*fs-(gl_PointCoord.y-.5)*.30)*(.75+.5*n)+uAmb*2.;gl_FragColor=vec4(c*al,al);}` })); drops.frustumCulled = false; drops.renderOrder = 2; fx.add(drops);
  function emit(x, y, z, vx, vy, vz, life, size, kd = 0) { const o = pi * 9; P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = vx; P[o + 4] = vy; P[o + 5] = vz; P[o + 6] = life; P[o + 7] = life; P[o + 8] = size; kind[pi] = kd; pa[pi * 4 + 2] = Math.random() * .998 + (kd === 1 || kd === 3 ? 1 : kd === 0 ? 2 : kd === 4 ? 3 : kd === 5 ? 4 : 0); pa[pi * 4 + 3] = kd === 2 || kd === 5 ? R(-.9, .9) : R(6.28); pi = (pi + 1) % PM }
  const pv = { y: 0, z: 0 }, acc = [0, 0, 0, 0, 0, 0], every = (i, rate, dt, fn) => { acc[i] += rate * dt; let n = 0; while (acc[i] >= 1 && n++ < 24) { acc[i]--; fn() } };
  let nextHit = null;

  let topY = 0, topZ = 0; const top = d => { let m = -1; for (let c = C_.F6; c < C_.K0 + 4; c += 3) { look(d, c, q2_); const s = q2_[1] + .62 * q2_[0]; if (s > m && q2_[1] > .3) { m = s; topY = q2_[1] * G.H; topZ = q2_[0] * G.H } } };
  function weather(dt) { // everything the wave itself throws in the air
    const L = G.Ls, H = G.H, sH = Math.sqrt(H / 12), hol = sp.hollow > .6;
    // the lip lands at a fixed point along the wave: one explosion for every stretch it covers
    const step = H * .24, at = hol ? -1.5 : 5; if (nextHit === null || Math.abs(nextHit - (G.Xc + at * L)) > H * 14) { nextHit = G.Xc + at * L; for (let i = 26; i > 0; i--)hit(nextHit - i * step, i * step / Math.max(6, G.vc)) }
    let n = 0; while (nextHit < G.Xc + at * L && n++ < 6) { hit(nextHit, 0); nextHit += step * R(.8, 1.2) }
    function hit(x, age) { const d = (x - G.Xc) / L; pt(Math.max(d, -24), C_.TIP, pv); const z = hol ? pv.z : pv.z + H * .02, s = H * R(1.0, 1.55) * (hol ? 1 : 1.12), life = R(2.3, 3.2) * Math.sqrt(H / 10); if (age < life) burst(x, hol ? -.02 * H : pv.y * .25, z + R(-.1, .1) * H, s, life, { t: age / life, vz: -R(.8, 2.4) * sH, vy: hol ? 0 : 0, vx: R(0, 2), a: 1 }); if (!age) for (let i = 0; i < 9; i++) emit(x + R(-.3, .3) * H, H * R(.02, .25), z + H * R(0, .16), R(-3, 5) * sH, R(7, 15) * sH, R(-1, 5) * sH, R(.8, 1.6), R(1.2, 2.8) * sH, 4); if (Math.random() < .8 && age < 1.6) burst(x + R(-.1, .1) * H, 0, z + H * R(.02, .12), H * R(.42, .72), R(1.0, 1.7) * sH, { t: Math.min(.9, age / 1.5), vz: R(0, 1.5), a: .95 }) }
    // rolling bore behind the curl keeps erupting
    every(0, 13, dt, () => { const d = -30 - Math.pow(Math.random(), 1.5) * 70; pt(d, mix(C_.F1, C_.F6, R()), pv); burst(G.Xc + d * L, pv.y * .55, pv.z + H * .05, H * R(.34, .78), R(1.1, 1.9) * sH, { t: R(0, .12), vz: R(-1, 1.5), vx: R(0, 2), a: .95 }) });
    // drops flung out of each explosion
    every(4, 260, dt, () => { for (let k = 0; k < 5; k++) { const b = bursts[Math.random() * bursts.length | 0]; if (!b || b.t > .5 || b.size < 3 || b.x < G.Xc - 26 * L) continue; const a = R(-1.3, 1.3), q = b.size * (.20 + b.t * .75); emit(b.x + Math.sin(a) * q * .85, b.y + q * (.2 + .85 * Math.cos(a)), b.z + R(-.1, .3) * b.size, Math.sin(a) * R(2, 9) * sH + 1, R(3, 12) * sH * Math.cos(a), R(-1, 5) * sH, R(.5, 1.4), (.05 + .17 * Math.random() ** 2) * sH, 5); return } });
    every(3, 80, dt, () => { for (let k = 0; k < 6; k++) { const b = bursts[Math.random() * bursts.length | 0]; if (!b || b.t > .4 || b.size < 3) continue; const a = R(-1.25, 1.25), q = b.size * (.22 + b.t * .55); emit(b.x + Math.sin(a) * q * .8, b.y + q * (.25 + .8 * Math.cos(a)), b.z + R(-.1, .25) * b.size, Math.sin(a) * R(2, 7) * sH + 1, R(2.5, 8) * sH * Math.cos(a), R(-1, 4) * sH, R(.6, 1.3), R(.9, 2.3) * sH, 4); return } });
    // feathering lip
    every(1, 95, dt, () => { const d = R(-22, 30) * (1 - .5 * Math.random()); pt(d, mix(C_.L1, C_.L6, R()), pv); if (Math.random() > ss(32, 4, d)) return; emit(G.Xc + d * L, pv.y + .1, pv.z, G.vc * .25 + R(-1, 1), R(.5, 3.4) * sH, -sp.c * R(.1, .5), R(.5, 1.2), R(.5, 1.5) * sH, 0) });
    every(5, 70 * sp.wind, dt, () => { const d = R(-16, 34); if (Math.random() > ss(40, 8, d)) return; top(d); emit(G.Xc + d * L, topY + .1, topZ + R(-.3, .5), G.vc * .1 + R(-1, 1), R(2.5, 7.5) * sH, -sp.c * R(.12, .5), R(.7, 1.6), R(.8, 2.4) * sH, 1); for (let i = 0; i < 3; i++) emit(G.Xc + d * L + R(-1, 1), topY + .1, topZ + R(-.2, .6), R(-1, 2), R(2, 8) * sH, -sp.c * R(.05, .45), R(.5, 1.3), (.03 + .09 * Math.random() ** 2) * sH, 5) });
    if (hol) every(2, 26, dt, () => { const d = R(-20, 3); pt(d, C_.TIP, pv); emit(G.Xc + d * L, R(0, .6), pv.z + R(-.3, .8), R(-1, 6), R(3, 9) * sH, R(1, 7), R(.5, 1.1), R(.35, .8) * sH, 0) });
    for (let i = bursts.length - 1; i >= 0; i--) { const b = bursts[i]; b.t += dt / b.life; if (b.t >= 1) { bursts.splice(i, 1); continue } b.x += b.vx * dt; b.z += (b.vz - sp.c * .10 * b.t) * dt; b.y += b.vy * dt }
    for (let i = 0; i < PM; i++) { const o = i * 9; if (P[o + 6] <= 0) { pa[i * 4 + 1] = 0; continue } P[o + 6] -= dt; const k = kind[i], m = (k === 1 ? 1.5 : k === 3 ? .6 : .5) * dt; P[o + 4] -= (k === 1 ? 3 : k === 3 ? 1 : 9.8) * dt; P[o + 5] += (-sp.c * (k === 2 || k === 5 ? .35 : .9) - P[o + 5]) * m * (k === 2 ? .6 : 1); P[o] += P[o + 3] * dt; P[o + 1] += P[o + 4] * dt; P[o + 2] += P[o + 5] * dt;
      const t = 1 - P[o + 6] / P[o + 7]; pp[i * 3] = P[o] - S.x; pp[i * 3 + 1] = P[o + 1]; pp[i * 3 + 2] = P[o + 2]; pa[i * 4] = P[o + 8] * (k === 5 ? 1 : k === 2 ? .45 + 1.25 * Math.sqrt(t) : .6 + 1.1 * t); if (k === 2 || k === 5) { pw[i * 3] = P[o + 3] - S.v * .55; pw[i * 3 + 1] = P[o + 4]; pw[i * 3 + 2] = P[o + 5] } else pw[i * 3] = pw[i * 3 + 1] = pw[i * 3 + 2] = 0; pa[i * 4 + 1] = Math.min(1, t * 10) * (1 - t) * (k === 1 ? .34 : k === 2 ? .42 : k === 3 ? .3 : k === 5 ? 1.6 : .40) }
    pg.attributes.position.needsUpdate = pg.attributes.a.needsUpdate = pg.attributes.v.needsUpdate = true;
    // veil
    const wind = sp.wind; for (let i = 0; i < VN; i++) { top(mix(-40, 42, i / (VN - 1))); ty[i] = topY; tz[i] = topZ } for (let q = 0; q < 6; q++) for (const a of [ty, tz]) { let p0 = a[0]; for (let i = 1; i < VN - 1; i++) { const c = a[i]; a[i] = (p0 + 2 * c + a[i + 1]) / 4; p0 = c } }
    for (let i = 0; i < VN; i++) { const d = mix(-40, 42, i / (VN - 1)); const y0 = ty[i], z0 = tz[i] + .01 * H, X = G.Xc + d * L, k = ss(40, 10, d) * (d < -20 ? ss(-40, -24, d) : 1), e = Math.sin(X * .13 + tk) * .45 + Math.sin(X * .047 + 1) * .45 + Math.sin(X * .37 - tk * 1.7) * .32 + Math.sin(X * .71 + tk * 2.3) * .18; for (let j = 0; j < VM; j++) { const v = j / (VM - 1), o = (i * VM + j) * 3, w = (i * VM + j) * 4; vp[o] = X - S.x - v * H * .25; vp[o + 1] = y0 - .12 + H * (.60 + .26 * e) * wind * k * Math.sin(Math.min(1, v * 1.1) * 1.9); vp[o + 2] = z0 - Math.pow(v, 1.9) * H * (1.25 + .4 * e) * wind; vq[w] = X; vq[w + 1] = v; vq[w + 2] = k * Math.min(1, wind * 1.1); vq[w + 3] = 0 } } veilG.computeVertexNormals(); veilG.attributes.position.needsUpdate = veilG.attributes.q.needsUpdate = true
  }
  const q2_ = new Float64Array(9);

  /* ---------- lens and film ---------- */
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(); quad.frustumCulled = false; qs.add(quad); const VS = `varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`, plain = { depthTest: false, depthWrite: false, blending: T.NoBlending };
  const downM = new T.ShaderMaterial({ ...plain, uniforms: { t: { value: null }, s: { value: null }, px: { value: new T.Vector2() }, first: { value: 0 } }, vertexShader: VS, fragmentShader: `uniform sampler2D t,s;uniform vec2 px;uniform float first;varying vec2 u;vec3 g(vec2 o){vec3 c=texture2D(t,u+o*px).rgb;if(first>.5){vec4 p=texture2D(s,u+o*px);c=c*(1.-p.a)+p.rgb;c=min(c,vec3(24.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(3.6,9.,l);c/=1.+l*.05;}return c;}void main(){vec3 c=g(vec2(0.))*.25+(g(vec2(1.,1.))+g(vec2(-1.,1.))+g(vec2(1.,-1.))+g(vec2(-1.,-1.)))*.125+(g(vec2(2.,0.))+g(vec2(-2.,0.))+g(vec2(0.,2.))+g(vec2(0.,-2.)))*.0625;gl_FragColor=vec4(c,1.);}` });
  const upM = new T.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, uniforms: { t: { value: null }, px: { value: new T.Vector2() } }, vertexShader: VS, fragmentShader: `uniform sampler2D t;uniform vec2 px;varying vec2 u;void main(){vec3 c=texture2D(t,u).rgb*4.;c+=(texture2D(t,u+vec2(px.x,0.)).rgb+texture2D(t,u-vec2(px.x,0.)).rgb+texture2D(t,u+vec2(0.,px.y)).rgb+texture2D(t,u-vec2(0.,px.y)).rgb)*2.;c+=texture2D(t,u+px).rgb+texture2D(t,u-px).rgb+texture2D(t,u+vec2(px.x,-px.y)).rgb+texture2D(t,u+vec2(-px.x,px.y)).rgb;gl_FragColor=vec4(c/16.*.86,1.);}` });
  const F = { t: { value: null }, s: { value: null }, b: { value: null }, uWet: { value: 0 }, uEx: { value: .4 }, uTm: U.uTm, uRes: U.uRes, uLo: { value: v3(1, 1, 1) }, uHi: { value: v3(1, 1, 1) }, uSat: { value: 1.05 }, uRush: { value: 0 }, uSR: { value: new T.Vector2(2, 2) }, uDepth: U.uDepth, uInv: { value: new T.Matrix4() }, uPrev: { value: new T.Matrix4() }, uFlow: { value: new T.Vector4() }, uRid: U.uRid, uShut: { value: 0 }, uUnd: { value: 0 }, uN: U.uN, uF: U.uF, uGlow: U.uGlow, uDeep: U.uDeep };
  const filmM = new T.ShaderMaterial({ ...plain, uniforms: F, vertexShader: VS, fragmentShader: `uniform sampler2D t,s,b;uniform float uWet,uEx,uTm,uSat,uRush;uniform vec2 uRes,uSR;uniform vec3 uLo,uHi;uniform highp sampler2D uDepth;uniform mat4 uInv,uPrev;uniform vec4 uFlow;uniform vec3 uRid;uniform float uShut,uUnd;uniform sampler2D uN,uF;uniform vec3 uGlow,uDeep;varying vec2 u;
    float h(vec2 p);
    vec3 below(vec2 u){float a=uRes.x/uRes.y,T=uTm;vec2 p=(u-.5)*vec2(a,1.);vec2 wq=vec2(texture2D(uN,p*.35+vec2(T*.02,-T*.05)).r,texture2D(uN,p*.35+vec2(.4-T*.03,T*.04)).g)-.5;
      float up=clamp(u.y+wq.y*.25,0.,1.);vec3 c=mix(uDeep*.35,uGlow*vec3(1.1,.85,.85),pow(up,2.2));
      vec2 L=p-vec2(.08,.62);float an=atan(L.x,-L.y);float ray=texture2D(uN,vec2(an*.55,T*.022)).r*.6+texture2D(uN,vec2(an*1.7+.3,T*.05)).a*.4;c+=uGlow*(1.6*smoothstep(.45,.85,ray)*exp(-length(L)*2.1)+1.5*exp(-dot(L,L)*7.));
      float n=texture2D(uN,p*.55+wq*.9+vec2(0.,-T*.10)).r*.5+texture2D(uN,p*1.4+wq*1.6+vec2(T*.05,-T*.21)).a*.3+texture2D(uN,p*3.7+wq*2.+vec2(0.,-T*.4)).g*.2;float cl=smoothstep(.46,.78,n+.10*up)*exp(-max(0.,uUnd-1.)*.30);c=mix(c,vec3(.42,.66,.68)*(.18+1.15*up*up)*(.55+.9*n),cl*.88);
      for(int k=0;k<4;k++){float g=9.+float(k)*9.;vec2 w=p*g+wq*.6+vec2(float(k)*5.3,-T*(1.2+.5*float(k)));vec2 ce=floor(w);float z=h(ce+float(k));if(z>.42)continue;vec2 m=w-ce-.5-.3*vec2(h(ce+2.)-.5,h(ce+5.)-.5);float R=.07+.20*z,d=length(m)/R;c+=(smoothstep(1.,.80,d)*smoothstep(.45,.95,d)*.55+smoothstep(.35,.0,length(m/R-vec2(-.3,.35)))*.8)*mix(uGlow,vec3(.4),.35)*(.3+1.6*up)*1.4;}
      return c;}
    float zl(vec2 q){float z=texture2D(uDepth,q).r;return 1330./(9500.-z*9499.86);}
    vec4 ok(vec4 c){return any(isnan(c))||any(isinf(c))?vec4(0.):c;}
    vec4 spr(vec2 q){float z=zl(q);vec2 p=q*uSR-.5,b=floor(p),f=p-b;vec4 a=vec4(0.);float w=1e-5;for(int i=0;i<2;i++)for(int j=0;j<2;j++){vec2 o=vec2(float(i),float(j)),t=(b+o+.5)/uSR;float k=(i==0?1.-f.x:f.x)*(j==0?1.-f.y:f.y)+.003;k/=.02+min(1.,abs(zl(t)-z)/z*4.);a+=ok(texture2D(s,t))*k;w+=k;}return a/w;}
    vec3 film(vec3 x){x=max(vec3(0.),x);const float a=2.51,b=.03,c=2.43,d=.59,e=.14;return clamp((x*(a*x+b))/(x*(c*x+d)+e),0.,1.);}
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    vec3 scene(vec2 q){vec4 p=texture2D(s,q);return texture2D(t,q).rgb*(1.-p.a)+p.rgb;}
    void main(){vec2 q=u,c=u-.5;float r=dot(c,c);
      vec4 p0=spr(q);if(any(isnan(p0)))p0=vec4(0.);vec3 col=ok(texture2D(t,q)).rgb*(1.-p0.a)+p0.rgb;
      if(uShut>.01){vec4 P=uInv*vec4(q*2.-1.,texture2D(uDepth,q).r*2.-1.,1.);vec3 wp=P.xyz/P.w;float hy=clamp(wp.y/uFlow.w,0.,1.);vec4 R=uPrev*vec4(wp+vec3(uFlow.x,-uFlow.y*hy,uFlow.y*(1.-hy))*1.,1.);vec2 vel=(R.w>0.?(R.xy/R.w*.5+.5-q):vec2(0.))*uShut;float vl=length(vel*uRes);vel*=min(1.,28./max(vl,.01))*smoothstep(1.1,2.2,distance(wp,uRid));
        if(length(vel*uRes)>.8){float j=h(gl_FragCoord.xy+fract(uTm)*37.)-.5;vec3 m=col;float w=1.;for(int i=0;i<8;i++){vec2 o=q+vel*((float(i)+.5+j)/8.-.5);vec4 pp=ok(texture2D(s,o));m+=ok(texture2D(t,o)).rgb*(1.-pp.a)+pp.rgb;w+=1.;}col=m/w;}}if(uRush>.01){vec3 m=col;float w=1.;for(int i=1;i<5;i++){float k=float(i)*.0065*uRush*smoothstep(.04,.40,r);m+=scene(q-c*k);w+=1.;}col=m/w;}
      if(any(isnan(col)))col=uLo*.05;vec3 bl=texture2D(b,q).rgb;if(!any(isnan(bl)))col+=bl*.085;
      if(uUnd>0.)col=mix(col,below(u)/uEx*1.05,smoothstep(0.,1.,min(1.,uUnd*1.4+(texture2D(uN,u*1.3).r-.5)*uUnd)));vec3 x=col*uEx*(1.-r*.30);x=mix(vec3(dot(x,vec3(.2126,.7152,.0722))),x,uSat);x=film(x);
      float L=dot(x,vec3(.3,.6,.1));x*=mix(uLo,uHi,smoothstep(.02,.75,L));x=pow(max(x,vec3(0.)),vec3(1./2.2));x+=(h(gl_FragCoord.xy+fract(uTm)*61.)-.5)*.016;gl_FragColor=vec4(x,1.);}` });
  const pass = (m, rt) => { quad.material = m; rd.setRenderTarget(rt); rd.render(qs, flat) };

  /* ---------- cameras ---------- */
  const cp = v3(-9, 8, 8), cl = v3(8, 4, 0), cq = new Float64Array(9), fw = v3(), nm = v3(), rt = v3(), tx = v3(), ts = v3(), pS = v3(), tm4 = new T.Matrix4(), t0m = new T.Matrix4(), camS = { snap: true, shake: 0, roll: 0, ex: 1 };
  function frameAt(x, col, th, roll, lift, out) {
    look((x - G.Xc) / G.Ls, col, cq); const H = G.H, r = H / G.Ls, tau = TAU[clamp(Math.round(col), 0, NC - 1)];
    tx.set(1, r * cq[7], r * cq[6]).normalize(); ts.set(0, cq[5], cq[4]).normalize(); nm.crossVectors(tx, ts).normalize(); pS.set(x - S.x, cq[1] * H, cq[0] * H).addScaledVector(nm, chop(x, cq[2] * H - G.W, tau));
    fw.copy(tx).multiplyScalar(Math.cos(th)).addScaledVector(ts, Math.sin(th)).normalize(); rt.crossVectors(fw, nm).normalize(); roll += clamp(Math.atan2(rt.y, Math.max(.05, nm.y)), -1.2, 1.2) * .34;
    if (roll) { const c = Math.cos(roll), s = Math.sin(roll); t3.copy(nm).multiplyScalar(c).addScaledVector(rt, s); rt.multiplyScalar(c).addScaledVector(nm, -s); nm.copy(t3) }
    pS.addScaledVector(nm, lift); out.makeBasis(fw, nm, rt); out.setPosition(pS); return pS
  }
  const RS = 1.12; let tk = 0, lastP = v3(), wet = 0;
  function overWater(dn, z) { // height of the lowest water under a point: the floor, never the ceiling of a barrel
    const H = G.H; let pz = 1e9, py = 0; for (let c = 6; c < C_.F6; c += 1.5) { look(dn, c, cq); const zc = cq[0] * H, yc = cq[1] * H; if (zc <= z) { const t = clamp((pz - z) / Math.max(1e-3, pz - zc)); return pz > 1e8 ? yc : mix(py, yc, t) } pz = zc; py = yc } return py }
  function clearFace(dn, p, m) { // keep the lens off the wall in front of it
    const H = G.H; let zw = -1e9; for (let c = C_.F0; c < C_.F7; c += 1.5) { look(dn, c, cq); if (Math.abs(cq[1] * H - p.y) < .07 * H) zw = Math.max(zw, cq[0] * H) } if (zw > -1e8) p.z = Math.max(p.z, zw + m) }

  function draw(dt) {
    tk += dt; const H = G.H, L = G.Ls, mode = G.mode, down = mode === 'wipe' || mode === 'over' && S.why, riding = mode === 'ride' || mode === 'tow' || mode === 'menu';
    U.uX.value = ((S.x % PER) + PER) % PER; U.uD.value = S.x - G.Xc; U.uH.value = H; U.uLs.value = L; U.uW.value = G.W; U.uTm.value = tk % 1000; U.uChop.value = sp.chop;
    pose(dt, tk);
    let sPos;
    if (S.air) { const a = S.air; sPos = pS.set(0, a.y, a.z); const yaw = -(S.th * .4) - a.rot; fw.set(Math.cos(yaw), clamp(a.vy * .05, -.5, .5), Math.sin(yaw)).normalize(); rt.set(-Math.sin(yaw), 0, Math.cos(yaw)); nm.crossVectors(rt, fw).normalize(); rt.crossVectors(fw, nm); tm4.makeBasis(fw, nm, rt); tm4.setPosition(sPos) }
    else if (down) { const t = S.wipeT; frameAt(S.x, S.col, S.th, 0, .4, tm4); const p = pS.clone(); p.y += Math.max(-1.5, 2.5 * t - 4 * t * t); m4.makeRotationFromEuler(new T.Euler(t * 3.2, t * 1.8, t * 4.2)); tm4.multiply(m4); tm4.setPosition(p); sPos = p }
    else sPos = frameAt(S.x, S.col, S.th, clamp(S.lean, -1.1, 1.1) * .62, .045, tm4);
    S.upz = rt.y; const sp0 = lastP = sPos.clone(), bf = fw.clone(), bn = nm.clone(), br = rt.clone(); U.uRid.value.copy(sp0);
    rider.visible = boardG.visible = !(down && S.wipeT > 1.1) && mode !== 'over';
    if (mode === 'kick' && G.t > 1.4) rider.visible = boardG.visible = false;
    rider.matrix.copy(tm4).scale(t1.set(RS, RS, RS)); rider.matrixWorld.copy(rider.matrix); boardG.matrix.copy(rider.matrix);
    if (down) { const t = S.wipeT; m4.makeRotationFromEuler(new T.Euler(t * -6, t * 3, t * 7)); boardG.matrix.multiply(m4); const e = boardG.matrix.elements; e[12] += t * 2.5; e[13] += t * 3.4 - t * t * 3; e[14] += t * 2 }

    if (mode === 'tow' || (mode === 'ride' && G.t < 1.5)) {
      const off = mode === 'ride' ? G.t : 0, x = S.skiX = mode === 'tow' ? S.x + 11.5 : S.skiX + sp.c * 1.75 * dt; S.skiC = mode === 'tow' ? S.col + 3 : S.skiC; const col = clamp(mix(S.skiC, C_.K0 + 6, ss(0, 2.8, off)), 0, NC - 3);
      frameAt(x, col, mode === 'tow' ? S.th * .6 : .5, 0, .02, tm4); skiB.position.y = .10 + Math.sin(tk * 8) * .03; ski.matrix.copy(tm4); ski.visible = driver.mesh.visible = true; ski.matrixWorld.copy(tm4); placeRig(driver, t0m.copy(tm4).multiply(m4.makeTranslation(0, skiB.position.y, 0))); const sk = pS.clone();
      for (let i = 0; i < 26; i++) emit(x - 1.8 - fw.x * R(.5), sk.y + .1, sk.z + R(-.25, .25), S.v * .45 + R(-3, 3), R(1.5, 6.5), R(-1.6, 1.6), R(.35, .95), .012 + .05 * Math.random() ** 2, 5); for (let i = 0; i < 2; i++) emit(x - 2 - R(.6), sk.y + .3, sk.z + R(-.3, .3), S.v * .5, R(1, 4), R(-1, 1), R(.4, .8), R(.6, 1.3), 1);
      rope.visible = mode === 'tow'; if (rope.visible) { const h = palm('handR').lerp(palm('handL'), .5).applyMatrix4(rider.matrix), a = rg.attributes.position; for (let i = 0; i < 16; i++) { const u = i / 15; a.setXYZ(i, mix(h.x, sk.x - 1.5, u), mix(h.y, sk.y + .62, u) - Math.sin(u * 3.14) * .07, mix(h.z, sk.z, u)) } a.needsUpdate = true; const g1 = palm('handR').applyMatrix4(rider.matrix), g2 = palm('handL').applyMatrix4(rider.matrix); grip.matrix.compose(h, new T.Quaternion().setFromUnitVectors(UP, t3.subVectors(g1, g2).normalize()), t1.set(1, 1, 1)) } grip.visible = rope.visible;
    } else grip.visible = ski.visible = rope.visible = driver.mesh.visible = false;

    // foam laid by the board
    sn = 0;
    if (riding && !S.air) { look((S.x - G.Xc) / L, S.col, cq); const f = cq[2] * H - G.W, last = wash[0]; if (!last || Math.hypot(S.x - last.x, f - last.f) > .16) { if (last && Math.hypot(S.x - last.x, f - last.f) > 6) wash.length = 0; const w = clamp(.35 + (S.turn || 0) * .45 + (S.st || 0) * .5, .35, 1.3); wash.unshift({ x: S.x - Math.cos(S.th) * .75, f: f - Math.sin(S.th) * .75, a: 0, j: R(-1, 1), w, dx: -Math.sin(S.th), df: Math.cos(S.th), th: S.th }) } }
    for (let i = wash.length - 1; i >= 0; i--) { const p = wash[i]; p.a += dt; if (p.a > .7) { wash.splice(i, 1); continue } const s = p.a / .7, sp_ = p.w * (.10 + .80 * Math.sqrt(s)), k = (1 - s) * p.w; stamp(p.x, p.f, .62, .26 + .30 * p.w + .75 * s * p.w, p.th, .90 - .26 * s, 1.0 * (1 - s) ** 2); for (const g of [-1, 1]) stamp(p.x + p.dx * sp_ * g + p.j * .12, p.f + p.df * sp_ * g, .60, .16 + .18 * p.w, p.th, .66 + .20 * k, .62 * (1 - s) ** 2) }
    for (const s of splashes) stamp(s.x, s.f, s.r, s.r, 0, .9, .9); splashes.length = 0;
    sg.instanceCount = sn; sA.needsUpdate = sB.needsUpdate = true;

    // rail spray: a sheet of beads thrown off the edge that is working, with mist hanging behind it
    if (riding && !S.air && S.v > 7) { const p = clamp((S.turn || 0) - .4, 0, 2.2) * S.v / 18 + (S.st || 0) * .42 + .03, sd = S.lean > 0 ? 1 : -1, one = (kd, sz, lf, q) => { const b = R(-.95, .25), u = Math.random(), w = R(.25, 1) * q; emit(S.x + bf.x * b + br.x * .22 * sd + bf.x * S.v * u * dt, sp0.y + bf.y * b + .04, sp0.z + bf.z * b + br.z * .22 * sd, bf.x * S.v * .5 - br.x * sd * 5 * p * w + R(-1.2, 1.2), bf.y * S.v * .25 - br.y * sd * 4 * p * w + 3.6 * w * Math.min(1.9, p + .3), bf.z * S.v * .25 - br.z * sd * 6.5 * p * w + R(-1.2, 1.2), lf, sz, kd) };
      for (let i = Math.min(90, Math.max(0, p - .06) * 66 + R(.6)) | 0; i > 0; i--) one(5, (.009 + .040 * Math.random() ** 3) * (.8 + p * .5), R(.25, .8), 1); for (let i = Math.min(5, p * 2.6 + R(1)) | 0; i > 0; i--) one(1, R(.5, 1.1) * (.5 + p * .5), R(.3, .7), .8); if (p > .5) for (let i = p * 2 + R(1) | 0; i > 0; i--) one(2, R(.35, .8) * (.4 + p * .6), R(.25, .6), .9) }
    weather(dt);

    // ---- where the lens is
    const tube = S.tube > .05 ? 1 : 0; S.tubeS = (S.tubeS || 0) + (tube - (S.tubeS || 0)) * Math.min(1, dt * 2.2); const tb = S.tubeS, asp = cam.aspect, port = asp < .8; let fov = port ? 64 : asp < 1.2 ? 52 : 42; const dp = v3(), dl = v3(), view = mode === 'menu' || mode === 'tow' && G.t < 1.5 && save.cam !== 2 ? 0 : save.cam; let kp = 4.2, kl = 6;
    const dn = (S.x - G.Xc) / L, big = Math.sqrt(H / 12);
    if (view === 2 && riding) { dp.copy(body.A.head.p).add(t1.set(.24, .16, -.05)).applyMatrix4(rider.matrix); dl.set(1.75, .25, 0).applyMatrix4(rider.matrix).add(t1.set(.35, .05, .1)); fov = port ? 96 : 72; kp = 30; kl = 9; camS.roll += ((-S.lean) * .18 - camS.roll) * Math.min(1, dt * 6) }
    else if (view === 1 && riding) { // chasing from behind
      const hd = S.air ? -.2 : clamp(S.th, -1.3, 1.3) * .32, dist = mix(port ? 7.2 : 7.8, 4.5, tb) * mix(big ** .8, 1, tb * .6); dp.set(-Math.cos(hd) * dist, sp0.y + mix(2.3, 1.2, tb) * big * .9, sp0.z + Math.sin(hd) * dist * .8 + mix(2.7 * big, .5, tb)); const cd = (S.x + dp.x - G.Xc) / L; dp.y = Math.max(dp.y, overWater(cd, dp.z) + .9); clearFace(cd, dp, 1.4); if (cd < 7 && sp.hollow > .6 && sp0.z < .8 * H) { look(cd, C_.TIP, cq); dp.z = Math.min(dp.z, cq[0] * H - 2.2); look(cd, C_.L0, cq); dp.y = Math.min(dp.y, Math.max(1.1, cq[1] * H * .62)); clearFace(cd, dp, 1.3) }
      dl.set(mix(9, 13, tb), sp0.y + mix(port ? .6 : .9, .9, tb), sp0.z + mix(-.6, .2, tb) - Math.sin(S.th) * 1.6); fov = port ? 82 : 58; kp = S.air ? 3 : 4.6; camS.roll += ((-S.lean) * .05 - camS.roll) * Math.min(1, dt * 4) }
    else { // from the water, out ahead on the shoulder, looking back at rider and curl
      const near = tb, bk = clamp((22 - dn) / 30, 0, 1), dd = mix(port ? 17.5 * big ** .25 : 15, port ? 14.2 : 12.5, near) * big, an = mix(port ? .50 : mix(.72, .62, bk), .97, near) + .05 * Math.sin(tk * .23); dp.set(Math.cos(an) * dd, 0, sp0.z + Math.sin(an) * dd); const cd = (S.x + dp.x - G.Xc) / L, wy = overWater(cd, dp.z); dp.y = Math.max(wy + mix(1.5, .75, near) * Math.min(1.5, big), mix(Math.max(2, sp0.y * .55), 1.25, near)); clearFace(cd, dp, 1.6);
      const lead = mix(port ? -4.6 : -5.2, port ? -2.1 : -2.6, near) * big; dl.set(lead, mix(mix(sp0.y + 1.6 * big, H * (port ? .52 : .44), port ? .35 : .36), sp0.y + (port ? 1.7 : 1.1), near), sp0.z - .8); if (mode === 'menu') { dl.y -= (port ? 2.3 : 1.5) * big; dl.x -= port ? .8 : 0; if (asp > 1.3 && innerHeight < 561) { t3.set(dl.x - dp.x, 0, dl.z - dp.z).normalize(); dl.x -= t3.z * 5.2 * big; dl.z += t3.x * 5.2 * big; dl.y += 1.2 * big } const a = Math.sin(tk * .11); dp.x += a * 2; dp.z += 1.5 - a * 1.5 } if (S.air) dl.y = mix(sp0.y, H * .5, .25); kp = 3.4; kl = 5.2; camS.roll *= 1 - Math.min(1, dt * 3)
    }
    if (mode === 'kick' || mode === 'over' && !S.why) { dp.set(-10, H * 1.45, H * .55); dl.set(16, H * .75, H * .5); fov = port ? 72 : 50; kp = 1.8; kl = 2.4 }
    if (S.air && view !== 2 && mode === 'ride') { dp.set(-5.2, S.air.y + 1.7, S.air.z + (port ? 11 : 9)); dl.set(1.2, S.air.y - .2, S.air.z - 1); fov = port ? 66 : 48; kp = 7; kl = 9 }
    if (down) { kp = 2; dp.y = Math.max(dp.y, overWater((S.x + dp.x - G.Xc) / L, dp.z) + 1.2) }
    const kf = camS.snap ? 1 : 1 - Math.exp(-dt * kp), k2 = camS.snap ? 1 : 1 - Math.exp(-dt * kl); cp.lerp(dp, kf); cl.lerp(dl, k2);
    { const cd = (S.x + cp.x - G.Xc) / L, wy = overWater(cd, cp.z) + .45; if (view !== 2 && cp.y < wy) cp.y = wy } const cut = camS.snap; camS.snap = false;
    const nearC = riding && mode !== 'menu' ? ss(14, -14, S.dn || 20) : 0, sh = (calm ? 0 : 1) * (nearC * .035 + camS.shake * .3); camS.shake *= Math.exp(-dt * 3);
    cam.position.copy(cp).add(t1.set(Math.sin(tk * 1.1) * .06, Math.sin(tk * 31) * sh + Math.sin(tk * 1.7) * .07, Math.sin(tk * 37 + 1) * sh)); cam.up.set(0, Math.cos(camS.roll), -Math.sin(camS.roll)); if (view === 2 && riding) cam.up.lerp(bn, .45).normalize(); cam.lookAt(cl);
    fov += clamp((S.v - 14) / 14) * (view === 0 ? 2 : 7) * (mode === 'menu' ? 0 : 1); cam.fovS = (cam.fovS || fov) + (fov - (cam.fovS || fov)) * (dt ? Math.min(1, dt * 4) : 0); if (Math.abs(cam.fov - cam.fovS) > .01) { cam.fov = cam.fovS; cam.updateProjectionMatrix() } if (ctx.lens) { const l = ctx.lens; cam.position.set(l[0], l[1], l[2]); cam.up.set(0, 1, 0); cam.lookAt(l[3], l[4], l[5]); cam.fov = l[6]; cam.updateProjectionMatrix(); cam.fovS = 0 } cam.updateMatrixWorld();
    sprayU.uS.value = spray.height / (2 * Math.tan(cam.fov * Math.PI / 360)); sea.position.set(cam.position.x, -H * .22, cam.position.z); sea.scale.setScalar(1);
    // billboards, far to near
    for (const b of bursts) b.d = (b.x - S.x - cam.position.x) ** 2 + (b.z - cam.position.z) ** 2; bursts.sort((a, b) => b.d - a.d); bursts.forEach((b, i) => { const gr = 1 + b.g * b.t; bA.setXYZW(i, b.x - S.x, b.y, b.z, b.size * gr); bB.setXYZW(i, b.t * 34.9, b.a * ss(0, .03, b.t) * ss(1, .80, b.t), b.flip, b.v); bC.setXYZW(i, b.sx, b.sy, 0, 0) }); bg.instanceCount = bursts.length; bA.needsUpdate = bB.needsUpdate = bC.needsUpdate = true;

    sunL.target.position.copy(sp0); sunL.position.copy(U.uSun.value).multiplyScalar(45).add(sp0); const sb = mix(1, .35, tb); sunL.intensity = sp.sunI * sb;
    wet += ((tb > .5 || down ? .5 : camS.shake > .6 ? .4 : 0) - wet) * Math.min(1, dt * (tb > .5 || down ? 1.2 : .45)); F.uUnd.value = down ? Math.max(0, S.wipeT - .62) * 2.6 : 0; camS.ex += (mix(1, 1.4, view ? tb : tb * .5) - camS.ex) * Math.min(1, dt * 1.5); F.uEx.value = sp.ex * camS.ex; F.uRush.value = calm || view === 0 ? 0 : clamp((S.v - 15) / 14);
    // where this frame's water was one frame ago
    vpN.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); F.uInv.value.copy(vpN).invert(); F.uPrev.value.copy(vpP.v && !cut ? vpP : vpN); vpP.copy(vpN); vpP.v = 1; F.uShut.value = dt > .002 && !calm ? .5 * clamp(1 / 60 / dt, .3, 1) : 0; F.uFlow.value.set(S.v * Math.cos(S.air ? 0 : S.th) * dt, sp.c * dt, 0, H);
    if (!ctx.noRender) frame(dt); else foamMap(dt)
  }
  const vpN = new T.Matrix4(), vpP = new T.Matrix4(); const splashes = [];
  function foamMap(dt) {
    if (trailClean) { rd.setRenderTarget(trail); rd.setClearColor(0, 0); rd.clear(); trailClean = false } rd.setRenderTarget(trail); if (dt) { fadeM.uniforms.k.value.set(dt * .16, dt * 1.5); rd.render(fadeS, flat) } if (sn) rd.render(stampS, flat);
  }
  function frame(dt) {
    rd.info.reset();
    // foam map
    foamMap(dt);
    // the surfer, flipped through the water plane under the board
    const M = rider.matrix.clone(), Mb = boardG.matrix.clone(), n = nmR.set(0, 1, 0).transformDirection(t0m.copy(M)); const p = lastP; const refl = t0m.set(1 - 2 * n.x * n.x, -2 * n.x * n.y, -2 * n.x * n.z, 0, -2 * n.x * n.y, 1 - 2 * n.y * n.y, -2 * n.y * n.z, 0, -2 * n.x * n.z, -2 * n.y * n.z, 1 - 2 * n.z * n.z, 0, 0, 0, 0, 1), d = 2 * n.dot(p); refl.elements[12] = d * n.x; refl.elements[13] = d * n.y; refl.elements[14] = d * n.z;
    rd.setRenderTarget(mirror); rd.setClearColor(0, 0); rd.clear();
    if (rider.visible && !S.air && G.mode !== 'wipe') { const hide = [dome, sea, water, coast, ski, driver.mesh, rope, grip].filter(o => o && o.visible); hide.forEach(o => o.visible = false); rd.shadowMap.autoUpdate = false; rider.matrix.premultiply(refl); boardG.matrix.premultiply(refl); placeRig(body, rider.matrix); rd.render(scene, cam); rider.matrix.copy(M); boardG.matrix.copy(Mb); hide.forEach(o => o.visible = true); rd.shadowMap.autoUpdate = true }
    placeRig(body, rider.matrix);
    rd.setRenderTarget(main); rd.clear(); rd.render(scene, cam);
    U.uShOn.value = sunL.castShadow && rider.visible ? 1 : 0; U.uShT.value = sunL.shadow.map?.texture || null; U.uShM.value.copy(sunL.shadow.matrix);
    rd.setRenderTarget(spray); rd.setClearColor(0, 0); rd.clear(); rd.render(fx, cam);
    downM.uniforms.t.value = main.texture; downM.uniforms.s.value = spray.texture; downM.uniforms.first.value = 1; downM.uniforms.px.value.set(1.5 / W, 1.5 / H_); pass(downM, blooms[0]); downM.uniforms.first.value = 0; for (let i = 1; i < 5; i++) { downM.uniforms.t.value = blooms[i - 1].texture; downM.uniforms.px.value.set(1 / blooms[i - 1].width, 1 / blooms[i - 1].height); pass(downM, blooms[i]) }
    for (let i = 4; i > 0; i--) { upM.uniforms.t.value = blooms[i].texture; upM.uniforms.px.value.set(1 / blooms[i].width, 1 / blooms[i].height); pass(upM, blooms[i - 1]) }
    F.t.value = main.texture; F.s.value = spray.texture; F.b.value = blooms[0].texture; pass(filmM, null)
  }
  const nmR = v3();

  let tex1, tex2;
  function setSpot() {
    sp = ctx.spot(); ctx.buildTable(sp); tex1?.dispose(); tex2?.dispose(); const mk = a => { const t = new T.DataTexture(a, NC, NR, T.RGBAFormat, T.FloatType); t.needsUpdate = true; return t };[tex1, tex2] = [mk(ctx.tables()[0]), mk(ctx.tables()[1])]; U.uT1.value = tex1; U.uT2.value = tex2; U.uSun.value.set(...sp.sun).normalize(); U.uHol.value = sp.hollow > .6 ? 1 : 0; U.uFace.value = sp.foam; U.uRough.value = sp.rough; U.uFog.value = sp.fog;
    for (const [u, k] of [['uSunE', 'sunE'], ['uAmb', 'amb'], ['uDeep', 'deep'], ['uMid', 'mid'], ['uGlow', 'glow']]) U[u].value.set(...sp[k]); sp.sunI = Math.max(...sp.sunE); sunL.color.setRGB(...sp.sunE.map(v => v / sp.sunI)); F.uLo.value.set(...sp.lo); F.uHi.value.set(...sp.hi); F.uSat.value = sp.sat;
    dress(); P.fill(0); bursts.length = 0; wash.length = 0; nextHit = null; trailClean = true; camS.snap = true
  }
  const envA = [new T.WebGLRenderTarget(256, 96, half), new T.WebGLRenderTarget(128, 48, half)]; envA.forEach(e => { e.texture.wrapS = T.RepeatWrapping; e.texture.wrapT = T.ClampToEdgeWrapping }); U.uE1.value = envA[0].texture; U.uE2.value = envA[1].texture;
  const envM = new T.ShaderMaterial({ ...plain, uniforms: { uSky: U.uSky, uW: { value: new T.Vector2() } }, vertexShader: VS, fragmentShader: `uniform sampler2D uSky;uniform vec2 uW;varying vec2 u;vec3 D(vec3 e){e*=e;return -log(1.-e*.9985)/.6;}void main(){vec3 s=vec3(0.);float w=0.;for(int i=-8;i<9;i++)for(int j=-8;j<9;j++){vec2 o=vec2(float(i),float(j))/8.;float k=exp(-dot(o,o)*2.4);vec2 q=u+o*uW;q.y=clamp(abs(q.y),.03,.99);s+=min(D(texture2D(uSky,q).rgb),vec3(9.))*k;w+=k;}gl_FragColor=vec4(s/w,1.);}` });
  function dress() { // sky and coast arrive separately from the core download
    const t = A['sky_' + sp.id + '.jpg']; if (t) { t.colorSpace = T.NoColorSpace; t.wrapS = T.RepeatWrapping; t.wrapT = T.ClampToEdgeWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; U.uSky.value = t; envM.uniforms.uW.value.set(.020, .055); pass(envM, envA[0]); envM.uniforms.uW.value.set(.075, .20); pass(envM, envA[1]); rd.setRenderTarget(null); envRT?.dispose(); envRT = pm.fromScene(envS, .01, .1, 100); scene.environment = envRT.texture } setCoast()
  }
  addEventListener('resize', size); size();
  return { draw, setSpot, dress, size, rd, scene, fx, cam, camS, emit, bursts, chop, U, F, water, sea, veil, burstMesh, drops, get coast() { return coast }, body, solve, sp: () => lastP, snap() { camS.snap = true; wash.length = 0; trailClean = true; nextHit = null; bursts.length = 0 }, shake(v) { camS.shake = v }, q,
    lower() { if (q.dpr > 1.05) { q.dpr = Math.max(1, q.dpr - .3); size(); return true } if (q.msaa > 0) { q.msaa = q.msaa > 2 ? 2 : 0; size(); return true } if (q.spray > .34) { q.spray = .33; size(); return true } sunL.castShadow = false },
    splash(n) { const p = lastP; look((S.x - G.Xc) / G.Ls, S.col, cq); splashes.push({ x: S.x, f: cq[2] * G.H - G.W, r: 1.6 }); burst(S.x, p.y - .3, p.z, 3.2, 1.0, { a: .9 }); for (let i = 0; i < n; i++)emit(S.x + R(-1.5, 1.5), p.y + R(0, 1), p.z + R(-1.5, 1.5), R(0, 9), R(2, 9), R(-4, 5), R(.5, 1.2), R(.5, 1.6), 0) },
    crash() { const p = lastP, H = G.H; for (let i = 0; i < 7; i++)burst(S.x + R(-3, 2), p.y - 1.2, p.z + R(-1.5, 1.5), R(2.2, 5.5), R(1, 1.9), { t: R(0, .15), vx: R(0, 5) }); for (let i = 0; i < 40; i++)emit(S.x + R(-1.5, 1.5), p.y + R(-.3, .8), p.z + R(-1, 1), S.v * .4 + R(-4, 5), R(1, 9), R(-5, 6), R(.4, 1), R(.9, 2.2), 2) },
    spit() { const p = lastP; for (let i = 0; i < 46; i++)emit(S.x - R(3, 14), p.y + R(.3, 2.6), p.z + R(-1.5, 3), S.v + R(3, 15), R(0, 2.5), R(-1, 3), R(.7, 1.6), R(1.1, 3), 3) } }
}
