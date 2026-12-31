// Spectators are built in local coordinates facing +Z. Meshes are batched per track section.
function buildCrowd(){
 const zones=[],timeOfDay={value:0},skin=[0x6a3927,0xc78d67,0xe7b38b,0x955636,0xd99766,0xb06d47],shirts=[0x223245,0xe2d9bd,0xd0381b,0x1b2424,0x5d633e,0x26262a,0x912729,0xe2e4df,0x006f92,0x423f44,0xdec545],hair=[0x39261b,0x201711,0xba8051,0x352920,0x15171c,0x755445],jeans=[0x293448,0x393d48,0x5c554b,0x1b1f24,0x3e5467],pick=a=>a[Math.floor(rnd()*a.length)]
 const shader=m=>{
  m.onBeforeCompile=s=>{
   s.uniforms.seconds=timeOfDay
   s.vertexShader='uniform float seconds; attribute vec4 gesture;attribute vec3 hinge;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float a=gesture.x*sin(seconds*gesture.y+gesture.z);
   vec3 rel=transformed-hinge;
   transformed.xy=hinge.xy+mat2(cos(a),sin(a),-sin(a),cos(a))*rel.xy;
   transformed.y+=gesture.w*.035*sin(seconds*3.6+gesture.z);
   `)
  }
 }
 const look=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});shader(look)
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});shader(depth)
 const oldSeed=seed
 for(let [zone,[d,side]] of fanSites.entries()){
  let positions=[],rgb=[],indices=[],gestures=[],hinges=[]
  const zoneOrigin=loc(d,side*8.1)
  let facing=right(dir(d)).multiplyScalar(-side)
  const yaw=Math.atan2(facing.x,facing.z),inverse=new T.Quaternion().setFromAxisAngle(Y,-yaw)
  for(let k=0;k<(zone<6?24:16);k++){
   const row=k>=14?1:0,dist=d+(k%14-6.5)*.73+(row?.28:0)+rnd()*.095
   const x=side*(7.75+.23*rnd()+row*.76)
   let offset=loc(dist,x);offset.y=sideY(dist,x)+.025
   offset.sub(zoneOrigin).applyQuaternion(inverse)
   const h=.89+rnd()*.18,phase=rnd()*tau,speed=3.6+rnd()*3.2
   const pivot=V(),orient=new T.Quaternion().setFromAxisAngle(Y,(rnd()-.5)*.87),point=p=>p.clone().multiplyScalar(h).applyQuaternion(orient).add(offset)
   const face=pick(skin),tee=pick(shirts),pants=pick(jeans),head=pick(hair),black=0x16161a,light=0xe5e0cc
   const width=.89+.24*rnd(),style=rnd(),cap=rnd()<.57,shorts=rnd()<.66
   let wave=0
   function tube(a,b,r1,r2,c,n=6,flatten=1){
    const color=new T.Color(c),start=positions.length/3,axis=b.clone().sub(a).normalize()
    const A=V(1,0,0);if(abs(axis.x)>.87)A.set(0,0,1)
    A.addScaledVector(axis,-axis.dot(A)).normalize()
    const B=axis.clone().cross(A)
    for(let t=0;t<2;t++)for(let i=0;i<n;i++){
     const u=i*tau/n,r=t?r2:r1,local=(t?b:a).clone().addScaledVector(A,r*cos(u)).addScaledVector(B,r*flatten*sin(u))
     const p=point(local),lum=(.8+.2*t)*(.85+.15*clamp(local.y,0,1))
     positions.push(p.x,p.y,p.z);rgb.push(color.r*lum,color.g*lum,color.b*lum)
     gestures.push(wave,speed,phase,clamp(local.y-.3,0,1));hinges.push(pivot.x,pivot.y,pivot.z)
    }
    for(let i=0;i<n;i++){
     let j=start+i,l=start+(i+1)%n;indices.push(j,l,j+n,l,l+n,j+n)
     if(i>0&&i<n-1)indices.push(start,l,j,start+n,j+n,l+n)
    }
   }
   for(let sign of [-1,1]){
    let ankle=V(.157*sign,.1,rnd()*.16-.08),knee=V(.127*sign,.51,ankle.z+.042),hip=V(sign*.094,.92,0)
    tube(ankle,knee,.044,.071,shorts?face:pants)
    tube(knee,hip,.09,.112,pants)
    tube(V(ankle.x,.066,ankle.z-.08),V(ankle.x,.054,ankle.z+.168),.066,.068,black,5,.66)
    tube(V(ankle.x,.023,ankle.z-.08),V(ankle.x,.023,ankle.z+.17),.068,.068,light,4,.23)
   }
   tube(V(0,.87,0),V(0,1.08,0),.19*width,.18*width,tee,8,.7)
   tube(V(0,1.06,0),V(0,1.365,.016),.178*width,.23*width,tee,8,.71)
   tube(V(0,1.36,.016),V(0,1.45,.016),.228*width,.118,tee,8,.71)
   tube(V(0,1.425,.022),V(0,1.55,.035),.077,.067,face)
   if(rnd()<.75)tube(V(-.089,1.288,.157),V(.089,1.29,.157),.023,.016,tee===light?black:light,4,.55)
   tube(V(0,1.49,.064),V(0,1.561,.041),.064,.094,face,8,1.12)
   tube(V(0,1.555,.041),V(0,1.672,.034),.094,.102,face,8,1.09)
   tube(V(0,1.64,.027),V(0,1.721,.025),.108,.076,head,8,1.07)
   tube(V(0,1.517,-.027),V(0,1.667,-.018),.069,.093,head,7,.79)
   if(!cap&&rnd()<.44)tube(V(0,1.322,-.094),V(0,1.63,-.034),.117,.097,head,7,.81)
   if(cap){
    const fabric=pick([black,tee,0xb02216,light])
    tube(V(0,1.64,.033),V(0,1.74,.026),.119,.073,fabric,9,1.11)
    tube(V(0,1.665,.109),V(0,1.649,.229),.1,.08,fabric,5,.114)
   }
   tube(V(0,1.614,.137),V(0,1.573,.161),.015,.018,face,5)
   for(let sign of [-1,1]){
    tube(V(.096*sign,1.57,.025),V(.096*sign,1.617,.033),.019,.017,face,4)
    tube(V(.012*sign,1.612,.144),V(.086*sign,1.615,.116),.029,.023,black,5,.88)
   }
   for(let sign of [-1,1]){
    let shoulder=V(sign*.19*width,1.37,.018),elbow=V(sign*.24,1.09,.085),hand=V(sign*.197,.85,.15)
    const phone=style<.24,raised=style>.59&&(sign>0||style>.83)
    if(raised){elbow=V(sign*.33,1.613,.118);hand=V(sign*(.26+rnd()*.2),1.883,.14)}
    else if(phone){elbow=V(sign*.184,1.236,.252);hand=V(sign*.067,1.49,.386)}
    else if(style<.48){elbow=V(sign*.235,1.121,.131);hand=V(-sign*.025,1.179,.219)}
    pivot.copy(point(shoulder));wave=raised?.28:phone?.015:.04
    let sleeve=shoulder.clone().lerp(elbow,.57)
    tube(shoulder,sleeve,.093,.076,tee);tube(sleeve,elbow,.059,.049,face)
    tube(elbow,hand,.054,.036,face)
    tube(hand,hand.clone().add(V(0,.074,.023)),.045,.036,face)
    if(sign>0&&phone)tube(V(-.086,1.536,.403),V(.086,1.536,.403),.051,.051,black,4,.28)
   }
  }
  let g=new T.BufferGeometry()
  for(let [name,array,n] of [['position',positions,3],['color',rgb,3],['gesture',gestures,4],['hinge',hinges,3]])g.setAttribute(name,new T.Float32BufferAttribute(array,n))
  g.setIndex(indices);g.computeVertexNormals()
  let o=mesh(g,look);o.customDepthMaterial=depth;o.castShadow=true;o.position.copy(zoneOrigin);o.rotation.y=yaw;zones.push(o)
 }
 seed=oldSeed
 return (eye,t)=>{timeOfDay.value=t;for(let o of zones)o.visible=o.position.distanceToSquared(eye)<(performanceMode?52:96)**2}
}
