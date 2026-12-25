// The instrument around the core. Flat rings face the visitor: a scale of ticks,
// long arcs, and a hairline that a point of gold runs along. Three thin hoops
// turn around the core in depth, like a gyroscope, brighter where they pass in
// front. The innermost ring draws the voice's spectrum while Orbit speaks or
// listens; without an analyser it stays quiet. State tints blend in by weight,
// and the rings flash as the core ignites and flare at an error. An outer ring
// says what Orbit is doing: two brackets that open with the sound it hears
// while it listens, and two comets that chase each other while it thinks.
import {THREE,ORDER} from './stage.mjs';
import {HEAD,ADD,R} from './pulse.mjs';
import {moodTint} from './mood.mjs';

const MOODS={listening:new THREE.Color('#9fdcff'),thinking:new THREE.Color('#dbe7ff'),error:new THREE.Color('#ff9988')};
// Flat rings and hoops per tier, besides the voice's.
const COUNT={high:6,medium:6,low:4};
// Each kind turns r (0 to 1 across the band) and a (0 to 1 around it) into light
// l, and into gold g for what runs along it.
const KIND={
    scale:'float n=fract(a*180.),big=step(fract(a*36.),.2);l=smoothstep(.42,.3,abs(n-.5))*step(r,.35+big*.6)*(.3+big*.6);',
    arcs:'float id=floor(a*5.),q=fract(a*5.),long_=.3+.5*h1(id*3.7+1.);l=step(q,long_)*(.1+edge*.55+.5*(step(q,.012)+step(long_-.012,q)));l+=step(abs(r-.5),.16)*step(abs(q-long_-.06),.02)*.8;',
    scan:'float d=fract(a-t*.05);l=smoothstep(w*1.5,0.,abs(r-.5))*.5+step(fract(a*8.),.012)*step(abs(r-.5),.5)*.7;g=pow(d,26.)*smoothstep(w*2.4,0.,abs(r-.5))*1.5+step(.988,d)*step(abs(r-.5),.42)*1.6;',
    hoop:'float d=fract(a-t*way),line=smoothstep(w*1.6,0.,abs(r-.5));l=line*.5+step(fract(a*12.),.01)*step(abs(r-.5),.4)*.7;g=line*pow(d,14.)*1.7+exp(-sq(min(d,1.-d)*260.)-sq((r-.5)*4.))*2.;',
    state:'float line=smoothstep(w*1.8,0.,abs(r-.5)),c=abs(a-.5)*2.,side=min(c,1.-c),open=.055+.12*uLevel;l=uListen*(smoothstep(open,open-.006,side)*line*(.7+uLevel*1.3)+step(abs(side-open),.0035)*.9);l+=uThink*line*(pow(fract(a-t*.42),7.)+pow(fract(a-t*.42+.5),7.))*1.5;',
    voice:'float m=abs(fract(a*2.+.5)*2.-1.),i=m*47.,v=mix(spec[int(i)],spec[min(47,int(i)+1)],fract(i)),q=fract(a*192.);l=smoothstep(.5,.34,abs(q-.5)*1.3)*step(r,.05+v*.95)*(.35+.8*r+v*.5);g=step(.55,r)*l*v;'
};
// kind, inner and outer radius, tilt about x and y, speed, brightness.
const FLAT=[['scale',1.96,2.05,.1,.08,.05,.34],['scan',2.32,2.38,.1,.08,0,.42],['arcs',2.14,2.22,.1,.08,-.09,.3]];
const HOOPS=[['hoop',1.84,1.9,1.2,.34,.07,.55],['hoop',1.92,1.98,-.52,1.02,-.05,.45],['hoop',2,2.06,.7,-.95,.04,.4]];

