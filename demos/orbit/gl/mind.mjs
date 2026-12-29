// What the core has in mind. At rest it is only its field of threads, and it stays
// that way until it is asked. When a topic opens, or a project, technology or number
// comes up, its threads leave the field and draw it (threads.mjs, figures.mjs); while
// it only listens, they open into an iris. What belongs to the answer then leaves the
// core piece by piece. A figure always faces the visitor; dragging still turns it.
import {THREE,ORDER} from './stage.mjs';
import {HEAD,R,K,OPEN,ALONE} from './pulse.mjs';
import {BUILDERS,SECOND,LISTEN,picture} from './figures.mjs';
import {path,ramp} from '../motion.mjs';

const pause=()=>new Promise(resolve=>setTimeout(resolve));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const V=(x,y,z)=>new THREE.Vector3(x,y,z),clamp=THREE.MathUtils.clamp;
// How each figure stands and how it sways, and how much of the heart's light it keeps.
const FACE=t=>[.03,Math.sin(t*.45)*.36,0];
const POSE={'form:0':t=>[.24,t*.12,.1],'form:2':t=>[.12,-.42+Math.sin(t*.32)*.2,0],'form:2b':t=>[.52,t*.14,0],'form:3':t=>[.3,Math.sin(t*.21)*.3,.18],'form:4':t=>[.62,Math.sin(t*.3)*.2,.08],iris:t=>[Math.sin(t*.37)*.1,Math.sin(t*.29)*.14,0]};
const HEART={web:1,'form:0':.55,'form:2':0,'form:2b':.45,'form:3':.8,'form:4':1,iris:.75};

// The key of a picture, and that of a topic's figure. Skills is shown by its first technology.
const pictured=({icon,text})=>({key:'picture:'+(icon||'')+'|'+(text||''),what:{icon,text}});
const formed=i=>+i===1?pictured({icon:'react'}):{key:/^(iris|web)$/.test(i)?i:'form:'+i};

