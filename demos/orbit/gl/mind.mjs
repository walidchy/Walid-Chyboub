// The living core: a web of glowing neurons inside a sphere of glass. It
// pictures what Orbit is about: when a topic opens, or a project, technology or
// number comes up, the web dissolves into particles and they take its shape
// (forms.mjs, pictures.mjs). Left alone, it daydreams about Walid's work. The
// core stands in view space, so a form always faces the visitor; dragging still
// turns it.
import {THREE,ORDER} from './stage.mjs';
import {HEAD,ADD,R,K} from './pulse.mjs';
import {makeNet,makeForm,makeSecond,makePicture,BUILDERS,LIVE,rnd} from './forms.mjs';
import {readPictures} from './pictures.mjs';
import {ribbonGeo} from './ribbons.mjs';

const POINTS={high:34000,medium:16000,low:6000},CELLS={high:1500,medium:1000,low:600};
const pause=()=>new Promise(resolve=>setTimeout(resolve));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// Where a neuron is right now: it drifts, swells with the voice, and leans toward a finger on the glass.
const V=(x,y,z)=>new THREE.Vector3(x,y,z),C=h=>new THREE.Color(h),clamp=THREE.MathUtils.clamp;
const ALIVE = `vec3 alive(vec3 p){float r=length(p);p+=.03*sin(p.yzx*5.+t*vec3(.7,.9,.8));p*=1.+.018*sin(t*1.15)+band.x*.05+band.y*.075*sin(r*8.-t*10.)+waves(p)*.05;
  vec3 e=touch.xyz*${(R * .8).toFixed(3)};float d=distance(p,e);p=mix(p,e,touch.w*.42*exp(-d*d*2.4));p*=mix(.12,1.,smoothstep(0.,1.,solid))*smoothstep(.05,.9,born);return min(1.,${(R * .965).toFixed(3)}/length(p))*p;}
  float heart(vec3 p){return exp(-dot(p,p)*3.);}`;

