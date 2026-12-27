// What the core has in mind. At rest the core is only its lines (threads.mjs) and
// a haze of particles along them, and it stays that way until it is asked. When a
// topic opens, or a project, technology or number comes up, the lines make room
// and the particles take its shape (forms.mjs, pictures.mjs). What belongs to the
// answer then leaves the core piece by piece. A form always faces the visitor;
// dragging still turns it.
import {THREE,ORDER} from './stage.mjs';
import {HEAD,ADD,R,K,OPEN,ALONE} from './pulse.mjs';
import {restingPoints,TILT} from './threads.mjs';
import {makeForm,makeSecond,makePicture,BUILDERS,LIVE,rnd} from './forms.mjs';
import {readPictures} from './pictures.mjs';
import {path,ramp} from '../motion.mjs';

const POINTS={high:34000,medium:16000,low:6000};
const pause=()=>new Promise(resolve=>setTimeout(resolve));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const V=(x,y,z)=>new THREE.Vector3(x,y,z),clamp=THREE.MathUtils.clamp;

export async function makeMind(stage,{pulse,threads,tones}){
  const U=pulse.uniforms,root=new THREE.Group();
  root.name='mind';root.scale.setScalar(K);stage.scene.add(root);
  // Built for the first tier; a lower tier later draws a part of it. Work is
  // split so that the page stays responsive while the core is prepared.
  const COUNT=POINTS[stage.tier]||POINTS.medium;
  await Promise.all([readPictures(),document.fonts.load('700 60px "Space Grotesk"').catch(()=>{})]);
  const forms=[];
  for(let i=0;i<BUILDERS.length;i++){forms.push(makeForm(i,COUNT));await pause()}
  forms.push(makeSecond(COUNT));await pause();

  /* ---------- the particles that carry it from the web into each form ---------- */
  const n = COUNT, g = new THREE.BufferGeometry(), home = restingPoints(threads, n), s = new Float32Array(n * 4), o = new Float32Array(n * 3);
  for (let j = 0; j < n; j++) {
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
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, ...ADD, vertexShader: HEAD + LIVE + TILT.replace(/^vec3 spin.*\n/,'') + `uniform float src,dst;uniform vec2 bearing;attribute vec4 s,ma,mb;attribute vec3 to,o;varying vec3 c;
    // Between forms the particles rest on the threads, and turn with them.
    vec3 rest(vec3 p){p=lean(spin(p,flow*.09+bearing.x));float c=cos(bearing.y),s=sin(bearing.y);return vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);}
    void main(){float b=clamp((born*1.45-s.x*.45),0.,1.);b=b*b*(3.-2.*b);float a=(1.-b)*(3.5+s.y*2.),ga,gb;mat4 mv=modelViewMatrix*bm;
    float k=clamp(morph*1.5-s.x*.5,0.,1.);k=k*k*(3.-2.*k);float mid=k*(1.-k)*4.;vec3 A=src<.5?rest(position):(bm*vec4(live(position,ma,mv,ga),1.)).xyz,B=dst<.5?rest(to):(bm*vec4(live(to,mb,mv,gb),1.)).xyz;if(src<.5)ga=1.;if(dst<.5)gb=1.;float glow=mix(ga,gb,k),form=mix(src,dst,k);
    vec3 q=mix(A,B,k);float sw=mid*(1.2+s.y);q.xz=mat2(cos(sw),-sin(sw),sin(sw),cos(sw))*q.xz;q=mix(q,normalize(q+(s.xyz-.5)*.4)*(1.05+s.z*.4),mid*.6);
    q=mix(o,q,b);q.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz;q.y+=sin(b*3.14)*(s.z-.5)*1.8;q*=1.+band.x*.03;
    float W=waves(q),h=exp(-dot(q,q)*3.);vec4 m=modelViewMatrix*vec4(q,1.);gl_Position=push(projectionMatrix*m,8.*form);float g=near(gl_Position);
    // A form has a front and a back: what is nearer is brighter and a little larger.
    float front=mix(1.,mix(.3,1.3,clamp(.5+(m.z-modelViewMatrix[3].z)/length(modelViewMatrix[0].xyz)*.62,0.,1.)),form*(1.-mid));
    gl_PointSize=(.85+s.z*s.z*1.1+W*1.8+(1.-b)*1.2+band.z*1.2*s.x+form*(.2+min(glow,2.)*.34)*front+mid*.7+g)*px*lensK/-m.z;
    vec3 rest=mix(mood,vec3(1.),h*.7)*(.02+s.z*.04),shape=mix(objTone,vec3(.85,.95,1.),.1+.45*step(.84,s.w)+.25*clamp(glow-1.2,0.,1.))*(.24+s.z*.4)*glow*front;
    c=(mix(rest,shape,max(form,mid*.35))+mix(mood,objTone,form)*(W*.8+(1.-b)*.3+band.z*s.x*.6+g*.35*min(glow,1.)+mid*.16)+vec3(1.,.66,.28)*mid*step(.72,s.w)*.34)*smoothstep(0.,.12,born);}`,
    fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*pow(max(0.,1.-d),1.6),1.);}' }));
  pts.frustumCulled = false; pts.name = 'mind.particles'; pts.renderOrder = ORDER.interior; root.add(pts);

  /* ---------- the space it opens ---------- */
  // Darkness gathers behind a form, so that it stands out from the threads
  // around it, and a hairline of light closes the shell.
  const shade=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,vertexShader:'varying vec2 q;void main(){q=position.xy*1.16;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=q*'+(R*K).toFixed(4)+'*length(modelMatrix[0].xyz)/'+K.toFixed(5)+';gl_Position=projectionMatrix*m;}',
    fragmentShader:HEAD+'varying vec2 q;void main(){float d=length(q),w=fwidth(d);float rim=exp(-abs(d-1.)*46.)*.28+smoothstep(w*1.6,0.,abs(d-1.))*.5,up=.35+.65*smoothstep(-1.,1.,q.y-q.x*.6);gl_FragColor=vec4(mix(mood,vec3(1.),.35)*rim*up*obj,smoothstep(1.02,.9,d)*.8*obj);gl_FragColor.a=max(gl_FragColor.a,rim*up*obj);}'}));
  shade.frustumCulled=false;shade.name='mind.shade';shade.renderOrder=ORDER.occluder;root.add(shade);

  const mind=new THREE.Object3D();mind.scale.setScalar(1.04);
  let form=-1,asked='web',hold=0,yaw=0,held=false;
  // What the core has in mind: a picture asked for by the page, the chosen
  // project, and which technology or company of an open topic is shown.
  let cue=null,sign=null,labels=[],shape=null,chosen=-1,turn=0;
  const picture=({icon,text})=>({key:'picture:'+(icon||'')+'|'+(text||''),what:{icon,text}});
  function wanted(topic){
    if(cue)return cue.form!==undefined?{key:'form:'+cue.form,tone:tones[0]}:{...picture(cue),tone:tones[0]};
    if(topic<0)return {key:'web'};
    const i=chosen>=0?chosen:turn;
    if(labels[chosen]?.icon||!sign&&topic===1&&labels[i]?.icon)return {...picture(labels[i]),tone:tones[topic]};
    if(sign)return {...picture(sign),tone:tones[topic]};
    if(shape)return {key:'form:'+shape,tone:tones[topic]};
    if(topic===2&&i===1)return {key:'form:2b',tone:tones[2]};
    return {key:'form:'+topic,tone:tones[topic]};
  }
  const q=V(0,0,0),anchors=[],spots=[];
  // How each form stands, and how it sways. Pictures face the visitor.
  const FACE=t=>[.04,Math.sin(t*.45)*.42,0];
  const POSE=[t=>[.5,t*.22,0],FACE,t=>[.2,Math.sin(t*.32)*.42,0],t=>[.42,Math.sin(t*.32)*.34,0],t=>[.1,Math.sin(t*.36)*.3,0]];
  return {
    root,anchors,
    get form(){return form},get shape(){return current},get size(){return pulse.size},
    // Which label of the open topic is in the picture now, or -1.
    get showing(){return chosen>=0?chosen:labels[turn]?.about||labels[turn]?.icon&&!sign?turn:-1},
    hold(value){held=value},
    // Show one technology or company; -1 hands the picture back to the answer.
    point(i){chosen=i},
    // Picture a word, an icon or a topic's form until told otherwise.
    imagine(what){cue=what||null},
    // What an answer is about: a sign or a form of its own, and its labels.
    focus({sign:what=null,form=null,labels:list=[]}={}){sign=what;shape=form;labels=list},
    setTier(tier){pts.geometry.setDrawRange(0,Math.min(COUNT,POINTS[tier]||POINTS.medium))},
    update(view){
      const {dt,t,cam,fx}=view,still=view.paused||view.calm,k=r=>dt&&!view.paused?1-Math.exp(-dt*r):1;
      const topic=view.leaving?form:view.selected;
      if(topic!==form&&view.selected!==form)chosen=-1;
      // The picture follows the piece that came out last, as it is spoken.
      const first=view.first||0;
      turn=Math.max(0,Math.min(view.latest-first,labels.length-1));
      // Resting on a topic that floats outside shows its form for a moment.
      const glance=topic<0&&view.open>.6&&view.hovered>=0?view.hovered:-1;
      const want=view.leaving?{key:current}:wanted(topic<0?glance:topic);
      hold=want.key===asked?hold+dt:0;asked=want.key;
      const ready=view.paused||view.reach>.98&&hold>(topic>=0||cue?0:.18);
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
      const pose=web?[cam.pitch,cam.yaw,0]:face?FACE(clock):POSE[Math.max(form,0)](clock),drag=web?0:cam.yaw-yaw;
      ['x','y','z'].forEach((axis,i)=>{const d=pose[i]+(i===1?drag:0)-mind.rotation[axis];mind.rotation[axis]+=wrap(d)*(web?k(8):k(5))});
      mind.updateMatrix();U.bm.value.copy(mind.matrix);
      // At rest the core is small; it opens up to show what it has in mind.
      // Alone, it stands a little larger; it makes room when the topics come out.
      const size=pulse.size=(1+(OPEN-1)*U.obj.value*(1-.8*view.open)+(ALONE-1)*(1-U.obj.value)*(1-view.open))*(1+view.punch+(still?0:view.breath.scale*.012+pulse.posture));
      U.size.value=size;root.scale.setScalar(K*size);
      if(!still)U.orb.value+=dt*(held?.12:1);
      // Labels: technologies circle the core, everything else has its place.
      const open=form>=0&&form===view.selected?labels.length:0,narrow=view.W<700;
      anchors.length=0;
      for(let i=0;i<open;i++){
        const grow=view.pieces[first+i]||0,at=(spots[i]||=V(0,0,0));let near=.8;
        if(form===1){
          const a=i/open*Math.PI*2-Math.PI/2+.07*U.orb.value,front=Math.sin(a);
          at.set(Math.cos(a)*(narrow?2.55:2.72),front*(narrow?-2.3:-1.8),front*.8);near=clamp(.6+front*.4,0,1);
        }else{
          at.set(...place(i,open));if(!still)at.y+=Math.sin(t*.9+i*2)*.04;if(narrow)at.x*=.72;
        }
        [at.x,at.y]=path(at.x,at.y,grow,-1);at.z*=grow;
        q.copy(at).multiplyScalar(K*pulse.size).project(stage.camera);
        anchors.push({i,at,grow:ramp(0,.8,grow),heat:view.fresh[first+i]||0,x:(q.x+1)/2*view.W,y:(1-q.y)/2*view.H,near,shown:ramp(.3,.75,grow)*view.appear*Math.min(1,view.focus*1.5)});
      }
    }
  };
}
// Labels stand left and right of the core in turn, from the top down. The last
// of an odd number stands below it.
export function place(i,count){
  const pairs=count>>1,y=pairs<2?.62:1.15-(i>>1)*2.3/(pairs-1);
  return i===count-1&&count%2?[0,-1.86,.45]:[(i%2?1:-1)*(2.35-.32*Math.abs(y)),y,.45];
}
// The side of the glass each topic's wave starts from.
const HOMES=[[-1,.36,0],[1,.34,0],[1,-.36,0],[.1,1,-.2],[-1,-.35,.1]];