export async function makeMind(stage,{pulse,net,tones}){
  const U=pulse.uniforms,root=new THREE.Group();
  root.name='mind';root.scale.setScalar(K);stage.scene.add(root);
  // A shape is 'web', a figure ('form:2'), the iris or a picture. Figures are wound before
  // the first frame, and pictures when they are first needed.
  const figures={web:null,iris:net.wind(LISTEN(net.drawing),{most:Infinity})};
  for(let i=0;i<BUILDERS.length;i++){figures[formed(i).key]=net.wind(BUILDERS[i]());await pause()}
  figures['form:2b']=net.wind(SECOND());await pause();
  const drawn=new Map(),tint=new THREE.Color('#ffffff');
  let current='web';
  function rows(key,what){
    if(key in figures)return figures[key];
    let made=drawn.get(key);
    if(!made){drawn.set(key,made=net.wind(picture(what)));if(drawn.size>14)drawn.delete(drawn.keys().next().value)}
    return made;
  }
  function reshape(key,what,tone){
    if(tone)tint.set(tone);
    if(key===current)return;
    if(current==='web')U.objTone.value.copy(tint);
    net.send(rows(key,what));current=key;
  }

  /* ---------- the dark it stands against ---------- */
  // The stars behind a figure step back, so that its lines are read at once.
  const shade=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,vertexShader:'varying vec2 q;void main(){q=position.xy;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=q*'+(R*K*1.5).toFixed(4)+'*length(modelMatrix[0].xyz)/'+K.toFixed(5)+';gl_Position=projectionMatrix*m;}',
    fragmentShader:HEAD+'varying vec2 q;void main(){float d=length(q);gl_FragColor=vec4(0.,.004,.015,smoothstep(1.,.25,d)*.72*obj);}'}));
  shade.frustumCulled=false;shade.name='mind.shade';shade.renderOrder=ORDER.occluder;root.add(shade);

  const mind=new THREE.Object3D(),level=new THREE.Matrix4(),flip=new THREE.Matrix4().makeScale(1,-1,-1);
  let form=-1,asked='web',hold=0,yaw=0,held=false,orb=0;
  // What the core has in mind: a picture asked for by the page, the chosen
  // project, and which technology or company of an open topic is shown.
  let cue=null,sign=null,labels=[],shape=null,chosen=-1,turn=0,pace=1.35;
  function wanted(topic,listening){
    if(cue)return {...(cue.form!==undefined?formed(cue.form):pictured(cue)),tone:tones[0]};
    if(topic<0)return {key:listening?'iris':'web'};
    const i=chosen>=0?chosen:turn;
    if(labels[chosen]?.icon||!sign&&topic===1&&labels[i]?.icon)return {...pictured(labels[i]),tone:tones[topic]};
    if(sign)return {...pictured(sign),tone:tones[topic]};
    if(shape)return {...formed(shape),tone:tones[topic]};
    if(topic===2&&i===1)return {key:'form:2b',tone:tones[2]};
    return {...formed(topic),tone:tones[topic]};
  }
  const q=V(0,0,0),anchors=[],spots=[];
  return {
    root,anchors,
    get form(){return form},get shape(){return current},get size(){return pulse.size},
    // Which label of the open topic is in the picture now, or -1.
    get showing(){return chosen>=0?chosen:labels[turn]?.about||labels[turn]?.icon&&!sign?turn:-1},
    hold(value){held=value},
    // Show one technology or company; -1 hands the picture back to the answer.
    point(i){chosen=i},
    // Picture a word, an icon or a topic's form until told otherwise. swift: the next one follows soon.
    imagine(what,swift=false){cue=what||null;pace=swift?.62:1.35},
    // Nothing at all, at once: the field, as before it was ever asked.
    forget(){cue=null;reshape('web');U.morph.value=1;U.obj.value=0;U.heart.value=1;hold=0;asked='web'},
    // What an answer is about: a sign or a form of its own, and its labels.
    focus({sign:what=null,form=null,labels:list=[]}={}){sign=what;shape=form;labels=list},
    update(view){
      const {dt,t,cam,fx}=view,still=view.paused||view.calm,k=r=>dt&&!view.paused?1-Math.exp(-dt*r):1;
      const topic=view.leaving?form:view.selected;
      if(topic!==form&&view.selected!==form)chosen=-1;
      // The picture follows the piece that came out last, as it is spoken.
      const first=view.first||0;
      turn=Math.max(0,Math.min(view.latest-first,labels.length-1));
      // Resting on a topic that floats outside shows its form for a moment.
      const glance=topic<0&&view.open>.6&&view.hovered>=0?view.hovered:-1;
      const want=view.leaving?{key:current}:wanted(topic<0?glance:topic,fx.mood.listening>.5&&!(view.asleep>.3));
      hold=want.key===asked?hold+dt:0;asked=want.key;
      const ready=view.paused||view.reach>.98&&hold>(topic>=0||cue?0:.18);
      // A change of heart hurries the current change along, so nothing jumps.
      if((want.key!==current||topic!==form)&&ready&&(U.morph.value>=1||still)){
        if(topic!==form){form=topic;yaw=cam.yaw}
        const fresh=want.key!==current;
        reshape(want.key,want.what,want.tone);
        if(fresh&&want.key!=='web'&&!still)pulse.wave(...(HOMES[form]||[0,0,1]));
      }else if(want.key===current&&want.tone)tint.set(want.tone);
      U.objTone.value.lerp(tint,k(4.5));
      U.morph.value=still?1:Math.min(1,U.morph.value+dt/(want.key!==current?.55:pace));
      const web=current==='web';
      U.obj.value+=((web?0:1)-U.obj.value)*k(3.2);
      U.heart.value+=((HEART[current]??0)-U.heart.value)*k(3);
      if(cam.glide)yaw=cam.yaw;
      const pose=(POSE[current]||FACE)(still?0:t),drag=web?0:cam.yaw-yaw;
      ['x','y','z'].forEach((axis,i)=>{const d=pose[i]+(i===1?drag:0)-mind.rotation[axis];mind.rotation[axis]+=wrap(d)*k(5)});
      mind.updateMatrix();
      // The threads hang in the scene, which turns: a figure turns back by as much, to face the glass.
      U.bm.value.copy(level.copy(stage.world.matrix).multiply(flip).invert()).multiply(mind.matrix);
      // At rest the core is small; it opens up to show what it has in mind.
      // Alone, it stands a little larger; it makes room when the topics come out.
      const size=pulse.size=(1+(OPEN-1)*U.obj.value*(1-.8*view.open)+(ALONE-1)*(1-U.obj.value)*(1-view.open))*(1+view.punch+(still?0:view.breath.scale*.012+pulse.posture));
      U.size.value=size;root.scale.setScalar(K*size);
      if(!still)orb+=dt*(held?.12:1);
      // Labels: technologies circle the core, everything else has its place.
      const open=form>=0&&form===view.selected?labels.length:0,narrow=view.W<700;
      anchors.length=0;
      for(let i=0;i<open;i++){
        const grow=view.pieces[first+i]||0,at=(spots[i]||=V(0,0,0));let near=.8;
        if(form===1){
          const a=i/open*Math.PI*2-Math.PI/2+.07*orb,front=Math.sin(a);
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