export async function makeMind(stage,{pulse,tones,details=[],dreams=[]}){
  const U=pulse.uniforms,root=new THREE.Group(),gyro=[];
  root.name='mind';root.scale.setScalar(K);stage.scene.add(root);
  // Built for the first tier; a lower tier later draws a part of it. Work is
  // split so that the page stays responsive while the core is prepared.
  const COUNT=POINTS[stage.tier]||POINTS.medium,net=makeNet(CELLS[stage.tier]||CELLS.medium);
  await pause();
  await Promise.all([readPictures(),document.fonts.load('700 60px "Space Grotesk"').catch(()=>{})]);
  const forms=[];
  for(let i=0;i<BUILDERS.length;i++){forms.push(makeForm(i,COUNT));await pause()}
  forms.push(makeSecond(COUNT));await pause();

  /* ---------- the resting web ---------- */
  {
  const L = net.links.length, lp = new Float32Array(L * 6), lm = new Float32Array(L * 4), N = net.nodes.length, np = new Float32Array(N * 3), nm = new Float32Array(N * 2);
  net.links.forEach(([a, b], i) => { net.nodes[a].toArray(lp, i * 6); net.nodes[b].toArray(lp, i * 6 + 3); const o = rnd(); lm.set([0, o, 1, o], i * 4); });
  net.nodes.forEach((v, i) => { v.toArray(np, i * 3); nm.set([rnd(), rnd() ** 3.2], i * 2); });
  const G = (p, m, d) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('m', new THREE.BufferAttribute(m, d)); return g; };
  const wires = new THREE.LineSegments(G(lp, lm, 2), new THREE.ShaderMaterial({ uniforms: U, ...ADD, vertexShader: HEAD + ALIVE + `attribute vec2 m;varying vec3 c;varying float u,o,a;void main(){u=m.x;o=m.y;vec3 q=(bm*vec4(position,1.)).xyz;float h=heart(q),T=touch.w*exp(-sq(distance(q,touch.xyz*1.3))*3.);q=alive(q);vec4 v=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*v;
    float depth=clamp(1.1-(-v.z-length(cameraPosition))*.7,.45,1.5);c=mix(mix(mood,vec3(.36,.34,1.),.6),vec3(.8,.85,1.),h*.3+T*.5);a=(.1+h*.01+T*.6+waves(q)*.4+band.y*h*.12)*depth*solid*smoothstep(.45,.95,born);}`,
    fragmentShader: HEAD + 'varying vec3 c;varying float u,o,a;void main(){float s=fract(flow*(.16+o*.22)+o*17.);s=dir>0.?s:1.-s;float g=exp(-sq((u-s*1.5+.25)*8.))*step(.62-band.y*.3-busy*.3,h1(o*91.));gl_FragColor=vec4(c*a*(1.+g*5.),1.);}' }));
  const cells = new THREE.Points(G(np, nm, 2), new THREE.ShaderMaterial({ uniforms: U, ...ADD, vertexShader: HEAD + ALIVE + `attribute vec2 m;varying vec3 c;varying float a,h;void main(){vec3 q=(bm*vec4(position,1.)).xyz;h=heart(q);float T=touch.w*exp(-sq(distance(q,touch.xyz*1.3))*3.),W=waves(q);q=alive(q);float f=pow(max(0.,sin(t*(.5+m.x*1.2)*(1.+busy)+m.x*70.)),24.);vec4 v=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*v;
    float depth=clamp(1.1-(-v.z-length(cameraPosition))*.7,.45,1.5);gl_PointSize=(2.2+m.y*9.+f*4.+T*6.+W*4.+h*m.x*2.5+band.y*h*3.)*px*1.18*lensK/-v.z;float star=step(.72,m.x)*h;c=mix(mix(mood,vec3(.4,.39,1.),.62),vec3(1.),min(1.,star+f*.6+T*.6));a=(.3+star*.75+f*.7+T*.8+W*.6+band.y*h*.3)*depth*solid*smoothstep(.3,.9,born);}`,
    fragmentShader: 'varying vec3 c;varying float a,h;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*a*(smoothstep(.62,.4,d)*.85+max(0.,1.-d)*max(0.,1.-d)*(.35+h*.5)),1.);}' }));
  // Light gathers at the heart and swells with the voice.
  const heart = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: U, ...ADD, vertexShader: 'varying vec2 q;void main(){q=uv*2.-1.;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=position.xy*3.1;gl_Position=projectionMatrix*m;}', fragmentShader: HEAD + 'varying vec2 q;void main(){float d=length(q),k=pow(max(0.,1.-d),2.4);gl_FragColor=vec4((mix(mood,vec3(.36,.3,1.),.6)*k*.1+vec3(.7,.75,1.)*pow(k,3.)*.035)*(.8+band.x*1.6+band.y*.8)*mix(.25,1.,solid)*smoothstep(.1,.7,born),1.);}' }));
  for (const m of [wires, cells, heart]) m.frustumCulled = false, m.renderOrder = ORDER.interior, root.add(m);

  }
  /* ---------- the particles that carry it from the web into each form ---------- */
  const n = COUNT, g = new THREE.BufferGeometry(), home = new Float32Array(n * 3), s = new Float32Array(n * 4), o = new Float32Array(n * 3), L = net.links;
  for (let j = 0; j < n; j++) {
    const [a, b] = L[rnd() * L.length | 0]; net.nodes[a].clone().lerp(net.nodes[b], rnd()).toArray(home, j * 3);
    const r = 3 + rnd() * 6, t = rnd() * 6.283; o.set([Math.cos(t) * r, (rnd() - .5) * 1.6 + Math.sin(t * 2) * .7, Math.sin(t) * r], j * 3); s.set([rnd(), rnd(), rnd(), rnd()], j * 4);
  }
  const at = [{ p: home, m: new Float32Array(n * 4) }, ...forms].map(({ p, m }) => ({ p: new THREE.BufferAttribute(p, 3), m: new THREE.BufferAttribute(m, 4) }));
  g.setAttribute('s', new THREE.BufferAttribute(s, 4)); g.setAttribute('o', new THREE.BufferAttribute(o, 3));
  // A shape is 'web', a form ('form:2') or a picture. Pictures are drawn when
  // they are first needed; two slots take turns holding them, since only the
  // shape being left and the one being reached are ever on the GPU's mind.
  const FORMS=Object.fromEntries(['web',...BUILDERS.map((_,i)=>'form:'+i),'form:2b'].map((key,i)=>[key,at[i]]));
  const slots=[0,1].map(()=>({p:new THREE.BufferAttribute(new Float32Array(n*3),3),m:new THREE.BufferAttribute(new Float32Array(n*4),4)})),drawn=new Map();
  let slot=0,current='web',now=FORMS.web;
  function shapeOf(key,what){
    if(FORMS[key])return FORMS[key];
    let cells=drawn.get(key);
    if(!cells){drawn.set(key,cells=makePicture(what,n));if(drawn.size>14)drawn.delete(drawn.keys().next().value)}
    const into=slots[slot^=1];
    into.p.array.set(cells.p);into.m.array.set(cells.m);into.p.needsUpdate=into.m.needsUpdate=true;
    return into;
  }
  const put=(from,to)=>{g.setAttribute('position',from.p);g.setAttribute('ma',from.m);g.setAttribute('to',to.p);g.setAttribute('mb',to.m)};
  put(now,now);
  const tint=new THREE.Color('#ffffff');
  function reshape(key,what,tone){
    if(tone)tint.set(tone);
    if(key===current)return;
    const next=shapeOf(key,what);
    put(now,next);U.src.value=current==='web'?0:1;U.dst.value=key==='web'?0:1;
    if(current==='web')U.objTone.value.copy(tint);
    current=key;now=next;U.morph.value=0;
  }
  U.src = { value: 0 }; U.dst = { value: 0 };
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, ...ADD, vertexShader: HEAD + ALIVE + LIVE + `uniform float src,dst;attribute vec4 s,ma,mb;attribute vec3 to,o;varying vec3 c;
    void main(){float b=clamp((born*1.45-s.x*.45),0.,1.);b=b*b*(3.-2.*b);float a=(1.-b)*(3.5+s.y*2.),ga,gb;mat4 mv=modelViewMatrix*bm;
    float k=clamp(morph*1.5-s.x*.5,0.,1.);k=k*k*(3.-2.*k);float mid=k*(1.-k)*4.;vec3 A=(bm*vec4(live(position,ma,mv,ga),1.)).xyz,B=(bm*vec4(live(to,mb,mv,gb),1.)).xyz;float glow=mix(ga,gb,k),form=mix(src,dst,k);
    vec3 q=mix(A,B,k);float sw=mid*(1.2+s.y);q.xz=mat2(cos(sw),-sin(sw),sin(sw),cos(sw))*q.xz;q=mix(q,normalize(q+(s.xyz-.5)*.4)*(1.05+s.z*.4),mid*.6);
    q=mix(o,q,b);q.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz;q.y+=sin(b*3.14)*(s.z-.5)*1.8;q*=1.+band.x*.03;
    float W=waves(q);vec4 m=modelViewMatrix*vec4(q,1.);gl_Position=push(projectionMatrix*m,8.*form);float g=near(gl_Position),h=heart(q);
    gl_PointSize=(.85+s.z*s.z*1.1+W*1.8+(1.-b)*1.2+band.z*1.2*s.x+form*(.5+min(glow,2.)*.35)+mid*.7+g)*px*lensK/-m.z;
    vec3 rest=mix(mix(mood,vec3(.4,.4,1.),.5),vec3(1.),h*.7)*(.03+s.z*.05),shape=mix(objTone,vec3(.85,.95,1.),.1+.45*step(.84,s.w)+.25*clamp(glow-1.2,0.,1.))*(.2+s.z*.32)*glow;
    c=(mix(rest,shape,max(form,mid*.35))+mix(mood,objTone,form)*(W*.8+(1.-b)*.3+band.z*s.x*.6+g*.35*min(glow,1.)+mid*.16))*smoothstep(0.,.12,born);}`,
    fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*pow(max(0.,1.-d),1.6),1.);}' }));
  pts.frustumCulled = false; pts.name = 'mind.particles'; pts.renderOrder = ORDER.interior; root.add(pts);

  /* ---------- the glass ---------- */
  {
  // The far inside of the glass is dark and writes depth: what lies behind the core stays hidden, the brain inside shows.
  const ball = new THREE.SphereGeometry(R, 96, 64), vs = HEAD + `varying vec3 n,v,p;void main(){p=position;float W=waves(p);vec3 q=p*(1.+W*.02+band.x*.045+band.y*.012*sin(p.y*22.+t*9.))*smoothstep(.1,.55,born);vec4 m=modelViewMatrix*vec4(q,1.);n=normalMatrix*normal;v=-m.xyz;gl_Position=projectionMatrix*m;}`;
  const inside = new THREE.Mesh(ball, new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, vertexShader: vs, fragmentShader: HEAD + `varying vec3 n,v,p;void main(){if(born<.1)discard;float f=1.-abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(vec3(.001,.006,.03)+mix(vec3(.012,.025,.2),mood*.1,.3)*sq(f)*(.6+band.x)+vec3(.006,.008,.045)*n3(p*2.+t*.15),1.);}` }));
  inside.renderOrder = ORDER.occluder;
  const glass = new THREE.Mesh(ball, new THREE.ShaderMaterial({ uniforms: U, ...ADD, vertexShader: vs, fragmentShader: HEAD + `varying vec3 n,v,p;void main(){vec3 N=normalize(n),V=normalize(v);float f=1.-max(dot(N,V),0.),key=dot(N.xy,normalize(vec2(-.8,.55)))*.5+.5;
    vec3 L=mix(vec3(.02,.3,1.),mood,.45);float a=n3(p*2.2+vec3(0.,t*.16,t*.1)),b=n3(p*5.+a*3.-t*.2);float vein=pow(1.-abs(b*2.-1.),14.)*smoothstep(.45,.75,a);float W=waves(p),T=touch.w*exp(-sq(distance(normalize(p),touch.xyz)*3.2));
    vec3 c=L*pow(f,2.6)*(.35+1.5*key*key)+vec3(.65,.93,1.)*pow(f,8.)*(.3+2.6*key*key)+vec3(.4,.1,.9)*pow(f,3.)*(1.-key)*.5+L*vein*(.03+.5*f*f)*(1.+band.y*3.)+mix(L,vec3(1.),.3)*W*(.05+.7*f*f)+L*T*.22;
    gl_FragColor=vec4(c*(1.+band.x*.6)*smoothstep(.12,.5,born)*(1.-obj*.62),1.);}` })); glass.renderOrder = ORDER.membrane;
  // A geodesic shield that lights where a wave passes or a finger rests.
  const shield = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(R * 1.012, 8)), new THREE.ShaderMaterial({ uniforms: U, ...ADD, vertexShader: HEAD + `varying float a;void main(){float W=waves(position);float T=touch.w*exp(-sq(distance(normalize(position),touch.xyz)*2.6));vec3 q=position*(1.+W*.03+band.x*.045+T*.03);vec4 m=modelViewMatrix*vec4(q,1.);float f=1.-abs(dot(normalize(normalMatrix*normalize(position)),normalize(-m.xyz)));a=(.004+.07*f*f+W*.5+T*.45+busy*.08*n3(position*4.+t)+band.y*.1*f)*smoothstep(.3,.7,born);gl_Position=projectionMatrix*m;}`, fragmentShader: HEAD + 'varying float a;void main(){gl_FragColor=vec4(mix(mood,vec3(.7,.9,1.),.25)*a*(1.-obj*.7),1.);}' })); shield.renderOrder = ORDER.membrane;
  inside.name = 'mind.interior'; glass.name = 'mind.glass'; root.add(inside, glass, shield);


  // A plasma globe: arcs jump from the heart to the glass and gather under the pointer.
  const arcs = Array.from({ length: 16 }, (_, i) => ({ m: [i, rnd(), rnd(), rnd()], w: .9 + rnd() * 1.1 }));
  const bolt = new THREE.Mesh(ribbonGeo(arcs, 44, { m: 4, u: 3 }), new THREE.ShaderMaterial({ uniforms: U, ...ADD, side: THREE.DoubleSide, vertexShader: HEAD + `attribute vec4 m;attribute vec3 u;varying float x,w,a;
    vec3 at(float k){vec3 d=normalize(vec3(sin(t*.31+m.y*40.),sin(t*.23+m.z*33.)*.8,cos(t*.27+m.w*27.)));float g=touch.w*step(m.x,13.);vec3 e=normalize(mix(d,touch.xyz+(m.yzw-.5)*.12,g*.985)),b=normalize(mix(e,(m.wyz-.5)*2.,mix(.4,.78,g)))*.3;
    vec3 j=vec3(n3(vec3(k*7.,t*3.1,m.x*5.)),n3(vec3(k*7.+9.,t*2.7,m.x*7.)),n3(vec3(k*7.+21.,t*3.4,m.x*3.)))-.5;vec3 z=vec3(n3(vec3(k*24.,floor(t*16.),m.x)),n3(vec3(k*24.+5.,floor(t*16.),m.x)),n3(vec3(k*24.+11.,floor(t*16.),m.x)))-.5;return mix(b,e*${(R * .985).toFixed(3)},k)+(j*mix(.42,.3,g)+z*.05)*sin(k*3.1416);}
    void main(){float s=u.x,e=s<.98?.02:-.02;vec4 A=projectionMatrix*modelViewMatrix*vec4(at(s),1.),B=projectionMatrix*modelViewMatrix*vec4(at(s+e),1.);vec2 d=normalize((B.xy/B.w-A.xy/A.w)*view*sign(e)+1e-5);
    float live=step(h1(floor(t*2.6+m.y*9.)+m.x*13.),.2+busy*.5+band.y*.7);live=max(live*.3*(1.-obj),touch.w*.7*step(m.x,13.)*(1.-obj));w=u.z*(1.+touch.w*.5);x=u.y*(w*.5+5.);A.xy+=vec2(-d.y,d.x)*x*2./view*A.w;gl_Position=A;a=live*(.65+.35*h1(floor(t*22.)+m.x))*smoothstep(.5,.9,born);}`,
    fragmentShader: HEAD + `varying float x,w,a;void main(){float d=abs(x);gl_FragColor=vec4((mix(mix(mood,objTone,obj*.7),vec3(1.),.65)*clamp(w*.5+.6-d,0.,1.)*.9+mix(mood,objTone,obj*.7)*exp(-d*d*.22)*.32)*a,1.);}` })); bolt.frustumCulled = false; bolt.renderOrder = ORDER.interior; root.add(bolt);

  }
  // Beams tie each floating label to the part of the form it belongs to.
  const beamP = new Float32Array(3 * 6), beamA = new Float32Array([0, 1, 0, 1, 0, 1]), beams = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: { ...U, on: { value: 0 } }, ...ADD, vertexShader: 'attribute float a;varying float v;void main(){v=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: HEAD + 'uniform float on;varying float v;void main(){float h=fract(t*.55)*1.4,d=h-v;gl_FragColor=vec4((objTone*(.35+.4*v)+(objTone+.6)*(d>0.?exp(-d*9.):0.)*1.6)*on,1.);}' }));
