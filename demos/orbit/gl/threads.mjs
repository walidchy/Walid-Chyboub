// The core is a field: fine lines rise through its heart, arch over and return,
// shell inside shell, and light runs along them. At rest it is all there is. The
// topics are small fields of the same kind that live inside it: when they are
// called they fly out one after another, each on its own link (links.mjs), and
// fold back in afterwards. When the core shows a form, its lines step aside and
// hold it like a shell.
import {THREE,ORDER} from './stage.mjs';
import {HEAD,ADD,R,K,ECHO} from './pulse.mjs';
import {smooth} from '../motion.mjs';
const {hypot,sin,cos,sqrt,PI,min,max}=Math;

export function generator(seed){return ()=>((seed=seed*16807%2147483647)/2147483647)}
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const unit=a=>{const l=hypot(...a)||1;return [a[0]/l,a[1]/l,a[2]/l]};
const mix=(a,b,k)=>add(a,add(b,a,-1),k);

// A uniform cubic B-spline through the guide points, resampled at equal steps.
function trace(guide,seg){
    const g=[guide[0],guide[0],...guide,guide[guide.length-1],guide[guide.length-1]],fine=[];
    for(let i=0;i+3<g.length;i++)for(let j=0;j<5;j++){
        const t=j/5,a=(1-t)**3/6,b=(3*t**3-6*t*t+4)/6,c=(-3*t**3+3*t*t+3*t+1)/6,d=t**3/6;
        fine.push([0,1,2].map(k=>a*g[i][k]+b*g[i+1][k]+c*g[i+2][k]+d*g[i+3][k]));
    }
    fine.push(guide[guide.length-1]);
    const at=[0];
    for(let i=1;i<fine.length;i++)at.push(at[i-1]+hypot(...add(fine[i],fine[i-1],-1)));
    const out=new Float32Array((seg+1)*3),length=at[at.length-1];
    for(let i=0,k=0;i<=seg;i++){
        const s=length*i/seg;
        while(k<fine.length-2&&at[k+1]<s)k++;
        out.set(mix(fine[k],fine[k+1],min(1,(s-at[k])/((at[k+1]-at[k])||1))),i*3);
    }
    return {points:out,length};
}

// One line of a field around a centre: out of the heart, over the shell and back
// in at the other pole. A low bend hugs the sphere, a high one draws a ring.
function arch(rand,center,radius,bend,sway){
    const turn=rand()*PI*2,twist=.9+rand()*.5,wave=rand()*6,points=[];
    for(let i=0;i<=26;i++){
        const a=.05+(PI-.1)*i/26,r=radius*sin(a)**bend,f=turn+twist*(a-PI/2)+sway*sin(a*3+wave);
        points.push([center[0]+r*sin(a)*cos(f),center[1]+r*cos(a),center[2]+r*sin(a)*sin(f)]);
    }
    return points;
}

