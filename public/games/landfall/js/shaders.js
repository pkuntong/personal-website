// Haze model shared by every material: height fog that glows toward the low sun.
import * as THREE from 'three';
import { SUN } from './core.js';
const f = v => v.toFixed(5);
export const HAZE = `
const vec3 SUND=vec3(${f(SUN.x)},${f(SUN.y)},${f(SUN.z)});
vec3 hazeCol(vec3 r){float s=max(dot(r,SUND),0.);float u=clamp(r.y*1.6+.12,0.,1.);
  vec3 c=mix(vec3(.150,.146,.182),vec3(.080,.100,.158),u);
  return c+vec3(1.25,.50,.17)*(pow(s,9.)*.46+pow(s,40.)*.55);}
float hazeAmt(float camY,vec3 r,float d){const float A=.0044,H=30.;float y=r.y*d;float k=A*exp(-max(camY,0.)/H);
  float t=abs(y)<.5?k*d:k*H*(1.-exp(-clamp(y,-camY-2.,1e5)/H))/r.y; t=max(t,0.)+.00016*d; return 1.-exp(-t);}
`;
export function installHaze() {
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = `#ifdef USE_FOG\n varying vec3 vFogV;\n#endif`;
  C.fog_vertex = `#ifdef USE_FOG\n vFogV=mvPosition.xyz;\n#endif`;
  C.fog_pars_fragment = `#ifdef USE_FOG\n varying vec3 vFogV;\n uniform float fogDensity;\n ${HAZE}\n#endif`;
  C.fog_fragment = `#ifdef USE_FOG
  {vec3 fw=vFogV*mat3(viewMatrix);float fd=length(fw);vec3 fr=fw/max(fd,1e-4);gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeCol(fr),hazeAmt(cameraPosition.y,fr,fd));}
#endif`;
}
