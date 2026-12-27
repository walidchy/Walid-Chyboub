// The links: whatever Orbit brings up hangs on one. A few filaments leave the
// core together, twist around each other and meet again where the thing floats.
// A link grows out of the core behind a warm spark, carries light while it is
// there and draws back in when the thing goes. All of them are one draw call.
import {THREE,ORDER} from './stage.mjs';
import {HEAD,ADD,R} from './pulse.mjs';

export const LINKS=18;
const STRANDS={high:5,medium:4,low:3},STEPS=44;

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
            // The path: off the shell along its normal, then level into the thing.
            vec3 path(vec3 B,float id,float k){vec3 u=normalize(B),side=normalize(cross(u,vec3(.12,1.,.24)));vec3 A=normalize(u+side*.3*sin(id*2.4+1.))*${(R*.985).toFixed(3)};float L=distance(A,B);
              vec3 C=A+normalize(A)*L*.42,D=mix(B,A,.34)+side*L*.16*sin(id*1.7);float j=1.-k;return A*j*j*j+C*3.*j*j*k+D*3.*j*k*k+B*k*k*k;}
            float pluck=0.;
            vec3 strand(vec3 B,float id,float turn,float k){vec3 p=path(B,id,k),T=normalize(path(B,id,min(1.,k+.02))-path(B,id,max(0.,k-.02))),N=normalize(cross(T,vec3(.2,.3,1.))),M=cross(T,N);
              float a=turn*6.28318+k*5.+t*.35+id,r=min(.085,length(B)*.03)*pow(sin(3.14159*clamp(k,0.,1.)),.7)*(1.+band.y*.8);return p+(N*cos(a)+M*sin(a))*r+N*sin(k*15.-t*21.+id)*sin(3.14159*clamp(k,0.,1.))*pluck;}
            void main(){int i=int(l.x+.5);vec3 B=to[i];s=l.z;float G=grow[i],id=who[i];
              if(G<.004||dot(B,B)<.01){gl_Position=vec4(2.,2.,2.,1.);return;}
              pluck=heat[i]*heat[i]*min(.07,length(B)*.03)+band.y*.03;
              vec3 p=strand(B,id,l.y,s),q=strand(B,id,l.y,s+.012);vec4 a=projectionMatrix*modelViewMatrix*vec4(p,1.),b=projectionMatrix*modelViewMatrix*vec4(q,1.);
              vec2 d=normalize((b.xy/b.w-a.xy/a.w)*view+1e-5);w=clamp(lensK/a.w,.7,1.6)*(.72+.26*sin(l.y*40.));x=l.w*(w*.5+1.2);a.xy+=vec2(-d.y,d.x)*x*2./view*a.w;gl_Position=a;
              float head=G*1.06;lum=smoothstep(head,head-.03,s)*(.32+.26*fract(l.y*7.3+id*.37))*smoothstep(0.,.1,s);tip=exp(-sq((s-head)*22.))*smoothstep(1.02,.86,G);warm=max(heat[i],tip);
              float run=fract(flow*.22+l.y*.9+id*.37),e=s-run;tip+=(exp(-e*e*(e>0.?9000.:420.)))*(.35+band.y*1.2+busy*.5)*step(s,head);
              tint=mix(mix(vec3(.1,.32,.95),vec3(.32,.66,1.),smoothstep(0.,.55,s)),vec3(1.,.74,.36),warm*.85);}`,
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