export function makeRings(stage,{pulse,root}){
    const U=pulse.uniforms,own={uFlash:{value:0},uMood:{value:new THREE.Color()},uMoodWeight:{value:0},uListen:{value:0},uThink:{value:0},uLevel:{value:0}},rings=[];
    const shader=(kind,way,gain,depth)=>new THREE.ShaderMaterial({uniforms:{...U,...own,rr:{value:new THREE.Vector3()},way:{value:way},gain:{value:gain}},...ADD,side:THREE.DoubleSide,
        vertexShader:'varying vec2 q;varying float z;void main(){q=position.xy;vec4 m=modelViewMatrix*vec4(position,1.);z=(m.z-modelViewMatrix[3].z)/length(modelViewMatrix[0].xyz);gl_Position=projectionMatrix*m;}',
        fragmentShader:HEAD+`uniform vec3 rr,uMood;uniform float way,gain,uFlash,uMoodWeight,uListen,uThink,uLevel;uniform float spec[48];varying vec2 q;varying float z;void main(){float r=(length(q)-rr.x)/(rr.y-rr.x),a=atan(q.y,q.x)/6.28318+.5,l=0.,g=0.,w=fwidth(r)*1.2;
          float edge=smoothstep(w,0.,abs(r-.06))+smoothstep(w,0.,abs(r-.94));${KIND[kind]}
          float near_=${depth?'(smoothstep(-1.4,1.5,z)*.86+.14)*(1.-obj*.6)':'1.'};vec3 ice=mix(mix(mix(mood,uMood,uMoodWeight),objTone,obj*.6),vec3(.75,.93,1.),.3),gold=mix(vec3(1.,.74,.36),uMood,uMoodWeight*.7);
          gl_FragColor=vec4((ice*l+gold*g)*gain*near_*(1.+band.y*.8+busy*.4)*smoothstep(.45,.95,born)*(1.+uFlash*2.2),1.);}`});
    for(const [kind,from,to,x,y,speed,gain] of [...FLAT,...HOOPS]){
        const hoop=kind==='hoop',m=new THREE.Mesh(new THREE.RingGeometry(from,to,192,1),shader(kind,speed*1.6,gain,hoop));
        m.material.uniforms.rr.value.set(from,to,0);m.renderOrder=ORDER.scene;m.name=rings.length?'rings.'+rings.length:'rings';
        const axis=new THREE.Group();axis.rotation.set(x,y,0);axis.add(m);root.add(axis);
        rings.push({m,axis,speed,x,y,hoop});
    }
    const voice=new THREE.Mesh(new THREE.RingGeometry(R*1.06,R*1.36,256,1),shader('voice',0,.8,false));
    voice.material.uniforms.rr.value.set(R*1.06,R*1.36,0);voice.name='rings.voice';voice.renderOrder=ORDER.scene;root.add(voice);

    // What Orbit is doing, on a ring of its own outside the others. It keeps still and is drawn at every tier.
    const sign=new THREE.Mesh(new THREE.RingGeometry(2.5,2.58,256,1),shader('state',0,.9,false)),signAxis=new THREE.Group();
    sign.material.uniforms.rr.value.set(2.5,2.58,0);sign.name='rings.state';sign.renderOrder=ORDER.scene;sign.visible=false;signAxis.rotation.set(.1,.08,0);signAxis.add(sign);root.add(signAxis);

    // The burst: a circle of light that runs outward and fades.
    const burst=new THREE.Mesh(new THREE.PlaneGeometry(10.4,10.4),new THREE.ShaderMaterial({uniforms:{...U,since:{value:9},gold:{value:0}},...ADD,
        vertexShader:'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:HEAD+`uniform float since,gold;varying vec2 q;void main(){float d=length(q),a=atan(q.y,q.x),k=since/1.1,at=1.7+3.4*(1.-pow(1.-min(k,1.),2.6)),e=d-at;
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
            sign.visible=own.uListen.value>.01||own.uThink.value>.01;
            signAxis.rotation.x=.1+cam.pitch*.5+Math.sin(t*.21)*.1;signAxis.rotation.y=.08+Math.sin(cam.yaw)*.3+Math.cos(t*.17)*.1;
            // They lean with the camera. The flat ones never turn edge-on; the
            // hoops tumble slowly, faster while Orbit thinks or speaks.
            const since=view.t-view.burst,line=fx.mood.thinking;
            burst.visible=since<1.1&&!view.paused&&!view.calm;burst.material.uniforms.since.value=since;burst.material.uniforms.gold.value=view.open;
            const lean=Math.sin(cam.yaw)*.3,wake=1+fx.mood.thinking*5+U.band.value.y*3+U.obj.value*.8;
            for(const g of rings){
                g.m.rotation.z+=dt*g.speed*wake*(1+view.breath.ring*.08);
                if(g.hoop){
                    // They tumble at rest, and fall into line while Orbit thinks.
                    const x=g.x+cam.pitch*.6+Math.sin(t*.13+g.y*3)*.3,y=g.y+cam.yaw*.6+Math.cos(t*.11+g.x*3)*.34;
                    g.axis.rotation.x=x+(.1-x)*line;g.axis.rotation.y=y+(.08-y)*line;
                }
                else{g.axis.rotation.x=g.x+cam.pitch*.5+Math.sin(t*.21)*.1;g.axis.rotation.y=g.y+lean+Math.cos(t*.17)*.1}
            }
        }
    };
}
