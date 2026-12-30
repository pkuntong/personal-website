// Photo materials, real skies, scanned plants and the film pass
import * as THREE from 'three';
export async function bitmap(blob, w, h) { return w ? createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none', resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }) : createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); }
export function tex2d(bm, srgb = true, rep = false) { const t = new THREE.Texture(bm); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = 4; t.needsUpdate = true; return t; }
// strips of four square photos -> one texture array
export function texArray(bms, srgb) { const s = bms[0].width, n = bms.length * 4, d = new Uint8Array(s * s * 4 * n), c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d', { willReadFrequently: true }); bms.forEach((b, i) => { for (let k = 0; k < 4; k++) { x.drawImage(b, 0, k * s, s, s, 0, 0, s, s); d.set(x.getImageData(0, 0, s, s).data, (i * 4 + k) * s * s * 4); } b.close?.(); }); const t = new THREE.DataArrayTexture(d, s, s, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; return t; }
export function skyTex(bm) { const t = new THREE.Texture(bm); t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }
// decode + look up the two photographed skies (dusk with the sun low, and heavy overcast)
export const AIR = `uniform vec3 uFog,uSun; uniform float uT,uSet,uDens,uNight; uniform sampler2D tSA,tSB;
vec3 skD(vec3 e){return (exp2(e*7.8138)-1.)/16.;}
vec2 skUV(vec3 v){float a=atan(v.x,v.z)-atan(uSun.x,uSun.z);return vec2(.5-a*.1591549,(1.5707963-asin(clamp(v.y,-1.,1.)))/1.69349);}
vec3 skyL(vec3 v,float l){v=normalize(v);v.y=max(v.y,-.02);vec2 u=skUV(v);float el=asin(clamp(v.y,-1.,1.));vec3 a=skD(textureLod(tSA,u,l).rgb);a=pow(a*.42,vec3(1.28))*vec3(.205,.146,.112);a/=1.+dot(a,vec3(.3,.4,.3))*vec3(.32,.46,.78);vec3 b=skD(textureLod(tSB,u+vec2(uT*.00045+.21,0.),l).rgb);b=pow(b*.62,vec3(1.30))*vec3(.125,.142,.168);
 a=mix(a,b*vec3(.80,.74,.78)*(1.+.8*dot(a,vec3(.33))),smoothstep(.10,.42,el+ (b.g-.05)*.9)*.86);float s=smoothstep(0.,1.,uSet);return mix(b,a,s)*mix(1.,uNight,1.-s*.7);}
vec3 fogAt(vec3 v){v=normalize(v);v.y=clamp(v.y,0.,.5)*.8+.035;return mix(skyL(v,6.),skyL(v,3.6),.5)*.80;}`;
export const SKY = `vec3 skyCol(vec3 v){return skyL(v,0.);}`;
export function plantMat(U, patch, map, nm, o = {}) {
  const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide, alphaTest: o.cut ?? .42, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); if (nm) { m.normalMap = nm; m.normalScale.set(.75, .75); } m.userData.k = 'pl' + (o.far ? 'F' : '') + (nm ? 'n' : '') + (o.grass ? 'g' : '');
  return patch(m, s => { if (o.far) { s.uniforms.uM = { value: o.meta }; }
    s.vertexShader = `uniform float uT; uniform vec3 uFocus; varying vec3 vIC; ${o.far ? 'attribute float sp; uniform vec2 uM[8]; varying vec3 vR,vF;' : ''}\n` + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvIC=vec3(1.);\n#ifdef USE_INSTANCING_COLOR\nvIC=instanceColor;vColor=color;\n#endif').replace('#include <uv_vertex>', o.far ? `#include <uv_vertex>
      vec3 fo=instanceMatrix[3].xyz; float fs=length(instanceMatrix[1].xyz); vec3 tc=cameraPosition-fo; tc.y=0.; tc=normalize(tc); vR=vec3(tc.z,0.,-tc.x); vF=tc; float ry=atan(-instanceMatrix[0].z,instanceMatrix[0].x); float az=atan(tc.x,tc.z)-ry; int si=int(sp+.5); float k=mod(floor(az/1.5707963+.5),4.); vec2 M=uM[si]; float j=sp*4.+k; vec2 ce=vec2(mod(j,8.),floor(j/8.+.001)); vMapUv=vec2(ce.x*256.+4.+248.*uv.x,ce.y*384.+4.+376.*(1.-uv.y))/vec2(2048.,1536.);
      #ifdef USE_NORMALMAP
      vNormalMapUv=vMapUv;
      #endif` : '#include <uv_vertex>').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { vec3 o=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz; float dd=distance(o.xz,uFocus.xz); float kk=1.-smoothstep(${o.r1 - 30}.,${o.r1}.,dd);
      ${o.far ? `vec3 P=vR*(uv.x-.5)*2.*M.x*1.02*fs+vec3(0.,(-.15+uv.y*M.y)*fs*mix(.05,1.,kk),0.); transformed=transpose(mat3(instanceMatrix))*P/(fs*fs);` : `float q=position.y*${o.grass ? '.42' : '.045'}; transformed.xz+=vec2(sin(uT*1.5+o.x*.13+position.y*.5+position.x),cos(uT*1.15+o.z*.11+position.x*.8))*q*${o.grass ? '.10' : '.11'}; transformed.y*=mix(.02,1.,kk);`} }
      #endif`);
    s.fragmentShader = `varying vec3 vIC; ${o.far ? 'varying vec3 vR,vF;' : ''}\n` + s.fragmentShader.replace('#include <color_fragment>', `if(vColor.a<.5){float rg=fract(vFW.y*4.3+sin(vFW.y*2.1)*.3),nz=fract(sin(dot(floor(vFW*vec3(26.,9.,26.)),vec3(12.7,31.1,7.3)))*437.5);diffuseColor=vec4(vColor.rgb*vIC*(.40+.16*nz+.14*smoothstep(.0,.25,rg)),1.);}else{ vec2 q=fwidth(vMapUv)*2048.; float ld=max(0.,log2(max(q.x,q.y))); diffuseColor.a*=1.+ld*.34; vec3 lc=diffuseColor.rgb; float lu=dot(lc,vec3(.3,.59,.11)); if(vIC.r>1.5) lc=mix(vec3(lu),vec3(.95,.50,.62)*(lu*3.2+.05),step(lc.r,lc.g*1.02)); else lc=mix(vec3(lu),lc,.74)*vec3(1.05,.97,.86)*vIC; diffuseColor.rgb=lc*vColor.rgb*${o.gain ?? '1.15'}; }`)
      .replace('#include <normal_fragment_begin>', o.far ? `vec3 fn=texture2D(normalMap,vNormalMapUv).xyz*2.-1.; vec3 fw_=normalize(vR*fn.x+vec3(0.,1.,0.)*(fn.y+.35)+vF*(fn.z*.7+.15)); vec3 normal=normalize((viewMatrix*vec4(fw_,0.)).xyz); vec3 nonPerturbedNormal=normal;` : `float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;
        #ifdef USE_NORMALMAP_TANGENTSPACE
        mat3 tbn=getTangentFrame(-vViewPosition,normal,vNormalMapUv);
        #endif`).replace('#include <normal_fragment_maps>', o.far ? '' : '#include <normal_fragment_maps>')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { float bk=pow(max(dot(normalize(vFW-cameraPosition),normalize(uSun)),0.),4.); reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.62,.24)*bk*.55*uSet; }`); });
}
export function wallMat(U, patch, atlas, W, N) {
  const m = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true }); m.userData.k = 'wall';
  return patch(m, s => { s.uniforms.aW = { value: W }; s.uniforms.aN = { value: N };
    s.vertexShader = s.vertexShader.replace('void main() {', 'flat varying vec4 vI; varying vec4 vB; varying vec3 vWN; flat varying vec3 vIO; flat varying float vHs;\nvoid main() {').replace('#include <color_vertex>', `#include <color_vertex>
      vI=vec4(-1.);vB=color;vHs=color.a;vWN=normal;vIO=vec3(0.);
      #ifdef USE_INSTANCING_COLOR
      vI=vec4(instanceColor,1.);
      #endif
      #ifdef USE_INSTANCING
      vWN=mat3(instanceMatrix)*normal; vIO=instanceMatrix[3].xyz;
      #endif
      vWN=mat3(modelMatrix)*vWN;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;').replace('void main() {', 'uniform sampler2DArray aW,aN; flat varying vec4 vI; varying vec4 vB; varying vec3 vWN; flat varying vec3 vIO; flat varying float vHs; vec3 gN2,wE; float gR; bool ph;\nfloat hh(float x){return fract(sin(x*91.7)*4375.85);}\nvoid main() { wE=vec3(0.); gR=.8; ph=vMapUv.x>50.;').replace('#include <map_fragment>', `
      vec3 ic=max(vI.rgb,vec3(0.)); float h0=hh(vIO.x*.37+vIO.z*.11), h1=hh(vIO.x*.13+vIO.z*.29+3.), h2=hh(vIO.z*.41+7.); gN2=normalize(vWN); vec4 tx;
      if(ph){ float L=floor((vMapUv.x+50.)/100.)-1.; vec2 q=vec2(vMapUv.x-100.*(L+1.),-vMapUv.y); vec2 dx=dFdx(q),dy=dFdy(q); float sc=.5; vec3 tint=vec3(1.); float ly=L;
        if(L<.5){ sc=.42; if(h0<.22&&vI.r>=0.){ly=1.;sc=.30;tint=vec3(.75);} else {float ru=smoothstep(.42,.75,texture(aW,vec3(q*.061+h1,4.)).g); tint=vI.r<0.?vec3(.8):mix(vec3(.62),ic*1.05,.88);} }
        else if(L<2.5){ sc=.36; if(h1<.40)ly=3.; tint=mix(vec3(1.),vec3(.72,.66,.62),h2)*1.05; if(vI.r<0.)tint=vec3(.8); if(h0>.62&&vI.r>=0.) tint*=h0>.86?vec3(.62,.86,.90):h0>.75?vec3(.80,.92,.66):vec3(1.05,.86,.66); }
        else if(L<4.5){ sc=.22; tint=h1<.25?vec3(.98,.86,.58):h1<.45?vec3(.66,.84,.90):h1<.60?vec3(.74,.88,.70):h1<.72?vec3(.98,.76,.68):vec3(.98,.95,.88); }
        else if(L<5.5){ sc=.30; tint=vec3(.86,.84,.80); } else if(L<6.5){ sc=.42; tint=vec3(1.,.92,.88); } else { sc=.55; tint=vec3(1.12,1.0,.86); }
        q*=sc; tx=textureGrad(aW,vec3(q+vec2(h1*7.,0.),ly),dx*sc,dy*sc); vec3 n=textureGrad(aN,vec3(q+vec2(h1*7.,0.),ly),dx*sc,dy*sc).xyz; vec2 nn=n.xy*2.-1.; gR=n.z; vec3 N0=gN2; vec3 U0=abs(N0.y)<.97?normalize(cross(vec3(0.,1.,0.),N0)):vec3(1.,0.,0.); vec3 V0=cross(N0,U0); gN2=normalize(N0+(U0*nn.x+V0*nn.y)*1.15);
        float wl=smoothstep(1.3,.0,vFW.y-vIO.y)*step(2.5,L); tx.rgb*=tint*mix(1.,.55,wl*.8); diffuseColor.rgb=tx.rgb*vB.rgb*.80; }
      else { tx=texture2D(map,vMapUv); diffuseColor.rgb=tx.rgb*vB.rgb; if(vI.r>=0.&&vMapUv.x>.758&&vMapUv.y>.76) diffuseColor.rgb*=ic;
        float wn=step(.75,vMapUv.x)*step(vMapUv.x,.875)*step(.25,vMapUv.y)*step(vMapUv.y,.375), sf=step(vMapUv.x,.5)*step(.5,vMapUv.y)*step(vMapUv.y,.75);
        if(vI.r>=0.&&wn+sf>.5){ float hs=fract(vHs*7.13+h0*31.7+h1*13.1); vec3 V=normalize(vFW-cameraPosition); vec3 R=reflect(V,gN2); float fr=.05+.6*pow(1.-abs(dot(V,gN2)),3.); vec3 rf=skyL(R,3.)*fr;
          if(wn>.5){ float on=step(.46,hs); float flick=hs>.93?.7+.3*sin(uT*9.+hs*50.)*sin(uT*5.3):1.; vec3 warm=mix(vec3(1.0,.52,.17),vec3(1.0,.74,.42),fract(hs*9.)); if(hs>.93)warm=vec3(.45,.62,1.); wE=on*tx.rgb*warm*(.75+1.1*fract(hs*23.))*flick*1.25+rf; diffuseColor.rgb*=mix(.18,.4,on); }
          else { float on=step(.22,hs); wE=on*pow(tx.rgb,vec3(1.35))*vec3(1.25,1.05,.86)*1.05+rf*.4; diffuseColor.rgb*=mix(.12,.25,on); } } }`)
      .replace('#include <color_fragment>', '').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(gN2,0.)).xyz); vec3 nonPerturbedNormal=normal;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=wE;')
      .replace('#include <opaque_fragment>', `if(ph){ vec3 V=normalize(vFW-cameraPosition); float fr=pow(1.-abs(dot(V,gN2)),4.); outgoingLight+=skyL(reflect(V,gN2),4.5)*(.03+.30*fr)*(1.-gR*.75); }\n#include <opaque_fragment>`); });
}
export function bodyMat(U, patch) { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, map: null }); m.userData.k = 'body'; m.defines = { USE_UV: '' };
  return patch(m, s => { s.vertexShader = 'uniform float uT; varying vec2 vRM; varying float vTi; varying vec3 vIc;\n#ifdef USE_INSTANCING\nattribute float gait;\n#endif\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvRM=uv; vTi=color.a; vIc=vec3(1.);\n#ifdef USE_INSTANCING_COLOR\nvIc=instanceColor; vColor=color;\n#endif').replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
    if(gait>0.){ float sd=position.x>0.?1.:-1.; float lg=smoothstep(.95,.15,position.y); float ar=smoothstep(.17,.25,abs(position.x))*smoothstep(.70,1.1,position.y)*smoothstep(1.38,1.0,position.y); float ph=uT*5.2*gait+instanceMatrix[3].x; transformed.z+=sin(ph)*sd*(lg*.26*(.95-position.y)+ar*-.16); transformed.y+=abs(sin(ph))*.018; }
    #endif`);
    s.fragmentShader = 'varying vec2 vRM; varying float vTi; varying vec3 vIc;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb*=vColor.rgb*mix(vec3(1.),vIc*1.15,vTi);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vRM.x,.06,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vRM.y;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(.6));'); });
}
// film pass: reflections of what is on screen in the wet road, contact shading, bloom, motion blur, grade
export function film(rn, U, mobile) {
  const HF = THREE.HalfFloatType, rtA = new THREE.WebGLRenderTarget(4, 4, { type: HF, samples: 4 }), rtS = new THREE.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: false }), rtB = new THREE.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: false }), rtC = rtB.clone(), rtD = rtB.clone(), rtE = rtB.clone(), qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), qm = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); rtA.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); qm.frustumCulled = false; qs.add(qm);
  const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', sh = (f, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;' + f, uniforms: u, depthTest: false, depthWrite: false });
  const mS = sh(`uniform sampler2D t,dT,tNo;uniform mat4 pI,vI,vP,pM;uniform vec2 res;uniform float tm,sl[6];uniform vec2 uFwd;${AIR}
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    vec3 vpos(vec2 u,float d){vec4 q=pI*vec4(vec3(u,d)*2.-1.,1.);return q.xyz/q.w;}
    void main(){vec4 c=texture2D(t,v);float d=texture2D(dT,v).x;gl_FragColor=vec4(min(c.rgb,vec3(30.)),1.);if(d>=.99999)return;vec3 P=vpos(v,d);float dist=-P.z;
      #if AO
      if(dist<70.){vec3 nx=dFdx(P),ny=dFdy(P);vec3 N=normalize(cross(nx,ny));float o=0.;float a0=h(v*731.+tm)*6.283,r0=.75/dist*pM[1][1]*.5;for(int i=0;i<AO;i++){float a=a0+float(i)*2.4,r=(float(i)+.6)/float(AO)*r0;vec2 u=v+vec2(cos(a),sin(a)*res.x/res.y)*r*vec2(res.y/res.x,res.y/res.x);vec3 Q=vpos(u,texture2D(dT,u).x)-P;float l=length(Q);o+=max(0.,dot(Q,N)/(l+1e-4)-.14)*smoothstep(1.7,.2,l);}gl_FragColor.rgb*=1.-min(.72,o/float(AO)*2.1)*smoothstep(70.,30.,dist);}
      #endif
      float wet=clamp((1.-c.a)/.9,0.,1.);if(wet<.03)return;vec3 W=(vI*vec4(P,1.)).xyz;vec3 cam=vI[3].xyz;float along=dot(W.xz-cam.xz,uFwd);float g=mix(sl[0],sl[1],smoothstep(4.,14.,along));g=mix(g,sl[2],smoothstep(14.,28.,along));g=mix(g,sl[3],smoothstep(28.,50.,along));g=mix(g,sl[4],smoothstep(50.,80.,along));g=mix(g,sl[5],smoothstep(80.,130.,along));
      vec3 Nw=normalize(vec3(-uFwd.x*g,1.,-uFwd.y*g));vec2 n1=vec2(texture2D(tNo,W.xz/2.3).b,texture2D(tNo,W.zx/2.9+.4).b)-.5;vec2 n2=vec2(texture2D(tNo,W.xz/.71).b,texture2D(tNo,W.zx/.83).b)-.5;float ro=mix(.115,.016,smoothstep(.45,.95,wet));Nw=normalize(Nw+vec3(n1.x+n2.x*.8,0.,n1.y+n2.y*.8)*ro);
      vec3 V=normalize(W-cam);vec3 R=reflect(V,Nw);R.y=abs(R.y)+.004;vec3 sk=min(skyL(R,mix(4.,1.,wet)),vec3(1.6));vec3 rv=(vP*vec4(R,0.)).xyz;float st=.35+dist*.018,j=h(v*917.+tm);vec3 S=P+rv*st*j;vec3 rc=sk;float hit=0.;
      for(int i=0;i<STEPS;i++){S+=rv*st;st*=1.19;vec4 q=pM*vec4(S,1.);if(q.w<=0.)break;vec2 u=q.xy/q.w*.5+.5;if(u.x<0.||u.x>1.||u.y>1.||u.y<0.)break;float dd=texture2D(dT,u).x;if(dd>=.99999)continue;float z=-vpos(u,dd).z,sz=-S.z;if(sz>z+.05&&sz<z+st*2.2+.6){vec3 a=S-rv*st/1.19,b=S;for(int k=0;k<4;k++){vec3 m=(a+b)*.5;vec4 qq=pM*vec4(m,1.);vec2 uu=qq.xy/qq.w*.5+.5;float zz=-vpos(uu,texture2D(dT,uu).x).z;if(-m.z>zz)b=m;else a=m;}q=pM*vec4(b,1.);u=q.xy/q.w*.5+.5;vec4 cc=texture2D(t,u);hit=smoothstep(0.,.08,min(min(u.x,1.-u.x),1.-u.y))*step(.55,cc.a);rc=mix(sk,min(cc.rgb,vec3(5.)),hit);break;}}
      float nv=max(dot(-V,Nw),0.);float fr=.03+.90*pow(1.-nv,4.3);gl_FragColor.rgb+=rc*fr*wet*.92*exp(-pow(uDens*dist,1.35));}`, { ...U, t: { value: rtA.texture }, dT: { value: rtA.depthTexture }, pI: { value: null }, vI: { value: null }, vP: { value: null }, pM: { value: null }, res: { value: new THREE.Vector2() }, tm: { value: 0 }, sl: { value: [0, 0, 0, 0, 0, 0] } }); mS.defines = { AO: mobile ? 5 : 9, STEPS: mobile ? 13 : 20 };
  const mB = sh('uniform sampler2D t;uniform vec2 d;uniform float th;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){float g=exp(-float(i*i)/14.);vec3 q;if(th>0.){q=vec3(0.);for(int k=0;k<4;k++){vec2 o=vec2(k<2?-1.:1.,k==0||k==2?-1.:1.)*d.x;vec3 p=min(texture2D(t,v+d*(float(i)+(k<2?-.27:.27))+vec2(0.,o.y*.6)).rgb,vec3(5.));float l=max(p.r,max(p.g,p.b));q+=p*smoothstep(th,th*2.4,l)*.25;}}else q=texture2D(t,v+d*float(i)).rgb;c+=q*g;w+=g;}gl_FragColor=vec4(c/w,1.);}', { t: { value: null }, d: { value: new THREE.Vector2() }, th: { value: 0 } });
  const mF = sh(`uniform sampler2D t,b,b2;uniform float mb,tm;uniform float uSet;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    void main(){vec2 d=v-vec2(.49,.55);float e=smoothstep(.20,.62,length(d*vec2(1.,.62)));float j=h(v*917.+tm);vec3 c=vec3(0.);for(int i=0;i<9;i++){vec2 o=d*e*mb*(float(i)+j)/9.;c+=min(texture2D(t,v-o).rgb,vec3(20.));}c/=9.;c+=texture2D(b,v).rgb*.55+texture2D(b2,v).rgb*.55;
    c*=mix(1.95,1.34,uSet);c=aces(c);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,.93);c=mix(c*vec3(.93,.99,1.06),c*vec3(1.04,1.,.95),smoothstep(.08,.55,l));vec2 q=(v-.5)*vec2(1.,.9);c*=1.-.62*smoothstep(.10,.85,dot(q,q)*1.55);c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));c+=(h(v*611.+tm*1.7)-.5)*.024;gl_FragColor=vec4(c,1.);}`, { t: { value: rtS.texture }, b: { value: rtB.texture }, b2: { value: rtD.texture }, mb: { value: 0 }, tm: { value: 0 }, uSet: U.uSet });
  const pass = (m, rt) => { qm.material = m; rn.setRenderTarget(rt); rn.render(qs, qc); };
  return { mb: .042, tier: 0, low() { this.tier++; mS.defines = { AO: 3, STEPS: this.tier > 1 ? 7 : 11 }; mS.needsUpdate = true; if (this.tier == 1) { rtA.samples = 2; rtA.dispose(); } }, slopes: mS.uniforms.sl.value, uFwd: (mS.uniforms.uFwd = U.uFwd), noise: t => { mS.uniforms.tNo = { value: t }; },
    size(w, h) { rtA.setSize(w, h); rtS.setSize(w, h); rtB.setSize(w >> 2, h >> 2); rtC.setSize(w >> 2, h >> 2); rtD.setSize(w >> 4, h >> 4); rtE.setSize(w >> 4, h >> 4); mS.uniforms.res.value.set(w, h); },
    draw(sc, cam, speed, t) { rn.setRenderTarget(rtA); rn.setClearColor(0, 1); rn.clear(); rn.render(sc, cam); this.calls = rn.info.render.calls; this.tris = rn.info.render.triangles; const s = mS.uniforms; s.pI.value = cam.projectionMatrixInverse; s.pM.value = cam.projectionMatrix; s.vI.value = cam.matrixWorld; s.vP.value = cam.matrixWorldInverse; s.tm.value = t % 7.13; pass(mS, rtS); const u = mB.uniforms, w = rtB.width, h = rtB.height, w2 = rtD.width, h2 = rtD.height; u.t.value = rtS.texture; u.th.value = 1.05; u.d.value.set(1.3 / w, 0); pass(mB, rtC); u.th.value = 0; u.t.value = rtC.texture; u.d.value.set(0, 1.3 / h); pass(mB, rtB); u.t.value = rtB.texture; u.d.value.set(1.4 / w2, 0); pass(mB, rtE); u.t.value = rtE.texture; u.d.value.set(0, 1.4 / h2); pass(mB, rtD); mF.uniforms.mb.value = clampf(speed / 19, 0, 1.3) * this.mb; mF.uniforms.tm.value = t % 10; pass(mF, null); } };
}
const clampf = (x, a, b) => Math.min(b, Math.max(a, x));
