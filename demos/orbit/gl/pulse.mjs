// What every layer of the living core shares: one set of uniforms that turns
// Orbit's state, its voice and the pointer into numbers the shaders read, and
// the GLSL that reads them. The core is modelled in its own units (y up, z
// toward the viewer, radius 1.62); K scales it to Orbit's world.
import {THREE} from './stage.mjs';
import {R as CORE} from '../core.mjs';
import {moodTint} from './mood.mjs';
import {spring} from '../motion.mjs';

export const R=1.62,K=CORE/R;
export const ADD={transparent:true,depthWrite:false,blending:THREE.AdditiveBlending};
export const REST='#6ea6ff';
// How much larger the core stands while it shows a form or a picture, and
// while it is alone.
export const OPEN=1.36,ALONE=1.42;
const BEAT=5.2;
// The voice leaves the heart as shells of light. ECHO holds its loudness over the
// last SPAN seconds, newest first, and a shell takes that long to reach the rim.
// PAST keeps as many moments of its spectrum: NOTES pitches, and the loudness after them.
export const ECHO=24,SPAN=.85,NOTES=48,PAST=32,WIDE=NOTES+4;
// The mind keeps its colour whatever it does; only an error warms it.
const MOODS={listening:'#7fc2ff',thinking:'#c9dcff',error:'#ff9988'};

export const HEAD = `uniform float t,born,dim,busy,px,flow,lensK,size;uniform float focus[5];uniform vec3 band,mood;uniform vec4 wave[5];uniform vec2 view;uniform vec3 mouse,objTone;uniform vec4 touch;uniform mat4 bm;uniform float morph,obj;
float near(vec4 c){vec2 d=(c.xy/c.w*.5+.5)*view-mouse.xy;return exp(-dot(d,d)/7000.)*mouse.z;}
vec4 push(vec4 c,float px){vec2 d=(c.xy/c.w*.5+.5)*view-mouse.xy;c.xy+=normalize(d+1e-4)*near(c)*px*2./view*c.w;return c;}
float sq(float x){return x*x;}
float h1(float n){return fract(sin(n)*43758.5453);}
float waves(vec3 p){float s=0.;for(int i=0;i<5;i++){float a=t-wave[i].w;if(a>0.&&a<2.2){float d=distance(p,wave[i].xyz)-a*1.7;s+=exp(-d*d*(d>0.?260.:26.))*(1.-a/2.2);}}return s;}`;