beams.geometry.setAttribute('position', new THREE.BufferAttribute(beamP, 3)); beams.geometry.setAttribute('a', new THREE.BufferAttribute(beamA, 1)); beams.frustumCulled = false; beams.renderOrder = ORDER.front; root.add(beams);

  const mind=new THREE.Object3D();mind.scale.setScalar(1.06);
  let form=-1,asked='web',hold=0,yaw=0,held=false;
  // What the core has in mind: a picture asked for by the page, the chosen
  // project, and which technology or company of an open topic is shown.
  let cue=null,project=null,chosen=-1,turn=0,since=0,quiet=0,dream=null,dreamt=0;
  const picture=({icon,text,tone})=>({key:'picture:'+(icon||'')+'|'+(text||''),what:{icon,text},tone});
  function wanted(topic){
    if(cue)return {...picture(cue),tone:cue.tone||tones[Math.max(topic,0)]};
    if(topic<0)return dream?{...picture(dream),tone:dream.tone||'#7be3ff'}:{key:'web'};
    if(topic===0&&project)return {...picture(project),tone:project.tone||tones[0]};
    const list=details[topic]||[],i=chosen>=0?chosen:turn%(list.length||1);
    if(topic===1&&list[i]?.icon)return picture(list[i]);
    if(topic===2&&i===1)return {key:'form:2b',tone:tones[2]};
    return {key:'form:'+topic,tone:tones[topic]};
  }
  const q=V(0,0,0),anchors=[];
  // How each form stands, and how it sways. Pictures face the visitor.
  const FACE=t=>[.04,Math.sin(t*.45)*.42,0];
  const POSE=[t=>[.5,t*.22,0],FACE,t=>[.2,Math.sin(t*.32)*.42,0],t=>[.42,Math.sin(t*.32)*.34,0],t=>[.1,Math.sin(t*.36)*.3,0]];
  // Technologies ride two rings, one above the picture and one below.
  const HALO=[{y:1.42,speed:.16},{y:-1.5,speed:-.13}];
  return {
    root,anchors,
    get form(){return form},get shape(){return current},
    // Which label of the open topic is in the picture now, or -1.
    get showing(){return form>=0&&form===1||form===2?(chosen>=0?chosen:turn%((details[form]||[]).length||1)):-1},
    get dreaming(){return dream&&current===picture(dream).key&&U.morph.value>.6?dream:null},
    hold(value){held=value},
    // Show one technology or company; -1 lets them take turns again.
    point(i){chosen=i;since=0},
    // Picture a word, a number or an icon until told otherwise.
    imagine(what){cue=what||null;quiet=0;if(what)dream=null},
    focus(what){project=what||null},
    stir(){quiet=0;dream=null},
    setTier(tier){pts.geometry.setDrawRange(0,Math.min(COUNT,POINTS[tier]||POINTS.medium))},
    update(view){
      const {dt,t,cam,fx}=view,still=view.paused||view.calm,k=r=>dt&&!view.paused?1-Math.exp(-dt*r):1;
      const topic=view.leaving?form:view.selected>=0?view.selected:view.hovered;
      // Topics with several pictures show them in turn, unless one was chosen.
      if(topic!==form&&view.selected!==form){chosen=-1;turn=0;since=0}
      if(form===1||form===2){since+=held||still||chosen>=0||U.morph.value<1?0:dt;if(since>(form===1?2.6:6.5)){since=0;turn++}}
      // Left alone for a while, the core daydreams: a picture, then rest again.
      const busy=fx.signal||fx.mood.thinking>.05||fx.mood.listening>.05||fx.mood.error>.05;
      if(topic>=0||busy||cue||still||view.leaving||view.reach<1)quiet=0,dream=null;else quiet+=dt;
      if(!dream&&quiet>9&&dreams.length){dream=dreams[dreamt++%dreams.length];quiet=0}
      else if(dream&&quiet>6){dream=null;quiet=1.5}
      const want=view.leaving?{key:current}:wanted(topic);
      hold=want.key===asked?hold+dt:0;asked=want.key;
      const ready=view.paused||view.reach>.98&&hold>(view.selected>=0||cue?0:topic<0?.5:.14);
      // A change of heart hurries the current change along, so nothing jumps.
      if((want.key!==current||topic!==form)&&ready&&(U.morph.value>=1||still)){
        if(topic!==form){form=topic;yaw=cam.yaw}
        const fresh=want.key!==current;
        reshape(want.key,want.what,want.tone);
        if(fresh&&want.key!=='web'&&!still)pulse.wave(...(HOMES[form]||[rnd()-.5,rnd()-.5,1]));
      }else if(want.key===current&&want.tone)tint.set(want.tone);
      U.objTone.value.lerp(tint,k(4.5));
      U.morph.value=still?1:Math.min(1,U.morph.value+dt/(want.key!==current?.5:1.25));
      const web=current==='web';
      U.obj.value+=((web?0:1)-U.obj.value)*k(3.2);
      const whole=web&&U.morph.value>.45;
      U.solid.value=still?Number(whole):clamp(U.solid.value+(whole?dt/1.1:-dt/.45),0,1);
      if(cam.glide)yaw=cam.yaw;
      const clock=still?0:t,face=current.startsWith('picture:');
      const pose=web?[.12+cam.pitch,cam.yaw+t*.05,0]:face?FACE(clock):POSE[Math.max(form,0)](clock),drag=web?0:cam.yaw-yaw;
      ['x','y','z'].forEach((axis,i)=>{const d=pose[i]+(i===1?drag:0)-mind.rotation[axis];mind.rotation[axis]+=wrap(d)*(web?k(8):k(5))});
      mind.updateMatrix();U.bm.value.copy(mind.matrix);
      if(!still)U.orb.value+=dt*(held?.12:1);
      // Labels: technologies ride their rings, the others hang on a beam.
      const open=form>=0&&form===view.selected?STANDS[form]:[];
      beamP.fill(0);anchors.length=0;let b=0;
      const half=Math.ceil(open.length/2),narrow=view.W<700;
      open.forEach((mark,i)=>{
        let near=.8;
        if(form===1){
          const ring=HALO[i<half?0:1],count=i<half?half:open.length-half,a=(i<half?i:i-half)/count*Math.PI*2+ring.speed*U.orb.value;
          q.set(Math.cos(a)*(narrow?1.5:2),ring.y+Math.sin(a)*(narrow?.42:.2)*Math.sign(ring.y),Math.sin(a)*1.3);near=clamp(.55+q.z/2.9,0,1);
        }else{
          const hidden=form===2&&i!==this.showing;
          if(!hidden){q.set(...mark.from).applyMatrix4(mind.matrix).toArray(beamP,b*6)}
          q.set(...mark.at);if(!still)q.y+=Math.sin(t*.9+i*2)*.05;if(narrow)q.x*=.8;
          if(!hidden){q.toArray(beamP,b*6+3);b++}
        }
        q.multiplyScalar(K).project(stage.camera);
        anchors.push({x:(q.x+1)/2*view.W,y:(1-q.y)/2*view.H,near,shown:view.focus*clamp(U.morph.value*2-.6,form===1||form===2?.75:0,1)*view.appear});
      });
      beams.geometry.attributes.position.needsUpdate=true;
      beams.material.uniforms.on.value+=((b&&U.morph.value>.8?1:0)-beams.material.uniforms.on.value)*k(5);
    }
  };
}
// Where each form's labels stand and which part of it they belong to, in the
// order of details in knowledge.mjs. Technologies ride their rings instead.
const STANDS=[[],Array(12).fill({}),
  [{at:[-1.75,1.45,.5],from:[-.39,.86,.42]},{at:[1.75,1.45,.5],from:[0,1.3,.1]}],
  [{at:[1.45,1.6,.4],from:[.1,.85,0]},{at:[-2.05,.35,.6],from:[-.5,.55,0]},{at:[2.05,.35,.6],from:[.5,.55,0]}],
  [{at:[-1.95,-1.05,.5],from:[-1.08,-.6,.1]},{at:[0,-1.62,.6],from:[0,-.82,.1]},{at:[1.95,-1.05,.5],from:[1.08,-.6,.1]}]];
// The side of the glass each topic's wave starts from.
const HOMES=[[-1,.36,0],[1,.34,0],[1,-.36,0],[.1,1,-.2],[-1,-.35,.1]];
