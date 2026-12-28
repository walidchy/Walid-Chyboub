// The instrument around the core. Flat rings face the visitor: a scale of ticks,
// long arcs, and a hairline that a point of gold runs along. Three thin hoops
// turn around the core in depth, like a gyroscope, brighter where they pass in
// front. While Orbit speaks, its voice leaves the core as fine rings: each one is the
// spectrum of a single moment, low notes at the sides and high ones above and below,
// and keeps its shape on its way out. While it listens, what it hears runs in the same
// way. Without an analyser the rings carry the measured loudness, and in silence there
// are none. State tints blend in by weight. Once the core has ignited the instrument draws
// itself ring by ring, and it flares at an error. An outer ring says what Orbit is doing: two
// brackets that open with the sound it hears while it listens, and two comets that chase each
// other while it thinks.
import {THREE,ORDER} from './stage.mjs';
import {HEAD,ADD,R,ECHO,SPAN,NOTES,PAST} from './pulse.mjs';
import {moodTint} from './mood.mjs';
import {ramp} from '../motion.mjs';

const MOODS={listening:new THREE.Color('#7fc2ff'),thinking:new THREE.Color('#dbe7ff'),error:new THREE.Color('#ff9988')};
// Flat rings and hoops per tier, besides the voice's.
const COUNT={high:6,medium:6,low:4};
// The rings of the voice: how many are under way at once, their points, how long one lives and how far it runs.
const SOUND={high:11,medium:9,low:7},ROUND=216,LIFE=SPAN/ECHO*(PAST-3),RUN=.98;
// Each kind turns r (0 to 1 across the band) and a (0 to 1 around it) into light
// l, and into gold g for what runs along it. All of it is engraved in pixels:
// hair() is a line as wide as it is told on any screen, comb() a row of ticks,
// and cut() an edge, each with an even, soft border.
const TOOLS=`float hair(float d,float wide){return clamp(wide*.5+.5-abs(d)/fr,0.,1.);}
float cut(float d){return clamp(.5+d/fr,0.,1.);}
float comb(float count,float wide){return clamp(wide*.5+.5-abs(fract(a*count+.5)-.5)/(count*fa),0.,1.)*clamp(2.2-count*fa*5.,0.,1.);}
float bead(float d,float size){return exp(-sq(min(d,1.-d)/fa/size)-sq((r-.5)/fr/size));}`;
const KIND={
    scale:'float i=floor(a*180.+.5),five=step(mod(i,5.),.5),big=step(mod(i,15.),.5);l=comb(180.,1.)*cut(.26+five*.24+big*.42-r)*cut(r)*(.34+five*.24+big*.42);',
    arcs:'float id=floor(a*5.),q=fract(a*5.),end=.34+.46*h1(id*3.7+1.),k=clamp(q/end,0.,1.);l=(hair(r-.5,1.)*.95+hair(r-.86,1.)*.3)*sqrt(max(0.,sin(k*3.1416)))*step(q,end)+exp(-sq((q-end)/fa/5./1.6)-sq((r-.5)/fr/1.6));',
    scan:'float d=fract(a-t*.05);l=hair(r-.5,1.)*.55+comb(24.,1.)*step(abs(r-.5),.24)*.5+comb(8.,1.)*step(abs(r-.5),.46)*.5;g=pow(d,34.)*hair(r-.5,1.5)*1.1+bead(d,1.9)*2.2;',
    hoop:'float d=fract(a-t*way);l=hair(r-.5,1.)*.6+comb(12.,1.)*step(abs(r-.5),.34)*.45;g=hair(r-.5,1.3)*pow(d,16.)*1.2+bead(d,1.8)*2.;',
    state:'float line=hair(r-.5,1.5),c=abs(a-.5)*2.,side=min(c,1.-c),open=.055+.12*uLevel;l=uListen*(smoothstep(open,open-.004,side)*line*(.55+uLevel*.6)+exp(-sq((side-open)/fa/2./1.3))*cut(r-.04)*cut(.96-r)*.9);l+=uThink*line*(pow(fract(a-t*.42),7.)+pow(fract(a-t*.42+.5),7.))*1.35;'
};
// kind, inner and outer radius, tilt about x and y, speed, brightness.
const FLAT=[['scale',1.96,2.05,.1,.08,.05,.5],['scan',2.32,2.38,.1,.08,0,.6],['arcs',2.14,2.22,.1,.08,-.09,.55]];
const HOOPS=[['hoop',1.84,1.9,1.2,.34,.07,.6],['hoop',1.92,1.98,-.52,1.02,-.05,.5],['hoop',2,2.06,.7,-.95,.04,.45]];

