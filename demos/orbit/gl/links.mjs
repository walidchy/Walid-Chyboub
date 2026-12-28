// The links: whatever Orbit brings up hangs on one. A hairline leaves the core, bends
// once and comes level into the thing, with two finer ones beside it that part and meet
// again like the strands of a cord. It grows out of the core behind a warm spark, carries
// light while the thing is there and draws back in when it goes. All of them are one draw call.
import {THREE,ORDER} from './stage.mjs';
import {HEAD,ADD,R} from './pulse.mjs';

export const LINKS=18;
const STRANDS={high:3,medium:3,low:2},STEPS=40;

export function makeLinks(stage,{pulse,root}){
    const vec=()=>Array.from({length:LINKS},()=>new THREE.Vector3());
    const own={to:{value:vec()},grow:{value:new Float32Array(LINKS)},heat:{value:new Float32Array(LINKS)},who:{value:new Float32Array(LINKS)}};
    let mesh;
    function build(tier){
        if(mesh){root.remove(mesh);mesh.geometry.dispose()}
        const strands=STRANDS[tier]||STRANDS.medium,n=LINKS*strands*(STEPS+1)*2,data=new Float32Array(n*4),index=new Uint32Array(LINKS*strands*STEPS*6);
        let v=0,f=0;
        for(let link=0;link<LINKS;link++)for(let strand=0;strand<strands;strand++)for(let i=0;i<=STEPS;i++){
            for(const side of [-1,1])data.set([link,strand/strands,i/STEPS,side],v++*4);
            if(i<STEPS){const o=v-2;index.set([o,o+2,o+1,o+1,o+2,o+3],f);f+=6}
        }
        const g=new THREE.BufferGeometry();
        g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));
        g.setAttribute('l',new THREE.BufferAttribute(data,4));g.setIndex(new THREE.BufferAttribute(index,1));
        mesh=new THREE.Mesh(g,mesh?.material||new THREE.ShaderMaterial({uniforms:{...pulse.uniforms,...own},...ADD,side:THREE.DoubleSide,
            vertexShader:HEAD+`attribute vec4 l;uniform vec3 to[${LINKS}];uniform float grow[${LINKS}],heat[${LINKS}],who[${LINKS}];varying float x,w,s,lum,tip,warm;varying vec3 tint;
            // The way: off the shell along its normal, then level into the thing.
            vec3 way(vec3 B,float id,float k){vec3 u=normalize(B),side=normalize(cross(u,vec3(.12,1.,.24)));float bend=.16*sin(id*2.4+1.);vec3 A=normalize(u+side*bend)*${(R*.985).toFixed(3)};float L=distance(A,B);
              vec3 C=A+normalize(A)*L*.45,D=B-u*L*.3-side*L*.1*bend;float j=1.-k;return A*j*j*j+C*3.*j*j*k+D*3.*j*k*k+B*k*k*k;}
            // Plucked, it swings: when its thing has just come, and a little with the voice.
            vec3 strand(vec3 B,float id,float turn,float k,float pluck){vec3 p=way(B,id,k),T=normalize(way(B,id,k+.01)-way(B,id,k-.01)),N=normalize(cross(T,vec3(.2,.3,1.))),M=cross(T,N);
              float a=k*3.14159+t*.3+id,open=sin(3.14159*clamp(k,0.,1.));return p+(N*cos(a)+M*sin(a))*(turn-.5)*step(.01,turn)*open*.09+N*sin(k*9.42-t*24.)*open*pluck;}
            void main(){int i=int(l.x+.5);vec3 B=to[i];s=l.z;float G=grow[i],id=who[i],L=length(B)-${(R).toFixed(3)};
              // What stands right beside the core needs no link.
              if(G<.004||L<.25){gl_Position=vec4(2.,2.,2.,1.);return;}
              float pluck=(heat[i]*heat[i]*.05+band.y*.012)*min(1.,L);
              vec3 p=strand(B,id,l.y,s,pluck),q=strand(B,id,l.y,s+.012,pluck);vec4 a=projectionMatrix*modelViewMatrix*vec4(p,1.),b=projectionMatrix*modelViewMatrix*vec4(q,1.);
              vec2 d=normalize((b.xy/b.w-a.xy/a.w)*view+1e-5);float main_=step(l.y,.01);w=clamp(lensK/a.w,.7,1.6)*mix(.55,.95,main_);x=l.w*(w*.5+1.2);a.xy+=vec2(-d.y,d.x)*x*2./view*a.w;gl_Position=a;
              float head=G*1.06,near_=smoothstep(.25,.7,L);lum=smoothstep(head,head-.03,s)*mix(.16,.42,main_)*(.35+.65*s)*smoothstep(0.,.08,s)*near_;tip=exp(-sq((s-head)*26.))*smoothstep(1.02,.86,G);warm=max(heat[i],tip);
              float run=fract(flow*.2+l.y*.37+id*.37),e=s-run;tip+=(exp(-e*e*(e>0.?9000.:300.))*(.5+band.y*1.2+busy*.5)*mix(.4,1.,main_)*step(s,head)+exp(-sq((s-1.)*40.))*main_*.7*step(.95,G))*near_;
              tint=mix(mix(vec3(.1,.32,.95),vec3(.42,.74,1.),smoothstep(0.,.7,s)),vec3(1.,.74,.36),warm*.85);}`,
            fragmentShader:`varying float x,w,s,lum,tip,warm;varying vec3 tint;void main(){float d=abs(x),line=clamp(w*.5+.55-d,0.,1.);gl_FragColor=vec4(tint*line*lum*(1.+warm)+(mix(tint,vec3(1.),.5)*line+tint*exp(-d*d*1.3)*.35)*tip,1.);}`}));
        mesh.frustumCulled=false;mesh.name='links';mesh.renderOrder=ORDER.scene+.05;root.add(mesh);
    }
    build(stage.tier);
    return {
        setTier:build,
        // Tie link i to a point of the core's space. grow runs from 0 to 1, and
        // who keeps the curve its own when links before it come and go.
        tie(i,at,grow,heat,who){if(i>=LINKS)return;own.to.value[i].copy(at);own.grow.value[i]=grow;own.heat.value[i]=heat;own.who.value[i]=who},
        // Everything from link i on is idle.
        rest(i=0){own.grow.value.fill(0,i)},
        update(){mesh.visible=own.grow.value.some(value=>value>.004)}
    };
}
