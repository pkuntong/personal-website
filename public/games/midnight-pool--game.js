const $=id=>document.getElementById(id), C=$('under'),ctx=C.getContext('2d'),B=$('balls'),board=$('board'),pi=Math.PI,R=.345,H=Math.hypot;
let renderer,scene=new THREE.Scene(),cam=new THREE.OrthographicCamera(-14,14,8,-8,.1,50),sphere=new THREE.SphereGeometry(R,48,32);
cam.position.z=20;
try{renderer=new THREE.WebGLRenderer({canvas:B,alpha:true,antialias:true})}catch(e){}
let portrait,scale,level=0,list=[],cue,angle,remaining,moving=false,drag=false,msg='',total=0,previous=0,muted=false,ac;
const colors=['#fff4d7','#ffba00','#1245bb','#d6261a','#65359b','#ff6413','#00895a','#952034','#151319','#f9ac00','#1749b9','#cf201b'];
function add(n,x,y){
 let el=document.createElement('canvas');el.width=1024;el.height=512;let g=el.getContext('2d');
 g.fillStyle=n>8?colors[0]:colors[n];g.fillRect(0,0,1024,512);
 if(n>8){g.fillStyle=colors[n];g.fillRect(0,154,1024,204)}
 if(n)for(let u of [256,768]){
  g.fillStyle='#fff9e7';g.beginPath();g.arc(u,256,74,0,pi*2);g.fill();g.fillStyle='#161517';g.font='bold 107px Arial';g.textAlign='center';g.fillText(n,u,294)
 }
 let map=new THREE.CanvasTexture(el),mat=new THREE.ShaderMaterial({uniforms:{tex:{value:map}},vertexShader:`
 varying vec2 v;varying vec3 N;void main(){v=uv;N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
 uniform sampler2D tex;varying vec2 v;varying vec3 N;
 void main(){vec3 n=normalize(N),r=reflect(vec3(0.,0.,-1.),n);
 vec3 c=texture2D(tex,v).rgb;
 c*=.49+.51*max(0.,dot(n,normalize(vec3(-.3,.36,1.))));
 c+=vec3(.01,.16,.15)*pow(1.-n.z,2.);
 for(int i=-1;i<=1;i++){
 vec2 d=r.xy-vec2(float(i)*.49-.14,.56);
 float f=max(abs(d.x)*.56,abs(d.y));
 c+=vec3(.94,.98,1.)*(.72*(1.-smoothstep(.057,.099,f))+.22*exp(-dot(d,d)*15.))*step(0.,r.z);}
 c+=.16*pow(1.-n.z,4.);
 gl_FragColor=vec4(c,1.);}`});
 let mesh=new THREE.Mesh(sphere,mat);scene.add(mesh);mesh.rotation.z=.37*Math.sin(n*7);
 let a={n,x,y,u:0,v:0,mesh};list.push(a);return a
}
function setup(l){
 level=l;total=previous;remaining=[6,10,14][l];moving=false;msg='';$('overlay').hidden=true;
 list.forEach(a=>{scene.remove(a.mesh);a.mesh.material.uniforms.tex.value.dispose();a.mesh.material.dispose()});list=[];
 cue=add(0,-6,0);
 let sets=[[[1,2.7,-2.91],[3,7,-1.35],[8,6,3]],[[2,1,-2],[5,1,2],[9,7,0],[4,-7,-4],[8,8,4]],[[1,2,0],[10,4,-3],[3,7,1],[6,-3,3],[9,-8,-3],[7,8,-4],[8,1,4]]];
 sets[l].forEach(a=>add(...a));angle=Math.atan2(list[1].y,list[1].x+6);draw()
}
function resize(){
 portrait=innerHeight>innerWidth;let m=board.parentNode;
 scale=Math.min(m.clientWidth/(portrait?16:28),m.clientHeight/(portrait?28:16));
 board.style.cssText='width:'+scale*28+'px;height:'+scale*16+'px;transform:translate(-50%,-50%) rotate('+(portrait?90:0)+'deg)';
 let q=Math.min(100,Math.ceil(scale*devicePixelRatio));C.width=q*28;C.height=q*16;renderer?.setSize(C.width,C.height,false);draw()
}
function line(x,y,X,Y,c,w){
 ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()
}
function disk(x,y,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,2*pi);ctx.fill()}
function draw(){
 if(!cue)return;
 let q=C.width/28;ctx.setTransform(q,0,0,q,14*q,8*q);ctx.clearRect(-14,-8,28,16);
 let live=list.filter(a=>!a.dead),count=live.filter(a=>a.n).length;
 $('rack').textContent=(level+1)+' / 3';$('shots').textContent=remaining;$('left').textContent=count;
 $('hint').textContent=moving?'Balls in motion…':msg||(count===1?'Finish with the black 8.':'Tap or drag to aim. Sink the 8 last.');
 $('shoot').disabled=moving||!$('overlay').hidden;
 for(let a of live){
 let {x,y}=a;a.mesh.position.set(x,-y,0);
 let s=ctx.createRadialGradient(x+.05,y+.09,.18,x+.05,y+.09,.57);s.addColorStop(0,'#000d');s.addColorStop(.47,'#00110fb0');s.addColorStop(1,'#0000');disk(x+.05,y+.09,.58,s);
 if(!renderer){let f=ctx.createRadialGradient(x-.11,y-.14,.01,x,y,R);f.addColorStop(0,'white');f.addColorStop(.35,colors[a.n]);f.addColorStop(.74,colors[a.n]);f.addColorStop(1,'#101314');disk(x,y,R,f);if(a.n){disk(x,y,.145,'ivory');ctx.font='bold .22px Arial';ctx.fillStyle='black';ctx.textAlign='center';ctx.fillText(a.n,x,y+.078)}}
 }
 if((!moving||strike)&&!cue.dead){
 let {x,y}=cue,u=Math.cos(angle),v=Math.sin(angle),t=Math.min((12-R-Math.sign(u)*x)/Math.abs(u),(6-R-Math.sign(v)*y)/Math.abs(v)),hit;
 for(let a of live.slice(1)){let dx=a.x-x,dy=a.y-y,d=dx*u+dy*v,h=4*R*R-(dx*v-dy*u)**2;if(h>=0&&d>0&&d-Math.sqrt(h)<t){t=d-Math.sqrt(h);hit=a}}
 let X=x+u*t,Y=y+v*t;
 ctx.setLineDash([.12,.12]);line(x,y,X,Y,'#ffffffe0',.036);ctx.setLineDash([]);
 disk(X,Y,R,'#ffffff18');ctx.strokeStyle='#fffd';ctx.lineWidth=.027;ctx.stroke();
 if(hit){let dx=(hit.x-X)/(2*R),dy=(hit.y-Y)/(2*R);line(hit.x,hit.y,hit.x+2*dx,hit.y+2*dy,hit.n===8&&count>1?'#ff715b':'#ffe5a9',.048)}
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.translate(strike?-.34-(1-strike)*(.15+$("power").value*.004):-.49-$("power").value*.004,0);
 let grad=ctx.createLinearGradient(0,-.11,0,.11);['#633915','#fff1c8','#d8a768','#624126'].forEach((c,i)=>grad.addColorStop(i/3,c));
 ctx.shadowColor='#0009';ctx.shadowBlur=.13*q;ctx.shadowOffsetY=.11*q;ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(0,-.067);ctx.lineTo(-12,-.145);ctx.lineTo(-12,.145);ctx.lineTo(0,.067);ctx.fill();ctx.shadowColor='transparent';
 for(let [a,w,c] of [[-12,5,'#24191a'],[-7.2,.08,'#dab780'],[-7,.07,'#dab780'],[-.27,.21,'#fffadf'],[-.06,.06,'#5497ae']])ctx.fillStyle=c,ctx.fillRect(a,a<-1?-.11:-.07,w,a<-1?.22:.14);ctx.restore()
 }
 renderer?.render(scene,cam)
}
let early=false,last=0,strike=0;
function audio(){try{ac??=new AudioContext();if(ac.state==='suspended')ac.resume()}catch(e){}}
function tick(f,p,d=.055){
 if(!ac||muted||p<.015)return;
 let t=ac.currentTime;
 for(let i of [1,2.65,4.2]){
 let o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f*i;g.gain.setValueAtTime(Math.min(.24,p)/i,t);g.gain.exponentialRampToValueAtTime(.0001,t+d/i);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d)}
}
function step(dt){
 for(let a of list){
 if(a.dead)continue;
 let speed=H(a.u,a.v);if(!speed)continue;
 let dx=a.u*dt,dy=a.v*dt;
 a.x+=dx;a.y+=dy;
 a.mesh.rotateOnWorldAxis(new THREE.Vector3(dy,dx,0).normalize(),speed*dt/R);
 let loss=Math.max(0,1-(5.8+.18*speed)*dt/speed);a.u*=loss;a.v*=loss;
 let x=Math.abs(a.x),y=Math.abs(a.y);
 if(H(12.1-x,6.1-y)<.905||H(x,6.22-y)<.84){
 a.dead=true;a.mesh.visible=false;a.u=a.v=0;tick(114,.23,.22);
 if(a.n===8&&list.some(b=>!b.dead&&b.n&&b.n!==8))early=true;
 continue}
 if(x>12-R){a.x=Math.sign(a.x)*(12-R);a.u=-a.u*.79;tick(210,Math.abs(a.u)*.009)}
 if(y>6-R){a.y=Math.sign(a.y)*(6-R);a.v=-a.v*.79;tick(210,Math.abs(a.v)*.009)}
 }
 for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
 let a=list[i],b=list[j];if(a.dead||b.dead)continue;
 let x=b.x-a.x,y=b.y-a.y,d=H(x,y);if(d>=2*R||!d)continue;
 x/=d;y/=d;let r=(2*R-d)/2;
 a.x-=x*r;a.y-=y*r;b.x+=x*r;b.y+=y*r;
 let impact=.976*((a.u-b.u)*x+(a.v-b.v)*y);if(impact<=0)continue;
 a.u-=impact*x;a.v-=impact*y;b.u+=impact*x;b.v+=impact*y;tick(630,impact*.012)
 }
}
function popup(title,copy,action,fn,help=false){
 $('overlay').hidden=false;$('tag').textContent='Midnight Pool  /  Rack 0'+(level+1);$('titleText').textContent=title;$('copy').textContent=copy;$('go').textContent=action;$('go').onclick=fn;$('retry').hidden=!help;$('retry').onclick=()=>setup(level)
}
function finish(){
 moving=false;let black=list.find(a=>a.n===8);
 if(early||black.dead&&cue.dead)return popup('Foul',early?'The 8 dropped too soon. Clear every color first.':'The cue ball fell with the 8. Keep it on the table.','Try again',()=>setup(level));
 if(black.dead){
 if(level<2)return popup('Rack cleared',remaining+' shots to spare. The next rack adds two balls.','Next rack',()=>{previous=total;setup(level+1)});
 let best=total;try{best=Math.min(total,Number(localStorage.midnightBest)||999);localStorage.midnightBest=best}catch{}
 return popup('Table mastered','All three racks cleared in '+total+' shots. Personal best · '+best,'Play again',()=>{previous=0;setup(0)})
 }
 if(cue.dead){remaining=Math.max(0,remaining-1);msg='Scratch! One extra shot lost.';cue.dead=false;cue.mesh.visible=true;
 for(let i=0;i<80;i++){cue.x=-6-Math.floor(i/10);cue.y=i?i%10-4.5:0;if(list.every(a=>a===cue||a.dead||H(a.x-cue.x,a.y-cue.y)>.72))break}}
 if(!remaining)return popup('Out of shots','You have '+list.filter(a=>a.n&&!a.dead).length+' left. Try a softer shot to control the cue ball.','Retry rack',()=>setup(level));
}
function frame(t){
 if(!moving)return;
 let dt=Math.min(.08,(t-last)/1000);last=t;
 while(dt>0){let h=Math.min(dt,1/240);step(h);dt-=h}
 if(!list.some(a=>a.u||a.v))finish();else requestAnimationFrame(frame);
 draw()
}
function shoot(){
 if(moving||!$('overlay').hidden)return;
 audio();early=false;msg='';moving=true;drag=false;remaining--;total++;
 let start=performance.now(); requestAnimationFrame(function swing(now){strike=Math.min(1,(now-start)/105);draw();if(strike<1)return requestAnimationFrame(swing);strike=0;let v=5+.32*$('power').value;cue.u=v*Math.cos(angle);cue.v=v*Math.sin(angle);tick(340,v*.01,.085);last=performance.now();requestAnimationFrame(frame)})
}
function aim(e){
 if(!drag||moving)return;
 let r=board.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/scale,y=(e.clientY-r.top-r.height/2)/scale;
 if(portrait)[x,y]=[y,-x];
 if(H(y-cue.y,x-cue.x)>.14)angle=Math.atan2(y-cue.y,x-cue.x);msg='';draw()
}
board.onpointerdown=e=>{board.setPointerCapture(e.pointerId);drag=true;aim(e)};board.onpointermove=aim;board.onlostpointercapture=()=>drag=false;
$('power').oninput=()=>{$('pct').textContent=$('power').value+'%';draw()};
$('shoot').onclick=shoot;$('sound').onclick=()=>{audio();muted=!muted;$('sound').textContent=muted?'×':'♪';tick(440,.1)};
$('help').onclick=()=>{if(!moving)popup('Clear the table','Tap a target or drag to aim. The gold line predicts its path. Set power and shoot. Sink all colors before the 8. A scratch costs an extra shot. Scratch on the 8 and you lose the rack. Use the curved arrows or ← → for fine aim and space to shoot.','Resume',()=>{$('overlay').hidden=true;draw()},true)};
onkeydown=e=>{if(moving||!$('overlay').hidden)return;if(e.code==='Space'){e.preventDefault();if(!e.repeat)shoot()}if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();angle+=(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?.001:.004);draw()}};
onresize=resize;resize();setup(0)
for(let id of ['ccw','cw'])$(id).onclick=()=>{if(!moving){angle+=(id==='cw'?1:-1)*.003;draw()}}
