// The body camera: exposure that hunts, bloom, a cheap wide lens, sensor noise and compression.
import * as T from './lib/three.module.min.js';
const VS = `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const mk = (f, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'precision highp float; varying vec2 v;\n' + f, uniforms: u, depthTest: false, depthWrite: false });
export class Post {
  constructor(r, q) {
    this.r = r; this.q = q; this.scene = new T.Scene(); this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), null); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const t = { value: null }, px = { value: new T.Vector2() };
    this.down = mk(`uniform sampler2D t; uniform vec2 px,us; uniform float first; void main(){ vec2 m=us-px*.7; vec2 u=v*us; vec3 a=texture2D(t,min(u,m)).rgb*4.; a+=texture2D(t,min(u+px,m)).rgb+texture2D(t,min(u-px,m)).rgb+texture2D(t,min(u+vec2(px.x,-px.y),m)).rgb+texture2D(t,min(u-vec2(px.x,-px.y),m)).rgb; a/=8.; if(first>.5) a=min(a,vec3(24.)); gl_FragColor=vec4(a,1.); }`, { t, px, us: { value: new T.Vector2(1, 1) }, first: { value: 0 } });
    this.up = mk(`uniform sampler2D t,b; uniform vec2 px; uniform float k; void main(){ vec3 a=texture2D(t,v+vec2(px.x,0.)).rgb+texture2D(t,v-vec2(px.x,0.)).rgb+texture2D(t,v+vec2(0.,px.y)).rgb+texture2D(t,v-vec2(0.,px.y)).rgb; a=a*2.+texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+vec2(px.x,-px.y)).rgb+texture2D(t,v-vec2(px.x,-px.y)).rgb; gl_FragColor=vec4(mix(texture2D(b,v).rgb,a/12.,k),1.); }`, { t, px, b: { value: null }, k: { value: .6 } });
    this.lum = mk(`uniform sampler2D t,p; uniform float dt; void main(){ float s=0.,w=0.; for(int j=0;j<8;j++) for(int i=0;i<8;i++){ vec2 q=(vec2(i,j)+.5)/8.; vec3 c=texture2D(t,q).rgb; float k=exp(-3.*dot(q-vec2(.5,.52),q-vec2(.5,.52))*2.); s+=log(clamp(dot(c,vec3(.2126,.7152,.0722)),.006,.75))*k; w+=k; } float L=exp(s/w), o=texture2D(p,vec2(.5)).r; if(!(o>0.)) o=L; float r=L>o?5.5:2.2; gl_FragColor=vec4(o+(L-o)*(1.-exp(-dt*r)),0.,0.,1.); }`, { t, p: { value: null }, dt: { value: .016 } });
    // contact shading: how closed-in each point is, read from the depth of the frame itself. The hands sit in the first 4% of the depth range.
    const AOH = `uniform highp sampler2D d; uniform vec2 us, ipx; uniform vec4 pr; 
      float lin(float z){ z=z<.04?z/.04:(z-.04)/.96; z=z*2.-1.; return 2.*2500.*.03/(2500.03-z*2499.97); } vec3 pos(vec2 v){ float z=lin(texture2D(d,min(v,vec2(.9995))*us).r); return vec3((v*2.-1.)*pr.xy*z,-z); }`;
    this.ao = mk(AOH + `uniform float tm; void main(){ float raw=texture2D(d,v*us).r; if(raw>.99999){ gl_FragColor=vec4(1.); return; } vec3 p=pos(v); vec3 r=pos(v+vec2(ipx.x,0.))-p, l=p-pos(v-vec2(ipx.x,0.)), t=pos(v+vec2(0.,ipx.y))-p, b=p-pos(v-vec2(0.,ipx.y)); vec3 dx=abs(r.z)<abs(l.z)?r:l, dy=abs(t.z)<abs(b.z)?t:b; vec3 n=normalize(cross(dx,dy)); float hand=step(raw,.04); float R=mix(.42,.05,hand), sc=min(R/(-p.z*pr.x*2.),.16); if(sc<ipx.x*1.5){ gl_FragColor=vec4(1.); return; }
      float an=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), o=0.; for(int i=0;i<AON;i++){ float k=(float(i)+.5)/float(AON), q=an+float(i)*2.39996; vec3 w=pos(v+vec2(cos(q),sin(q)*pr.x/pr.y)*sc*sqrt(k))-p; float dd=dot(w,w); float f=max(0.,1.-dd/(R*R)); o+=f*f*max(0.,(dot(w,n)-.012-.0016*-p.z)/(sqrt(dd)+.02)); }
      float A=clamp(1.-o*2.9/float(AON),0.,1.); A=mix(A,1.,smoothstep(25.,45.,-p.z)); gl_FragColor=vec4(A,0.,0.,1.); }`, { d: { value: null }, us: { value: new T.Vector2(1, 1) }, ipx: { value: new T.Vector2() }, pr: { value: new T.Vector4() }, tm: { value: 0 } }); this.ao.defines = { AON: q.ao || 8 };
    this.blur = mk(AOH + `uniform sampler2D t; uniform vec2 dir; void main(){ float z=lin(texture2D(d,v*us).r), s=texture2D(t,v).r, w=1.; for(int i=-2;i<=2;i++){ if(i==0) continue; vec2 q=v+dir*float(i)*1.15; float y=lin(texture2D(d,q*us).r), k=exp(-abs(y-z)*(14./(.3+z*.25))); s+=texture2D(t,q).r*k; w+=k; } gl_FragColor=vec4(s/w,0.,0.,1.); }`, { t: { value: null }, d: this.ao.uniforms.d, us: this.ao.uniforms.us, ipx: this.ao.uniforms.ipx, pr: this.ao.uniforms.pr, dir: { value: new T.Vector2() } });
    this.out = mk(`uniform sampler2D t,b,e,nz,oc; uniform vec2 res,rr,us; uniform float time,dead,hurt,lens,grain,glitch,flash,aoK; uniform vec2 mb;
      vec2 warp(vec2 p){ float a=res.x/res.y; vec2 q=(p-.5)*vec2(a,1.); float r=dot(q,q); q*=(1.+lens*r+lens*.35*r*r)/(1.+lens*(a*a+1.)*.25+lens*.35*pow((a*a+1.)*.25,2.))*1.004; return q/vec2(a,1.)+.5; }
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      vec3 S(vec2 u){ return texture2D(t,clamp(u,vec2(0.),vec2(1.)-.75/rr)*us).rgb; }
      vec3 tone(vec3 x){ x*=.72; vec3 c=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return clamp(c,0.,1.); }
      void main(){ vec2 s=v; float g=glitch; if(g>.01){ float ln=floor(v.y*34.); float n=h(vec2(ln,floor(time*17.))); s.x+=(step(1.-g*.34,n)*(h(vec2(ln,floor(time*31.)))-.5)*.10)*g; }
        vec2 u=warp(s), d=(u-.5); float r2=dot(d*vec2(res.x/res.y,1.),d*vec2(res.x/res.y,1.)), ml=length(mb); vec2 o=1./rr; vec3 c=S(u);
        if(ml>3e-4){ float j=h(v*res+time)-.5; vec3 a=c; for(int i=0;i<6;i++) a+=S(u+mb*((float(i)+.5+j)/3.-1.)); c=mix(c,a/7.,smoothstep(3e-4,1.6e-3,ml)); }
        float sk=1.-smoothstep(.0,.003,ml); if(sk>.01){ vec3 n=S(u+vec2(0.,o.y)), q=S(u-vec2(0.,o.y)), w=S(u-vec2(o.x,0.)), x=S(u+vec2(o.x,0.)); vec3 lo=min(c,min(min(n,q),min(w,x))), hi=max(c,max(max(n,q),max(w,x))); c=clamp(c+(c-(n+q+w+x)*.25)*.62*sk,lo*.92,hi*1.06); }
        vec2 ca=d*(.0016+.0055*r2)*lens*2.6*(1.+g*5.); float ck=.62*(1.-smoothstep(.0,.004,ml))*smoothstep(.02,.25,r2); if(ck>.01){ c.r=mix(c.r,S(u+ca).r,ck); c.b=mix(c.b,S(u-ca).b,ck); }
        #ifdef AO
        c*=mix(1.,texture2D(oc,u).r,aoK);
        #endif
        vec3 bm=texture2D(b,u).rgb; c=mix(c,bm,.065+.05*hurt);
        float L=max(texture2D(e,vec2(.5)).r,.012); float ex=.30/(L*.80+.016); ex=clamp(ex,.16,5.2); c*=ex; c*=mix(1.,mix(1.,.42,min(1.,lens*6.)),smoothstep(.22,1.15,r2)); c+=flash*vec3(1.,.96,.9);
        c=tone(c); float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,1.04-.14*smoothstep(.0,.20,.20-l)); c=mix(c,c*vec3(.965,1.0,1.03),.6); c=pow(c,vec3(1./2.3)); c=mix(c,c*c*(3.-2.*c),.07);
        float sz=max(1.,floor(res.y/620.+.5)); vec2 gp=floor(v*res/sz); float n=h(gp+fract(time*7.13)*911.)-.5, n2=texture2D(nz,gp/vec2(256.)*.5+vec2(h(vec2(floor(time*24.),1.)),h(vec2(2.,floor(time*24.))))).g-.5; float dk=1.05-.85*l; c+=(n*.042+n2*.05*vec3(1.,.9,1.15))*grain*dk*(.45+.45*min(ex*.35,1.6));
        c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*vec3(1.05,.92,.9),hurt*.55); c*=1.-hurt*.35*smoothstep(.1,.7,r2);
        vec2 e2=abs(v-.5)*2.; float mask=1.-smoothstep(.992,1.03,pow(pow(e2.x,11.)+pow(e2.y,11.),1./11.)); c*=mix(1.,mask,step(.01,lens));
        if(dead>0.){ float ln=h(vec2(floor(v.y*res.y*.5),floor(time*40.))); c=mix(c,vec3(ln)*.16,smoothstep(.55,1.,dead)); c*=1.-.35*dead; }
        gl_FragColor=vec4(max(c,0.)+(h(v*res+.5)-.5)/255.,1.); }`, { t, b: { value: null }, e: { value: null }, nz: { value: null }, oc: { value: null }, res: { value: new T.Vector2() }, rr: { value: new T.Vector2() }, us: { value: new T.Vector2(1, 1) }, time: { value: 0 }, dead: { value: 0 }, hurt: { value: 0 }, lens: { value: .13 }, grain: { value: 1 }, glitch: { value: 0 }, flash: { value: 0 }, aoK: { value: .85 }, mb: { value: new T.Vector2() } }); if (q.ao) this.out.defines = { AO: 1 };
    const o = { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false }; this.L = [new T.WebGLRenderTarget(1, 1, { ...o, type: T.HalfFloatType }), new T.WebGLRenderTarget(1, 1, { ...o, type: T.HalfFloatType })]; this.li = 0;
  }
  /** w,h: the most we ever draw; cw,ch: the canvas. Changing the scale moves the viewport and allocates nothing, so it never hitches. */
  size(w, h, cw, ch) {
    this.out.uniforms.res.value.set(cw, ch); if (this.w === w && this.h === h) return; this.w = w; this.h = h; const o = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter }; if (this.rt) { this.rt.depthTexture && this.rt.depthTexture.dispose(); this.rt.dispose(); } this.rt = new T.WebGLRenderTarget(w, h, { ...o, samples: this.q.msaa }); if (this.q.ao) { const d = this.rt.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); d.minFilter = d.magFilter = T.NearestFilter; } this.rt.scissorTest = true;
    (this.ch || []).forEach(x => x.forEach(y => y.dispose())); this.ch = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(a >> 1, 2); b = Math.max(b >> 1, 2); this.ch.push([new T.WebGLRenderTarget(a, b, { ...o, depthBuffer: false }), new T.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })]); }
    (this.oc || []).forEach(x => x.dispose()); if (this.q.ao) { const k = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false }; this.oc = [0, 1].map(() => new T.WebGLRenderTarget(Math.max(2, w >> 1), Math.max(2, h >> 1), k)); } this.setScale(this.s || 1);
  }
  setScale(s) { this.s = s; const w = Math.max(2, Math.round(this.w * s)), h = Math.max(2, Math.round(this.h * s)); this.rt.viewport.set(0, 0, w, h); this.rt.scissor.set(0, 0, w, h); this.us = this.us || new T.Vector2(); this.us.set(w / this.w, h / this.h); this.out.uniforms.us.value.copy(this.us); this.out.uniforms.rr.value.set(w, h); }
  pass(m, rt) { this.quad.material = m; this.r.setRenderTarget(rt); this.r.render(this.scene, this.cam); }
  run(dt, target = null, cam = null) {
    if (this.q.ao && cam) { const a = this.ao.uniforms, ty = Math.tan(cam.fov * Math.PI / 360); a.d.value = this.rt.depthTexture; a.us.value.copy(this.us); a.ipx.value.set(1 / this.oc[0].width, 1 / this.oc[0].height); a.pr.value.set(ty * cam.aspect, ty, 0, 0); this.pass(this.ao, this.oc[0]); const b = this.blur.uniforms; b.t.value = this.oc[0].texture; b.dir.value.set(1 / this.oc[0].width, 0); this.pass(this.blur, this.oc[1]); b.t.value = this.oc[1].texture; b.dir.value.set(0, 1 / this.oc[0].height); this.pass(this.blur, this.oc[0]); this.out.uniforms.oc.value = this.oc[0].texture; }
    const d = this.down.uniforms, n = this.ch.length; let s = this.rt; for (let i = 0; i < n; i++) { d.t.value = s.texture; d.px.value.set(.75 / (s.width * .5), .75 / (s.height * .5)); d.first.value = i ? 0 : 1; i ? d.us.value.set(1, 1) : d.us.value.copy(this.us); this.pass(this.down, this.ch[i][0]); s = this.ch[i][0]; }
    const l = this.lum.uniforms; l.t.value = this.ch[2][0].texture; l.p.value = this.L[this.li].texture; l.dt.value = dt; this.li ^= 1; this.pass(this.lum, this.L[this.li]);
    const u = this.up.uniforms; let t = this.ch[n - 1][0]; for (let i = n - 2; i >= 0; i--) { u.t.value = t.texture; u.b.value = this.ch[i][0].texture; u.px.value.set(1 / t.width, 1 / t.height); u.k.value = .62; this.pass(this.up, this.ch[i][1]); t = this.ch[i][1]; }
    const o = this.out.uniforms; o.t.value = this.rt.texture; o.b.value = t.texture; o.e.value = this.L[this.li].texture; this.pass(this.out, target);
  }
}
