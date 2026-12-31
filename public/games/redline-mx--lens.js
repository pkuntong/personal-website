// HDR lens pass. Resolve scene depth in metres, then apply focus and a short shutter.
function createLens(T,renderer){
 const supported=renderer.capabilities.isWebGL2 && renderer.extensions.has('EXT_color_buffer_float')
 if(!supported)return (scene,cam)=>renderer.render(scene,cam)
 let size=new T.Vector2(),rt=new T.WebGLRenderTarget(2,2,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(2,2),samples:0})
 const stage=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const lastClip=new T.Matrix4(),clip=new T.Matrix4()
 const u={wet:{value:0},seconds:{value:0},onboard:{value:0},prevClip:{value:new T.Matrix4()},sunDir:{value:new T.Vector3()},t:{value:rt.texture},z:{value:rt.depthTexture},px:{value:new T.Vector2()},focus:{value:5},aperture:{value:1},shutter:{value:0},seed:{value:0},planes:{value:new T.Vector2()}}
 const shader=new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 q;
 void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`varying vec2 q;
 uniform sampler2D t,z;
 uniform float wet,seconds,onboard,focus,aperture,shutter,seed;
 uniform vec2 px,planes;
 uniform mat4 prevClip;
 uniform vec3 sunDir;
 float meters(vec2 p){float d=texture2D(z,p).r;return planes.x/(1.-d*(1.-planes.x/planes.y));}
 void main(){
  float dist=meters(q);
  float coc=clamp(abs(1.-focus/dist)-.13,0.,1.)*aperture;
  vec2 v=q-.5;
  vec4 old=prevClip*vec4(q*2.-1.,texture2D(z,q).r*2.-1.,1.);
  vec2 motion=(q-old.xy/max(old.w,.001)*.5-.5)*shutter;
  vec2 streak=motion*min(1.,.022/max(.0001,length(motion)))*smoothstep(.06,.42,abs(1.-focus/dist)+.65*dot(v,v));
  streak*=mix(1.,smoothstep(1.1,2.7,dist),onboard);
  vec3 center=texture2D(t,q).rgb;
  vec3 sum=center*2.;float weight=2.;float occ=0.;
  vec2 tap=vec2(.93,.38);
  for(int i=0;i<12;i++){
   float f=(float(i)+.5)/12.;
   tap=mat2(-.73737,.67549,-.67549,-.73737)*tap;
   vec2 p=q+px*tap*sqrt(f)*(.72+coc)+streak*(f-.5);
   float neighbor=meters(p);float a=step(dist*.68,neighbor)*.9+.1;float delta=dist-neighbor;occ+=smoothstep(.03,.125,delta)*(1.-smoothstep(.22,.78,delta));
   sum+=texture2D(t,p).rgb*a;weight+=a;
  }
  vec3 rgb=sum/weight*(1.-occ*.022);
  vec3 shine=vec3(0.);
  for(int j=0;j<6;j++){
   tap=mat2(.5,.866,-.866,.5)*tap;
   shine+=max(vec3(0.),texture2D(t,q+tap*px*7.).rgb-1.25);
  }
  rgb+=min(shine*.012,vec3(.15));
  float separation=length((q-sunDir.xy)*vec2(px.y/px.x,1.));
  float scatter=sunDir.z*(.022+.46*smoothstep(6.,150.,dist));
  rgb+=vec3(1.,.41,.14)*scatter/(1.+separation*separation*15.);
  rgb*=1.13-.51*dot(v,v);
  vec3 low=vec3(.007,.011,.016);
  rgb+=low*(1.-smoothstep(.0,.14,dot(rgb,vec3(.28,.6,.12))));
  rgb=mix(vec3(dot(rgb,vec3(.2126,.7152,.0722))),rgb,.93);
  if(wet>.5){
   vec2 glass=q*vec2(px.y/px.x,1.)*15.;
   vec2 cell=floor(glass);
   float h=fract(sin(dot(cell,vec2(13.1,72.7)))*4375.14);
   float phase=fract(seconds*(.18+.14*h)+h*15.);
   vec2 bead=fract(glass)-vec2(.24+.52*fract(h*7.),.65-.33*phase*phase);
   bead.x*=1.28;
   float radius=(.032+.12*h*h)*smoothstep(0.,.1,phase)*(1.-smoothstep(.74,1.,phase));
   float mask=(1.-smoothstep(radius*.65,radius+.009,length(bead)))*smoothstep(.16,.59,length(v))*step(.36,h);
   vec3 refraction=texture2D(t,q+bead*.089).rgb*.71+.56*pow(max(0.,1.-length(bead-vec2(.02,.05))*21.),3.);
   rgb=mix(rgb,refraction,mask*.81);
  }
  gl_FragColor=vec4(rgb,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy+seed,vec2(.06711,.005837))))-.5;
  gl_FragColor.rgb+=.013*grain;
 }`})
 stage.add(new T.Mesh(new T.PlaneGeometry(2,2),shader))
 return (scene,camera,point,speed,tele,clock,dt,hard,key,golden,helmetView,storm)=>{
  u.wet.value=storm?1:0;u.seconds.value=clock
  u.onboard.value=helmetView?1:0
  renderer.getDrawingBufferSize(size)
  rt.setSize(size.x,size.y)
  u.px.value.set(1/size.x,1/size.y)
  u.focus.value=camera.position.distanceTo(point)
  u.planes.value.set(camera.near,camera.far)
  u.aperture.value=Math.min(8,size.y*(tele?.0054:helmetView?.0011:.0022))
  camera.updateMatrixWorld()
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  u.prevClip.value.copy(clip).invert().premultiply(lastClip)
  lastClip.copy(clip)
  u.shutter.value=hard||dt>.08?0:.006/Math.max(dt,.009)
  const dir=u.sunDir.value.copy(key).normalize()
  dir.y*=.45
  const front=dir.dot(camera.getWorldDirection(new T.Vector3()))
  dir.add(camera.position).project(camera).multiplyScalar(.5).addScalar(.5)
  dir.z=golden?Math.max(0,front):0
  u.seed.value=Math.floor(clock*24)%37
  renderer.setRenderTarget(rt);renderer.render(scene,camera);renderer.setRenderTarget(null)
  renderer.render(stage,ortho)
 }
}
