// Thick fibres of light from the glass: some end on the neurons of a topic,
// the rest leave in loose bundles and curl away into space. Beads of light
// slide along them, outward while Orbit speaks and inward while it listens.
// The pointer bends them, and sparks join it to the nearest neurons.
import {THREE,ORDER} from './stage.mjs';
import {HEAD,ADD,R,K} from './pulse.mjs';
import {ribbonGeo} from './ribbons.mjs';
import {rnd} from './forms.mjs';

const FIBRES={topic:3,bundles:7},SHARE={high:1,medium:.8,low:.5},SPARKS=9,REACH=170;
const V=(x,y,z)=>new THREE.Vector3(x,y,z),gauss=()=>(rnd()+rnd()+rnd()+rnd()-2)*1.05;

export function makeTendrils(stage,{pulse,regions}){
  const U=pulse.uniforms,root=new THREE.Group();
  // The core's units, turned to the axes of Orbit's world.
  root.scale.set(K,-K,-K);stage.world.add(root);
  const local=(x,y,z)=>V(x/K,-y/K,-z/K),HUBS=regions.map(r=>local(...r.center));
  const nodes=regions.map(r=>Array.from({length:r.n},(_,j)=>local(...r.base.subarray(j*3,j*3+3))));
  const SEG = 64, list = [];
  const near = (d, spread) => d.clone().add(V(gauss(), gauss(), gauss()).multiplyScalar(spread)).normalize().multiplyScalar(R * 1.01);
  // Topic fibres run from a lobe to its web.
  HUBS.forEach((hub, r) => { for (let k = 0; k < FIBRES.topic; k++) { const e = nodes[r][rnd() * nodes[r].length | 0], a = near(hub.clone().normalize(), .42), n = a.clone().normalize(), w = V(gauss(), gauss(), gauss()).multiplyScalar(.45);
    list.push({ p: [a, a.clone().addScaledVector(n, .7).add(w), e.clone().lerp(a, .35).add(w), e], m: [r, rnd(), .5 + rnd() * .7, 1], w: 1 + rnd() * .8 }); } });
  // Free fibres leave in loose bundles and curl away into space.
  for (let b = 0; b < FIBRES.bundles; b++) { const y = 1 - 2 * (b + .5) / FIBRES.bundles, a = b * 2.39996, q = Math.sqrt(1 - y * y), d = V(Math.cos(a) * q * 1.3, y * .85, Math.sin(a) * q * .7).normalize(), curl = V(gauss(), gauss(), gauss()).cross(d).multiplyScalar(1.3);
    for (let k = 0, n = 4 + (rnd() * 4 | 0); k < n; k++) { const s = near(d, .22), L = 1.7 + rnd() * 2.1, j = () => V(gauss(), gauss(), gauss()).multiplyScalar(.26);
      list.push({ p: [s, s.clone().addScaledVector(d, L * .4).add(j()), s.clone().addScaledVector(d, L * .75).addScaledVector(curl, .35).add(j()), s.clone().addScaledVector(d, L).addScaledVector(curl, .9).add(j()).add(j())], m: [-1, rnd(), .4 + rnd() * .8, 0], w: 1.1 + rnd() * 1.3 }); } }
  // Shuffled, so that a lower tier can draw the first part of them.
  for (let i = list.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [list[i], list[j]] = [list[j], list[i]]; }
  const g = ribbonGeo(list.map(l => ({ a0: l.p[0].toArray(), a1: l.p[1].toArray(), a2: l.p[2].toArray(), a3: l.p[3].toArray(), m: l.m, w: l.w })), SEG, { a0: 3, a1: 3, a2: 3, a3: 3, m: 4, u: 3 });
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, ...ADD, side: THREE.DoubleSide, vertexShader: HEAD + `attribute vec3 a0,a1,a2,a3,u;attribute vec4 m;varying float s,x,w,b,a;varying vec3 c;
    vec3 at(float k){vec3 sw=vec3(sin(t*.5+m.y*30.),cos(t*.43+m.y*21.),sin(t*.37+m.y*13.));vec3 q2=a2+sw*(.13+band.x*.12),q3=a3+(m.w<.5?sw.zxy*.2:.02*sin(vec3(1.,1.3,.8)*t+a3.yzx*4.));float v=1.-k;return v*v*v*a0*size+3.*v*v*k*a1*mix(size,1.,.4)+3.*v*k*k*q2+k*k*k*q3;}
    float bead(float k,float o){float q=fract(flow*(.11+m.z*.13)+m.y*7.+o);q=dir>0.?q:1.-q;float d=(k-q*1.15+.07)*dir;return exp(-d*d*(d>0.?5200.:900.))*(1.-q*.25);}
    void main(){s=u.x;float e=s<.98?.012:-.012;vec4 A=projectionMatrix*modelViewMatrix*vec4(at(s),1.),B=projectionMatrix*modelViewMatrix*vec4(at(s+e),1.);
    vec2 d=normalize((B.xy/B.w-A.xy/A.w)*view*sign(e)+1e-5);b=bead(s,0.)+bead(s,.47)*step(.6,m.y)+bead(s,.71)*step(.7,h1(m.y*91.))+(busy+band.y)*bead(s,.23);
    float F=m.x<-.5?0.:focus[int(m.x+.5)];float k=clamp(lensK/A.w,.5,1.8);w=u.z*mix(1.15,.5,s)*(1.+F*.5)*k;float half_=w*.5+2.2+b*5.5*k;x=u.y*half_;
    A=push(A,26.);float G=near(A);A.xy+=vec2(-d.y,d.x)*x*2./view*A.w;gl_Position=A;vec3 ice=vec3(.42,.72,1.);c=m.x<-.5?mix(ice,vec3(.16,.42,1.),s):mix(ice,tone[int(m.x+.5)],smoothstep(.1,.6,s));
    float grow=smoothstep(.5,1.,born)*1.12;a=smoothstep(grow,grow-.1,s)*step(.5,born)*(1.-dim*(1.-F)*.72)*(1.+F*.7+G*2.4)*mix(1.,m.x<-.5?.12:.7,s*s);}`,
    fragmentShader: `varying float s,x,w,b,a;varying vec3 c;void main(){float d=abs(x),l=clamp(w*.5+.6-d,0.,1.)*min(w,1.);float halo=exp(-d*d*.3)*.025;float B=b*exp(-d*d*(.9-.45*min(b,1.)));gl_FragColor=vec4((c*(l*.3+halo)+mix(c,vec3(1.),.6)*B*1.25+c*b*exp(-d*d*.12)*.16)*a*smoothstep(0.,.14,s),1.);}` }));
  mesh.frustumCulled = false; mesh.name = 'tendrils'; mesh.renderOrder = ORDER.scene; root.add(mesh);

  const all=nodes.flat(),spark=new Float32Array(SPARKS*6),light=new Float32Array(SPARKS*2),geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(spark,3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('a',new THREE.BufferAttribute(light,1).setUsage(THREE.DynamicDrawUsage));
  const sparks=new THREE.LineSegments(geometry,new THREE.ShaderMaterial({uniforms:U,...ADD,vertexShader:'attribute float a;varying float v;void main(){v=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:HEAD+'varying float v;void main(){gl_FragColor=vec4(mix(mood,vec3(1.),.5)*v,1.);}'}));
  sparks.frustumCulled=false;sparks.renderOrder=ORDER.scene;sparks.name='sparks';root.add(sparks);
  const p=V(0,0,0),total=g.index.count,setTier=tier=>g.setDrawRange(0,Math.floor(list.length*(SHARE[tier]||SHARE.medium))*SEG*6);
  setTier(stage.tier);if(total<6)root.visible=false;
  return {
    setTier,
    update(view){
      const [x,y,presence]=view.pointer;
      // Away from the glass, which answers the pointer itself.
      sparks.visible=presence>.05&&!view.calm&&!view.paused&&U.touch.value.w<.3;
      if(!sparks.visible)return;
      root.updateWorldMatrix(true,false);
      const near=[];
      for(const n of all){
        p.copy(n).applyMatrix4(root.matrixWorld).project(stage.camera);
        const d=Math.hypot((p.x+1)/2*view.W-x,(1-p.y)/2*view.H-y);
        if(d<REACH)near.push([d,n,p.z]);
      }
      light.fill(0);
      near.sort((a,b)=>a[0]-b[0]).slice(0,SPARKS).forEach(([d,n,z],i)=>{
        n.toArray(spark,i*6);
        root.worldToLocal(p.set(x/view.W*2-1,1-y/view.H*2,z).unproject(stage.camera)).toArray(spark,i*6+3);
        light[i*2]=(1-d/REACH)*.9*presence;light[i*2+1]=.5*presence;
      });
      geometry.attributes.position.needsUpdate=geometry.attributes.a.needsUpdate=true;
    }
  };
}
