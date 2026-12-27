// The seeds: when the topics leave the core, each carries the form the core will
// take for it, small and complete: the engine, the logo, the shop, the book and
// the letter. A seed gathers on its way out and scatters on its way back. The
// five are one draw call.
import {THREE,ORDER} from './stage.mjs';
import {HEAD,ADD} from './pulse.mjs';
import {makeForm,LIVE} from './forms.mjs';

const POINTS={high:3000,medium:2000,low:800},SIZE=.5;

export function makeSeeds(stage,{pulse,net,root,count}){
    const n=POINTS[stage.tier]||POINTS.medium,total=n*count;
    const at=new Float32Array(total*3),motion=new Float32Array(total*4),who=new Float32Array(total*4);
    // Interleaved, so that a lower tier can draw the first part of every seed.
    let seed=4801;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    for(let i=0;i<count;i++){
        const {p,m}=makeForm(i,n);
        for(let j=0;j<n;j++){
            const k=j*count+i;
            at.set(p.subarray(j*3,j*3+3),k*3);motion.set(m.subarray(j*4,j*4+4),k*4);
            who.set([i,rand(),rand(),rand()],k*4);
        }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(at,3));g.setAttribute('ma',new THREE.BufferAttribute(motion,4));g.setAttribute('who',new THREE.BufferAttribute(who,4));
    const own={spot:{value:Array.from({length:count},()=>new THREE.Vector3())},come:{value:new Float32Array(count)}};
    const points=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:{...pulse.uniforms,...own},...ADD,vertexShader:HEAD+LIVE+`attribute vec4 ma,who;uniform vec3 spot[${count}];uniform float come[${count}];varying vec3 c;
      void main(){int r=int(who.x+.5);float o=come[r],F=focus[r],g;if(o<.02){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec3 p=live(position,ma,modelViewMatrix,g);float a=.55*sin(t*.42+who.x*1.9);p=spin(p,a);p=vec3(p.x,p.y*.96-p.z*.28,p.z*.96+p.y*.28);
        // On the way it is a swarm; it falls into shape as it arrives.
        float k=smoothstep(.45+who.y*.3,.8+who.y*.2,o);vec3 loose=normalize(who.yzw-.5)*(.5+who.w);p=mix(loose,p,k);
        vec4 m=modelViewMatrix*vec4(spot[r]+p*${SIZE}*(1.+F*.16)/size,1.);gl_Position=push(projectionMatrix*m,6.);float n=near(gl_Position);
        gl_PointSize=(.95+who.z*who.z*1.1+F*.4+n*.5)*px*clamp(lensK/-m.z,.7,1.6);
        c=mix(mix(mood,vec3(.62,.84,1.),.45),vec3(1.),step(.9,who.w)*.6+F*.25)*(.42+who.z*.5)*min(g,2.)*mix(.45,1.35,clamp(.5+(m.z-(modelViewMatrix*vec4(spot[r],1.)).z)/length(modelViewMatrix[0].xyz)*1.6,0.,1.))*(.9+F*.9+n*.6)*smoothstep(.05,.4,o)*smoothstep(.6,1.,born);}`,
      fragmentShader:'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*pow(max(0.,1.-d),1.4),1.);}'}));
    points.frustumCulled=false;points.name='seeds';points.renderOrder=ORDER.scene+.1;root.add(points);
    const setTier=tier=>g.setDrawRange(0,Math.min(n,POINTS[tier]||POINTS.medium)*count);
    return {
        setTier,
        update(){
            points.visible=net.out.some(o=>o>.02);
            for(let i=0;i<count;i++){own.come.value[i]=net.out[i];own.spot.value[i].copy(net.place(i,root))}
        }
    };
}