export function makePulse(stage,{shared,regions}){
    const v=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
    const u={t:shared.uTime,px:shared.uRatio,lensK:{value:1},born:{value:0},dim:{value:0},busy:{value:0},flow:{value:0},
        focus:{value:new Float32Array(regions.length)},band:{value:v()},mood:{value:new THREE.Color(REST)},
        wave:{value:Array.from({length:5},()=>new THREE.Vector4(0,0,0,-99))},view:{value:new THREE.Vector2(1,1)},mouse:{value:v()},
        // Where the pointer touches the glass (direction, strength).
        touch:{value:new THREE.Vector4(0,0,1,0)},
        // The figure the core holds: bm turns it, morph runs from one to the next, obj is 1
        // away from the field, and heart is how much of the light in the middle it keeps.
        bm:{value:new THREE.Matrix4()},morph:{value:1},obj:{value:0},heart:{value:1},objTone:{value:new THREE.Color('#ffffff')},
        spec:{value:new Float32Array(NOTES)},size:{value:1},posture:{value:0},
        // The beat of the resting core: how strong it is, and how far it has run.
        beat:{value:0},age:{value:0},
        // The last moments of the voice, and how far the outer shells trail behind a turn.
        echo:{value:new Float32Array(ECHO)},past:{value:new THREE.DataTexture(new Uint8Array(WIDE*PAST),WIDE,PAST,THREE.RedFormat)},mean:{value:0},slide:{value:0},
        // Which way sound runs, eased: out of the core (1), into it (-1), or nowhere.
        lead:{value:0},lag:{value:0},bearing:{value:new THREE.Vector2()},ill:{value:0},
        // How far the two poles are wound against each other, how the axis wanders, how high loops rise by themselves,
        // and how loud it is.
        twist:{value:0},sway:{value:new THREE.Vector2()},rise:{value:0},level:{value:0},
        // The entrance: the streaks that fall in, and the lines that burst out of the heart.
        fall:{value:1},grown:{value:1},flash:{value:0}};
    const moods=Object.fromEntries(Object.entries(MOODS).map(([k,c])=>[k,new THREE.Color(c)])),rest=new THREE.Color(REST);
    let slot=0,lastRipple=-1,lastIdle=0,seed=5381,heard=0,yaw=null;
    const trail=spring(34,5.2),wound=spring(16,3.1);
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    // A ring of light across the core, from a point on its glass.
    function wave(x,y,z){const l=Math.hypot(x,y,z)||1;u.wave.value[slot++%5].set(x/l*R,y/l*R,z/l*R,u.t.value)}
    return {
        uniforms:u,wave,size:1,wake:0,posture:0,
        update(view){
            const {fx,dt,cam,t}=view,ease=r=>dt?1-Math.exp(-dt*r):1;
            u.view.value.set(view.W,view.H);
            u.lensK.value=cam.scale*cam.zoom*cam.distance*K*this.size*.847/101;
            // The entrance and the way out: particles gather, the core lights, fibres reach.
            u.born.value=view.gather*.35*view.fade+view.grow*.3+view.reach*.35;
            const hovered=view.selected<0&&view.hovered>=0?.55:0;
            u.dim.value=Math.max(view.focus,u.dim.value+(hovered-u.dim.value)*ease(4));
            regions.forEach((r,i)=>{u.focus.value[i]=r.lit});
            // Bands are measured. With only a loudness, the voice moves the core as a whole.
            if(fx.measured)u.band.value.set(fx.bands[0],fx.bands[1],fx.bands[2]);
            else u.band.value.set(fx.energy*.7,fx.energy*.5,0);
            const tint=moodTint(fx,t);
            u.mood.value.copy(rest).lerp(moods[tint.key],tint.weight);
            u.ill.value=tint.key==='error'?tint.weight:0;
            u.busy.value=fx.mood.thinking*(1-.8*fx.mood.error);
            // The core rests until something wakes it: a voice, a question being
            // answered, a hovered topic or the pointer on the glass. Awake, it
            // stirs; left alone, it eases back to a slow, quiet drift. Waking is
            // quick, settling is slow, so it lingers a moment after each answer.
            const engaged=Math.max(fx.energy*1.3,fx.mood.thinking,fx.mood.listening,fx.mood.error,
                u.dim.value,u.touch.value.w,(1-Math.min(1,view.reach??1))*.7,...u.focus.value);
            this.wake+=(engaged-this.wake)*ease(engaged>this.wake?7:1);
            u.flow.value+=dt*(.1+this.wake*1.5+u.band.value.y*2.2+u.busy.value*1.1)*(view.calm?.5:1);
            // It beats when nothing else moves it, and pauses under reduced motion.
            const beat=view.calm||view.paused?1:(t%BEAT)/1.6;
            u.age.value=beat;u.beat.value=beat<1?(1-beat)*Math.min(1,beat*9)*(1-this.wake*.6):0;
            // Turned by hand or by a glide, the shells follow the heart late and swing past it a little.
            const turned=Math.max(-.16,Math.min(.16,cam.yaw-(yaw??cam.yaw)));
            yaw=cam.yaw;u.bearing.value.set(cam.yaw,cam.pitch);
            if(view.calm||view.paused||!dt){trail.rest();u.lag.value=0}
            else{trail.hit(turned*9);u.lag.value=Math.max(-.9,Math.min(.9,trail.step(dt)))}
            // At rest the field winds and unwinds slowly. A thought winds it up tight, and it springs back when it is done.
            const slack=Math.sin(t*.31)*.42+Math.sin(t*.193+2)*.3,still=view.calm||view.paused;
            u.twist.value=still?0:wound.step(dt,slack+2.6*u.busy.value+(view.closing||0)*7);
            if(!still)u.sway.value.set(Math.sin(t*.17)*.16,Math.sin(t*.13+1)*.14);else u.sway.value.set(0,0);
            u.rise.value+=((still?0:1-.7*u.busy.value)-u.rise.value)*ease(1.5);
            u.level.value=Math.min(1,Math.max(fx.energy,u.band.value.y)*1.25);
            u.fall.value=view.fall;u.grown.value=view.grown;u.flash.value=view.flash||0;
            // The core's bearing: it opens a little to listen and draws in to think.
            this.posture+=((view.calm?0:.045*fx.mood.listening-.04*fx.mood.thinking*(1-fx.mood.error))-this.posture)*ease(4);
            u.posture.value=this.posture;
            // The voice ring: the spectrum an analyser measures, or else the clip's
            // measured loudness as one even swell. Neither is invented.
            const spec=u.spec.value,freq=fx.spectrum,swell=!freq&&fx.signal?Math.min(1,fx.energy*1.5):0;
            for(let i=0;i<NOTES;i++){
                const level=freq?Math.max(0,freq[Math.min(freq.length-1,2+Math.floor(i*i*.055+i*.9))]/255-.12)*1.15:swell*.55;
                spec[i]+=(level-spec[i])*(dt?1-Math.exp(-dt*(level>spec[i]?30:8)):1);
            }
            // One moment of it is kept every SPAN/ECHO seconds. Between two of them everything kept slides on.
            const step=SPAN/ECHO,row=u.echo.value,past=u.past.value,kept=past.image.data;
            for(heard+=dt;heard>=step;heard-=step){
                row.copyWithin(1,0,ECHO-1);row[0]=fx.energy;
                kept.copyWithin(WIDE,0,WIDE*(PAST-1));
                // The low notes of a voice are far louder than its high ones, so each is weighed against its own pitch.
                for(let i=0;i<NOTES;i++)kept[i]=Math.min(1,spec[i]*(.5+i/NOTES))*255;
                kept[NOTES]=Math.min(1,fx.energy*1.3)*255;past.needsUpdate=true;
            }
            u.slide.value=heard/step;u.mean.value=row.reduce((sum,v)=>sum+v)/ECHO;
            if(!dt||view.paused){row.fill(0);kept.fill(0);past.needsUpdate=true}
            u.lead.value+=((fx.mood.listening>.5?-1:fx.signal?1:0)-u.lead.value)*ease(3);
            // Real voice onsets, the ignition and errors cross the core as waves.
            const rip=fx.ripples[fx.ripples.length-1];
            if(rip&&rip[0]!==lastRipple){lastRipple=rip[0];wave(rand()-.5,rand()-.5,.9)}
            // At rest the core sends no idle ripples; once awake, they return,
            // sooner the more awake it is.
            const idleGap=this.wake>.08?2.4+(1-this.wake)*4.5:1e9;
            if(!view.calm&&!view.paused&&!fx.signal&&t-lastIdle>idleGap){lastIdle=t;wave(rand()-.5,rand()-.5,rand()-.2)}
            // The pointer, and where its ray meets the glass.
            const [px,py,presence]=view.pointer,on=view.calm||view.paused?0:presence;
            u.mouse.value.set(px,view.H-py,on);
            const f=cam.scale*cam.zoom*cam.distance,d=[(px-cam.cx)/f,-(py-cam.cy)/f,-1],o=[cam.ox||0,-(cam.oy||0),cam.distance];
            const l=Math.hypot(...d),b=(d[0]*o[0]+d[1]*o[1]+d[2]*o[2])/l,ball=CORE*this.size,c=o[0]**2+o[1]**2+o[2]**2-ball*ball,h=b*b-c,T=u.touch.value;
            const hit=h>0&&on>.2;
            if(hit){const s=(-b-Math.sqrt(h))/l,k=ease(12);T.x+=((o[0]+d[0]*s)/ball-T.x)*k;T.y+=((o[1]+d[1]*s)/ball-T.y)*k;T.z+=((o[2]+d[2]*s)/ball-T.z)*k}
            T.w+=((hit?1:0)-T.w)*ease(7);
        },
        dispose(){u.past.value.dispose()}
    };
}