export function makeRings(stage,{pulse,root}){
    const U=pulse.uniforms,own={uFlash:{value:0},uMood:{value:new THREE.Color()},uMoodWeight:{value:0},uListen:{value:0},uThink:{value:0},uLevel:{value:0}},rings=[];
    const shader=(kind,way,gain,depth)=>new THREE.ShaderMaterial({uniforms:{...U,...own,rr:{value:new THREE.Vector3()},way:{value:way},gain:{value:gain},made:{value:1},from:{value:0}},...ADD,side:THREE.DoubleSide,
        // A hoop that turns its edge to the visitor fades out, instead of breaking up into dots.
        vertexShader:'uniform float made;varying vec2 q;varying float z,flat_;void main(){q=position.xy;vec4 m=modelViewMatrix*vec4(position*(1.+.3*(1.-made)*(1.-made)),1.);z=(m.z-modelViewMatrix[3].z)/length(modelViewMatrix[0].xyz);flat_=smoothstep(.03,.16,abs(dot(normalize(m.xyz),normalize(modelViewMatrix[2].xyz))));gl_Position=projectionMatrix*m;}',
        fragmentShader:HEAD+`uniform vec3 rr,uMood;uniform float way,gain,made,from,uFlash,uMoodWeight,uListen,uThink,uLevel;varying vec2 q;varying float z,flat_;float r,a,fr,fa;${TOOLS}
          void main(){r=(length(q)-rr.x)/(rr.y-rr.x);a=atan(q.y,q.x)/6.28318+.5;fr=max(fwidth(r),1e-5);fa=max(min(fwidth(a),fwidth(fract(a+.5))),1e-6);float l=0.,g=0.;${KIND[kind]}
          // A ring draws itself, behind a point of light that goes once round.
          if(made<1.){float e=(fract(a-from)-made)/fa;l=l*step(e,0.)+exp(-e*e*(e>0.?.3:.012)-sq((r-.5)*3.))*made*2.4;g*=step(e,0.);}
          float near_=${depth?'(smoothstep(-1.4,1.5,z)*.86+.14)*(1.-obj*.8)*flat_':'1.'};vec3 ice=mix(mix(mix(mood,uMood,uMoodWeight),objTone,obj*.6),vec3(.75,.93,1.),.3),gold=mix(vec3(1.,.74,.36),uMood,uMoodWeight*.7);
          gl_FragColor=vec4((ice*l+gold*g)*gain*near_*(1.+band.y*.8+busy*.4)*step(1e-4,made)*(1.+uFlash*2.2),1.);}`});
    for(const [kind,from,to,x,y,speed,gain] of [...FLAT,...HOOPS]){
        const hoop=kind==='hoop',m=new THREE.Mesh(new THREE.RingGeometry(from,to,192,1),shader(kind,speed*1.6,gain,hoop));
        m.material.uniforms.rr.value.set(from,to,0);m.renderOrder=ORDER.scene;m.name=rings.length?'rings.'+rings.length:'rings';
        const axis=new THREE.Group();axis.rotation.set(x,y,0);axis.add(m);root.add(axis);
        m.material.uniforms.from.value=rings.length*.37%1;
        rings.push({m,axis,speed,x,y,hoop});
    }
    /* ---------- the voice ---------- */
    const sounds=SOUND[stage.tier]||SOUND.medium,points=new Float32Array(sounds*(ROUND+1)*6),index=new Uint16Array(sounds*ROUND*6);
    for(let k=0,v=0,f=0;k<sounds;k++)for(let i=0;i<=ROUND;i++){
        for(const side of [-1,1])points.set([i/ROUND,k,side],v++*3);
        if(i<ROUND){const o=v-2;index.set([o,o+2,o+1,o+1,o+2,o+3],f);f+=6}
    }
    const wave=new THREE.BufferGeometry();
    wave.setAttribute('position',new THREE.BufferAttribute(points,3));wave.setIndex(new THREE.BufferAttribute(index,1));
    const voice=new THREE.Mesh(wave,new THREE.ShaderMaterial({uniforms:{...U,...own,many:{value:sounds},phase:{value:0}},...ADD,side:THREE.DoubleSide,vertexShader:HEAD+`uniform highp sampler2D past;uniform float many,phase,lead,slide;varying float x,w,lum,hot;
      float kept(int i,int j){return texelFetch(past,ivec2(i,min(j,${PAST-1})),0).r;}
      // How loud pitch i was a while ago.
      float then(float i,float ago){float j=max(0.,ago*${(ECHO/SPAN).toFixed(3)}-slide),f=fract(j),g=fract(i);int a=int(j),b=int(i),c=min(b+1,${NOTES-1});return mix(mix(kept(b,a),kept(c,a),g),mix(kept(b,a+1),kept(c,a+1),g),f);}
      vec3 ring(float a,float k,out float v){float m=abs(fract(a*2.+.5)*2.-1.);v=then(m*${NOTES-1}.,k*${LIFE.toFixed(3)});float far=lead<0.?1.-k:k,r=${(R*1.1).toFixed(3)}+far*${RUN.toFixed(2)}+v*.4*(1.-.45*far);return vec3(r*cos(a*6.28318),r*sin(a*6.28318),0.);}
      void main(){float k=(position.y+phase)/many,v,o;vec3 p=ring(position.x,k,v),q=ring(position.x+${(1/ROUND).toFixed(6)},k,o);
        vec4 A=projectionMatrix*modelViewMatrix*vec4(p,1.),B=projectionMatrix*modelViewMatrix*vec4(q,1.);vec2 d=normalize((B.xy/B.w-A.xy/A.w)*view+1e-5);
        w=.75+v*.7;x=position.z*(w*.5+1.);A.xy+=vec2(-d.y,d.x)*x*2./view*A.w;gl_Position=A;
        // Loud pitches carry the light. A ring comes up at once and fades as it goes.
        float j=k*${LIFE.toFixed(3)}*${(ECHO/SPAN).toFixed(3)}-slide,loud=mix(kept(${NOTES},int(max(j,0.))),kept(${NOTES},int(max(j,0.))+1),fract(max(j,0.)));
        lum=smoothstep(.02,.4,loud)*(.08+v*.85)*smoothstep(0.,.07,k)*(1.-k)*(1.-k*.4)*min(1.,abs(lead)*1.4);hot=v;}`,
      fragmentShader:HEAD+'uniform vec3 uMood;uniform float uMoodWeight;varying float x,w,lum,hot;void main(){float d=abs(x),line=clamp(w*.5+.5-d,0.,1.)*min(w,1.);vec3 ice=mix(mix(mood,uMood,uMoodWeight),vec3(.8,.95,1.),.15+hot*.7);gl_FragColor=vec4(ice*line*lum*.9,1.);}'}));
    voice.frustumCulled=false;voice.name='rings.voice';voice.renderOrder=ORDER.scene;const voiceAxis=new THREE.Group();voiceAxis.add(voice);root.add(voiceAxis);

    // What Orbit is doing, on a ring of its own outside the others. It keeps still and is drawn at every tier.
    const sign=new THREE.Mesh(new THREE.RingGeometry(2.5,2.58,256,1),shader('state',0,.9,false)),signAxis=new THREE.Group();
    sign.material.uniforms.rr.value.set(2.5,2.58,0);sign.name='rings.state';sign.renderOrder=ORDER.scene;sign.visible=false;signAxis.rotation.set(.1,.08,0);signAxis.add(sign);root.add(signAxis);

    // The burst: a circle of light that runs outward and fades.
    const burst=new THREE.Mesh(new THREE.PlaneGeometry(10.4,10.4),new THREE.ShaderMaterial({uniforms:{...U,since:{value:9},gold:{value:0},base:{value:1.7}},...ADD,
        vertexShader:'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:HEAD+`uniform float since,gold,base;varying vec2 q;void main(){float d=length(q),a=atan(q.y,q.x),k=since/1.1,at=base+(5.1-base)*(1.-pow(1.-min(k,1.),2.6)),e=d-at;
          float ray=.55+.45*step(.35,h1(floor(a*38.2)));float l=exp(-e*e*(e>0.?1600.:46.))*(1.-k)*(1.-k)*ray*.22+exp(-abs(e)*95.)*(1.-k)*.75;gl_FragColor=vec4(mix(mix(mood,vec3(1.),.3),vec3(1.,.74,.36),gold*.75)*l*.5,1.);}`}));
    burst.name='rings.burst';burst.renderOrder=ORDER.scene;burst.visible=false;root.add(burst);

    const setTier=tier=>rings.forEach(({m},i)=>{m.visible=i<(COUNT[tier]||COUNT.medium)});
    setTier(stage.tier);
    return {
        setTier,
        update(view){
            const {fx,dt,t,cam}=view,tint=moodTint(fx,t);
            own.uFlash.value=Math.max(view.flash||0,tint.flare*.55);
            own.uMood.value.copy(MOODS[tint.key]);own.uMoodWeight.value=tint.weight;
            // Listening opens the brackets with what the microphone measures; thinking sets the comets running.
            own.uListen.value=fx.mood.listening;own.uThink.value=fx.mood.thinking*(1-fx.mood.error);
            own.uLevel.value=Math.min(1,Math.max(fx.energy,U.band.value.y));
            const {phase,many}=voice.material.uniforms;
            // With reduced motion they stay where they are and only take the shape of what is said.
            if(!view.calm)phase.value=(phase.value+dt*many.value/LIFE)%1;
            voice.visible=Math.abs(U.lead.value)>.01&&!view.paused;
            sign.visible=own.uListen.value>.01||own.uThink.value>.01;
            signAxis.rotation.x=.1+cam.pitch*.5+Math.sin(t*.21)*.1;signAxis.rotation.y=.08+Math.sin(cam.yaw)*.3+Math.cos(t*.17)*.1;voiceAxis.rotation.copy(signAxis.rotation);
            // They lean with the camera. The flat ones never turn edge-on; the
            // hoops tumble slowly, faster while Orbit thinks or speaks.
            const since=view.t-view.burst,line=fx.mood.thinking;
            // As the core ignites it starts at the heart, and later at the rim.
            burst.visible=since>0&&since<1.1&&!view.paused&&!view.calm;burst.material.uniforms.base.value=view.grown<1?.05:1.7;burst.material.uniforms.since.value=since;burst.material.uniforms.gold.value=view.open;
            const lean=Math.sin(cam.yaw)*.3,wake=1+fx.mood.thinking*5+U.band.value.y*3+U.obj.value*.8;
            rings.forEach((g,i)=>{
                g.m.material.uniforms.made.value=ramp(.2+i*.07,.62+i*.07,view.grown);
                g.m.rotation.z+=dt*g.speed*wake*(1+view.breath.ring*.08);
                if(g.hoop){
                    // They tumble at rest, and fall into line while Orbit thinks.
                    const x=g.x+cam.pitch*.6+Math.sin(t*.13+g.y*3)*.3,y=g.y+cam.yaw*.6+Math.cos(t*.11+g.x*3)*.34;
                    g.axis.rotation.x=x+(.1-x)*line;g.axis.rotation.y=y+(.08-y)*line;
                }
                else{g.axis.rotation.x=g.x+cam.pitch*.5+Math.sin(t*.21)*.1;g.axis.rotation.y=g.y+lean+Math.cos(t*.17)*.1}
            });
        }
    };
}