// Plan every line. Coordinates are the core's own: y up, z toward the viewer.
export function weave({hubs,radii,counts,seg=60,seed=2027}){
    const rand=generator(seed),threads=[];
    const lay=(guide,region,kind,width)=>threads.push({...trace(guide,seg),region,kind,seed:rand(),width});
    // Three nested shells: a close outer one, a loose middle and a bright knot.
    for(let i=0;i<counts.core;i++){
        const k=rand(),radius=R*(k<.5?.9+rand()*.1:k<.82?.52+rand()*.3:.2+rand()*.22);
        lay(arch(rand,[0,0,0],radius,k<.5?.34+rand()*.2:.6+rand()*.5,.05+rand()*.12),-1,'core',.7+rand()**2*.8);
    }
    // Some lines never come back: they leave at the poles and fade in space.
    for(let i=0;i<counts.loose;i++){
        const up=rand()<.5?1:-1,turn=rand()*PI*2,wide=.25+rand()*.75,long=R*(1.25+rand()**1.8*1.15),points=[];
        for(let j=0;j<=9;j++){const k=j/9,a=wide*k**1.3*1.5,r=long*k;points.push([r*sin(a)*cos(turn+k*1.4),up*r*cos(a),r*sin(a)*sin(turn+k*1.4)])}
        lay(points,-1,'loose',.7+rand()*.5);
    }
    // Every topic is a small field of the same kind, hollow, around its seed.
    hubs.forEach((hub,region)=>{
        for(let i=0;i<counts.topic;i++)lay(arch(rand,hub,radii[region]*(.9+rand()*.12),.1+rand()*.16,.05),region,'topic',.7+rand()*.4);
    });
    // A few long ones, far behind, give the space its depth.
    for(let i=0;i<counts.far;i++){
        const y=(rand()-.5)*9,z=-7-rand()*7,s=rand()<.5?1:-1;
        lay(Array.from({length:7},(_,k)=>[s*(-15+k*5),y+(rand()-.5)*2.6+sin(k*.9+i)*1.2,z+(rand()-.5)*2]),-1,'far',1.5);
    }
    // Shuffled, so that a lower tier can draw the first part of them.
    for(let i=threads.length-1;i>0;i--){const j=rand()*(i+1)|0;[threads[i],threads[j]]=[threads[j],threads[i]]}
    return threads;
}

// Points along the threads inside the core: where the particles rest between forms.
export function restingPoints(threads,n,seed=77){
    const rand=generator(seed),inside=[];
    for(const {points,kind} of threads)if(kind!=='far')for(let i=0;i<points.length;i+=3)if(hypot(points[i],points[i+1],points[i+2])<R)inside.push(points[i],points[i+1],points[i+2]);
    const out=new Float32Array(n*3);
    for(let i=0;i<n;i++){const j=(rand()*inside.length/3|0)*3;for(let k=0;k<3;k++)out[i*3+k]=(inside[j+k]||0)+(rand()-.5)*.03}
    return out;
}

const COUNTS={high:{core:360,loose:58,topic:30,far:24},medium:{core:240,loose:38,topic:22,far:16},low:{core:130,loose:20,topic:14,far:8}};
const SEG={high:64,medium:52,low:40},BEADS={high:3,medium:2,low:1},SHARE={high:1,medium:.66,low:.4};
const KIND={core:0,topic:1,far:2,loose:3};

// The axis of a field leans to the right and a little away, and it does so for the
// visitor, whichever way the scene is turned: its two lobes always show side by side.
const LEAN=[.951,.309,.97,.242];
export const TILT=`vec3 spin(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s);}
vec3 lean(vec3 p){p.xy=vec2(p.x*${LEAN[0]}-p.y*${LEAN[1]},p.x*${LEAN[1]}+p.y*${LEAN[0]});return vec3(p.x,p.y*${LEAN[2]}+p.z*${LEAN[3]},p.z*${LEAN[2]}-p.y*${LEAN[3]});}`;
// What moves every line: its own turning, breath, the voice, the way a topic
// flies out of the core, and the space a form takes. What Orbit says runs out
// from the heart in shells, as loud as it was when it left; what it hears runs in.
const LIVE=`uniform float lead,beat,age,slide,lag,ill,echo[${ECHO}];uniform vec2 bearing;uniform vec3 hub[5],seat[5];uniform float out_[5];
float heard(float d){float k=clamp(d*${(1/(R*1.1)).toFixed(4)},0.,1.),i=clamp(mix(k,1.-k,step(lead,-.02))*${ECHO}.-slide,0.,${ECHO-1.01});int a=int(i);return mix(echo[a],echo[a+1],fract(i));}
${TILT}
vec3 live(vec3 p,float seed,float region,float type,out float inner){
  inner=0.;
  if(region<4.5){int r=int(region+.5);float o=out_[r];return seat[r]+spin(lean(spin(p-hub[r],flow*.16+seed*.05+bearing.x)),-bearing.x)*(.25+.75*o);}
  // Turned, the field spins about its own axis, and the outer shells trail behind and swing past.
  float d=length(p);p=lean(spin(p,flow*.09+bearing.x-lag*min(d*d*${(1/(R*R)).toFixed(4)},1.6)));inner=1.-smoothstep(${(R*1.0).toFixed(2)},${(R*2).toFixed(2)},d);
  float shell=${R.toFixed(2)}*size*(.94+.08*fract(seed*37.)),r=d<${R.toFixed(2)}?mix(d*size,shell,obj):d+(size-1.)*${R.toFixed(2)};
  p*=r/max(d,1e-4)*(1.+inner*(band.x*.03+heard(d)*.06)*(1.-obj));
  p+=.018*sin(p.yzx*1.7+t*vec3(.5,.43,.57)+seed*6.)*(1.+band.x*1.5);
  vec3 e=touch.xyz*${(R*.92).toFixed(3)};float g=distance(p,e);return spin(mix(p,e,touch.w*.2*exp(-g*g*2.6)*(1.-obj)),-bearing.x);}
// Light on its way: outward, inward, or both ways while nobody speaks.
float beam(float s,float seed){float h=fract(seed*91.7),way=fract(seed*13.3)<.5?1.:-1.,q=fract(flow*(.045+.075*h)+seed*7.);float e=(s-(way>0.?q:1.-q)*1.12+.06)*way;
  float on=smoothstep(0.,.12,h-.62+busy*.42+band.y*.6+abs(lead)*.2)*(1.-clamp(-lead*way,0.,1.));return on*(e>0.?exp(-e*e*11000.):exp(-e*e*520.)*.55+exp(-e*e*11000.)*.45);}`;

export function makeThreads(stage,{pulse,regions}){
    const tier=stage.tier,counts=COUNTS[tier]||COUNTS.medium,seg=SEG[tier]||SEG.medium;
    const hubs=regions.map(({center:[x,y,z]})=>[x/K,-y/K,-z/K]),radii=regions.map(()=>.31/K);
    const threads=weave({hubs,radii,counts,seg});
    const out=new Float32Array(regions.length);
    const U={...pulse.uniforms,lead:{value:0},gain:{value:1},hub:{value:hubs.map(h=>new THREE.Vector3(...h))},out_:{value:out},seat:{value:hubs.map(()=>new THREE.Vector3())}},root=new THREE.Group();
    // The core's units, turned to the axes of Orbit's world.
    root.scale.set(K,-K,-K);root.name='threads';stage.world.add(root);

    const n=threads.length*(seg+1)*2,at=new Float32Array(n*3),along=new Int8Array(n*4),run=new Uint16Array(n*2),kind=new Uint8Array(n*4),index=new Uint32Array(threads.length*seg*6);
    let v=0,f=0;
    threads.forEach(({points,seed,region,kind:type,width})=>{
        for(let i=0;i<=seg;i++){
            const a=max(0,i-1)*3,b=min(seg,i+1)*3,T=unit([points[b]-points[a],points[b+1]-points[a+1],points[b+2]-points[a+2]]);
            for(let side=-1;side<2;side+=2,v++){
                at.set(points.subarray(i*3,i*3+3),v*3);
                along.set([T[0]*127,T[1]*127,T[2]*127,side*127],v*4);
                run.set([i/seg*65535,seed*65535],v*2);
                kind.set([region<0?5:region,KIND[type],width*100,0],v*4);
            }
            if(i<seg){const o=v-2;index.set([o,o+2,o+1,o+1,o+2,o+3],f);f+=6}
        }
    });
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(at,3));g.setAttribute('along',new THREE.BufferAttribute(along,4,true));
    g.setAttribute('run',new THREE.BufferAttribute(run,2,true));g.setAttribute('kind',new THREE.BufferAttribute(kind,4));g.setIndex(new THREE.BufferAttribute(index,1));
    const mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:U,...ADD,side:THREE.DoubleSide,vertexShader:HEAD+LIVE+`uniform float gain;attribute vec4 along,kind;attribute vec2 run;varying float s,x,w,seed,lum,calm,soft;varying vec3 tint;
    void main(){s=run.x;seed=run.y;float inner=0.;int r=int(kind.x+.5);float far=step(1.5,kind.y)*step(kind.y,2.5),loose=step(2.5,kind.y),topic=step(.5,kind.y)*step(kind.y,1.5);
      vec3 T=along.xyz,p,ahead;if(far>.5){p=position+.12*sin(position.yzx*.3+t*.12+seed*9.);ahead=p+T*.05;}
      else{p=live(position,seed,kind.x,kind.y,inner);float skip;ahead=live(position+T*.05,seed,kind.x,kind.y,skip);}
      vec4 A=projectionMatrix*modelViewMatrix*vec4(p,1.),B=projectionMatrix*modelViewMatrix*vec4(ahead,1.);
      vec2 d=normalize((B.xy/B.w-A.xy/A.w)*view+1e-5);float o=topic>.5?out_[r]:1.,F=r<5?focus[r]:0.,near_=near(A)*(1.-far),depth=lensK/A.w;
      vec3 hubAt=topic>.5?seat[r]:vec3(0.),N=normalize(p-hubAt+1e-5),at=(modelViewMatrix*vec4(p,1.)).xyz,heart=(modelViewMatrix*vec4(hubAt,1.)).xyz;
      // Nearer lines are a little wider and brighter; those behind sink back.
      float z=at.z-heart.z,front=clamp(.5+z*mix(.42,1.3,topic),0.,1.);
      // A thread is a fibre of glass. It takes light on its side and never on its end: from the heart, and from a
      // window up on the left whose reflection slides along it as the core turns.
      vec3 T3=normalize(mat3(modelViewMatrix)*(ahead-p)+1e-6),V3=normalize(-at),H3=heart-at;float away=length(H3)/length(modelViewMatrix[0].xyz)*mix(1.,.2,1.-topic);
      vec2 on=vec2(dot(T3,normalize(H3+1e-5)),dot(T3,vec3(-.52,.72,.46))),flat_=sqrt(max(vec2(0.),1.-on*on));float eye=dot(T3,V3),turned=sqrt(max(0.,1.-eye*eye));
      vec2 shine=pow(max(vec2(0.),flat_*turned-on*eye),vec2(9.,42.));float fibre=.42+.6*flat_.x/(.55+away*away*6.)+shine.x*.35+shine.y*1.5;
      // The picture is sharp a little in front of the heart. What is nearer or farther softens, as through a lens.
      soft=(1.-far)*(1.-topic)*smoothstep(.3,1.25,abs(z*${(1/K).toFixed(4)}/size-.42)/${(R*.92).toFixed(3)});float thin=kind.z*.01*clamp(depth,.6,1.7)*(1.+F*.35+near_*.5);
      w=thin+soft*2.4;x=along.w*(w*.5+1.1);A=push(A,7.*(1.-far));A.xy+=vec2(-d.y,d.x)*x*2./view*A.w;gl_Position=A;
      float rim=1.-abs(normalize(normalMatrix*N).z),W=far>.5?0.:waves(p),deep=length(position)/${R.toFixed(2)};
      lum=gain*mix(.05,.34,front*front)*(.5+.8*fract(seed*57.))*(1.+near_*1.8+W*1.9+(1.-topic)*(inner*(band.x*.2+smoothstep(.25,.95,heard(length(p)/size))*1.25)+(1.-obj)*beat*exp(-sq((deep-age*1.25)*3.2))*1.9))*mix(1.,fibre,1.-far)*mix(1.,thin/w*1.5,soft);
      lum*=topic>.5?(.85+F*1.5)*o*o*(.25+.9*rim):(1.-dim*.25)*mix(1.,.6+.75*rim,step(.86,deep));
      lum*=mix(1.,.04+1.35*pow(rim,2.4),inner*obj*step(length(p),${(R*1.02).toFixed(3)}*size)*(1.-topic));
      if(far>.5)lum=.009+.012*fract(seed*57.);
      float grow=smoothstep(.3,1.,born)*1.12;lum*=mix(smoothstep(0.,.07,s)*smoothstep(1.,.93,s),smoothstep(0.,.06,s)*smoothstep(1.,.3,s)*.75,loose)*smoothstep(grow,grow-.1,s)*step(.3,born);
      // Ice in front, deep blue behind, white where it is active.
      tint=mix(mix(vec3(.035,.13,.5),vec3(.24,.55,1.),front),vec3(.72,.93,1.),clamp(F*.4+near_*.4+W*.4+front*front*.2+shine.y*.5+(1.-smoothstep(.1,.5,deep))*.25*(1.-topic),0.,.85));tint=mix(tint,mood*1.1,.24*(1.-far));tint=mix(tint,mood*(tint.r+tint.g+tint.b)*.42,ill*.8*(1.-far));calm=inner*(1.-busy*.6)*(1.-min(1.,band.y*2.));}`,
    fragmentShader:HEAD+LIVE.replace(/vec3 spin[\s\S]*?-bearing\.x\);\}(?=\n\/\/ Light)/,'')+`varying float s,x,w,seed,lum,calm,soft;varying vec3 tint;void main(){float d=abs(x),line=mix(clamp(w*.5+.55-d,0.,1.)*min(w,1.),exp(-d*d/(w*w*.16+.12)),soft);float P=beam(s,seed)*(1.-.62*calm);
      gl_FragColor=vec4(tint*line*lum+(mix(tint,vec3(1.),.72)*line*1.25+tint*exp(-d*d*1.4)*.3)*P*min(1.,lum*7.),1.);}`}));
    mesh.frustumCulled=false;mesh.name='threads.lines';mesh.renderOrder=ORDER.scene;root.add(mesh);

    // Sparks: points of light along the lines.
    const beads=[],rand=generator(515);
    threads.forEach(({points,seed,region,kind:type})=>{
        if(type==='far')return;
        for(const s of Array.from({length:BEADS[tier]||2},()=>.08+rand()*.84)){const i=Math.round(s*seg)*3;beads.push([points[i],points[i+1],points[i+2],i/3/seg,seed,region<0?5:region,KIND[type]])}
    });
    const dot=new Float32Array(beads.length*3),data=new Float32Array(beads.length*4);
    beads.forEach((b,i)=>{dot.set(b.slice(0,3),i*3);data.set(b.slice(3),i*4)});
    const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(dot,3));pg.setAttribute('b',new THREE.BufferAttribute(data,4));
    const points=new THREE.Points(pg,new THREE.ShaderMaterial({uniforms:U,...ADD,vertexShader:HEAD+LIVE+`attribute vec4 b;varying vec3 c;
    void main(){float inner;vec3 p=live(position,b.y,b.z,b.w,inner);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=push(projectionMatrix*m,7.);int r=int(b.z+.5);float topic=step(b.z,4.5),o=topic>.5?out_[r]:1.,F=r<5?focus[r]:0.,h=fract(b.y*57.+b.x*3.),near_=near(gl_Position);
      vec3 hubAt=topic>.5?seat[r]:vec3(0.);float front=clamp(.5+(m.z-(modelViewMatrix*vec4(hubAt,1.)).z)*mix(.42,1.3,topic),0.,1.),P=beam(b.x,b.y),rim=1.-abs(normalize(normalMatrix*normalize(p-hubAt+1e-5)).z);
      gl_PointSize=(1.2+h*h*1.8+P*2.6+near_)*px*clamp(lensK/gl_Position.w,.6,1.7);
      float a=(.08+.5*front*front)*(.35+.65*h)*(.85+.15*sin(t*(.7+h)+b.y*40.))*(1.+F*1.2+near_*1.5)*o*o+P*1.4*o+waves(p)*.8*(1.-topic);a*=(1.-dim*.3*(1.-topic))*mix(1.,.03+1.6*pow(rim,3.),inner*obj*(1.-topic)*step(length(p),${(R*1.02).toFixed(3)}*size));
      c=mix(mix(mix(vec3(.07,.24,.8),vec3(.24,.6,1.),front),mood,.25),vec3(1.),clamp(.2+P+F*.3,0.,.9))*a*smoothstep(.75,1.,born);}`,
    fragmentShader:'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*pow(max(0.,1.-d),1.5),1.);}'}));
    points.frustumCulled=false;points.name='threads.sparks';points.renderOrder=ORDER.scene;root.add(points);

    // The same nucleus lights the core and each topic, larger in the core.
    const nuclei=[[5,1.9],...hubs.map((_,i)=>[i,radii[i]*1.9])],plane=new THREE.PlaneGeometry(2,2),ng=new THREE.InstancedBufferGeometry();
    ng.index=plane.index;ng.setAttribute('position',plane.attributes.position);
    ng.setAttribute('who',new THREE.InstancedBufferAttribute(new Float32Array(nuclei.flat()),2));
    const glow=new THREE.Mesh(ng,new THREE.ShaderMaterial({uniforms:U,...ADD,vertexShader:HEAD+`uniform float out_[5],beat;uniform vec3 seat[5];attribute vec2 who;varying vec2 q;varying float a,core;void main(){q=position.xy;core=step(4.5,who.x);int r=int(who.x+.5);float F=r<5?focus[r]:0.,o=r<5?out_[r]:1.;
      vec4 m=modelViewMatrix*vec4(r<5?seat[r]:vec3(0.),1.);m.xy+=q*who.y*${K.toFixed(5)}*(1.+core*(size-1.+band.x*.22+band.y*.1))*(.4+.6*o);gl_Position=projectionMatrix*m;a=(core>.5?(1.-obj)*(1.+band.x*.5+busy*.35+beat*.5):(.035+F*.12)*o)*smoothstep(.2,.8,born)*(.93+.07*sin(t*.9+who.x*1.7));}`,
    fragmentShader:HEAD+`varying vec2 q;varying float a,core;void main(){float d=length(q),k=max(0.,1.-d);vec3 ice=mix(vec3(.12,.34,1.),mood,.4);gl_FragColor=vec4((mix(vec3(.05,.2,.85),ice,smoothstep(.0,.6,k))*pow(k,2.6)*.2+mix(ice,vec3(1.),.72)*(exp(-d*d*(core>.5?210.:150.))*.95+exp(-d*d*(core>.5?26.:40.))*.13))*a,1.);}`}));
    glow.frustumCulled=false;glow.name='threads.nuclei';glow.renderOrder=ORDER.scene;root.add(glow);

    // Fewer lines shine a little more, so that the mind keeps its presence.
    const setTier=next=>{const share=min(1,(SHARE[next]||SHARE.medium)/(SHARE[tier]||SHARE.medium));U.gain.value=sqrt(COUNTS.high.core/(counts.core*share));g.setDrawRange(0,Math.floor(threads.length*share)*seg*6);pg.setDrawRange(0,Math.floor(beads.length*share))};
    setTier(tier);
    const world=new THREE.Vector3();
    return {
        threads,setTier,out,
        // Where a topic floats now, in the units of another group.
        place(i,group){return group.worldToLocal(root.localToWorld(world.copy(U.seat.value[i])))},
        radius:i=>radii[i]*(.25+.75*out[i]),
        update(view){
            const {fx,dt}=view,goal=fx.mood.listening>.5?-1:fx.signal?1:0;
            U.lead.value+=(goal-U.lead.value)*(dt?1-Math.exp(-dt*3):1);
            regions.forEach(({out:o,seat:[x,y,z]},i)=>{out[i]=smooth(o);U.seat.value[i].set(x/K,-y/K,-z/K)});
        }
    };
}
