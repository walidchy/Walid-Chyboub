// Fireworks, for a visitor who has something to celebrate: shells of light leave the heart one
// after another and burst around the core, every other one in gold. Each spark draws a short trail.
import {THREE,ORDER} from './stage.mjs';
import {HEAD,ADD} from './pulse.mjs';
import {SHELLS,EVERY,RISE,LASTS} from '../fireworks.mjs';

const SPARKS={high:110,medium:84,low:48},TRAIL=16;
export function makeFireworks(stage,{pulse,root}){
    const sparks=SPARKS[stage.tier]||SPARKS.medium,count=SHELLS*sparks*TRAIL;
    const way=new Float32Array(count*3),own=new Float32Array(count*3);
    let seed=4243;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    for(let shell=0,n=0;shell<SHELLS;shell++)for(let spark=0;spark<sparks;spark++){
        const y=rand()*2-1,a=rand()*6.2832,r=Math.sqrt(1-y*y),speed=.72+rand()*.5,luck=rand();
        for(let step=0;step<TRAIL;step++,n++){way.set([r*Math.cos(a)*speed,y*speed,r*Math.sin(a)*speed],n*3);own.set([shell,step/TRAIL,luck],n*3)}
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(way,3));
    geometry.setAttribute('own',new THREE.BufferAttribute(own,3));
    const material=new THREE.ShaderMaterial({uniforms:{...pulse.uniforms,since:{value:-1},wide:{value:1}},...ADD,
        vertexShader:HEAD+`uniform float since,wide;attribute vec3 own;varying float lit;varying vec3 tone;
        void main(){float shell=own.x,luck=own.z,k=since-shell*${EVERY.toFixed(2)}-own.y*.17,turn=shell*2.4+.5;
          vec3 at=vec3(cos(turn)*(2.7+.7*h1(shell*5.3))*wide,sin(turn)*(1.45+.5*h1(shell*9.7))+.3,.4-h1(shell*2.9)),p=at;lit=0.;
          if(k>0.&&k<${RISE.toFixed(2)}){float u=k/${RISE.toFixed(2)};u=1.-(1.-u)*(1.-u);p=at*u+vec3(0.,.5*u*(1.-u),0.);lit=step(luck,.05)*1.5;}
          else if(k>0.){float q=k-${RISE.toFixed(2)},u=q/(1.05+.75*luck);p=at+position*2.15*(1.-exp(-q*2.7))-vec3(0.,.24*q*q,0.);lit=u<1.?(1.-u)*(1.-u)*(.75+.25*sin(q*46.+luck*90.))*(1.+2.*exp(-q*9.)):0.;}
          lit*=(1.-own.y)*(1.-own.y)*.75;tone=mix(mix(vec3(.42,.72,1.),vec3(.86,.96,1.),luck),mix(vec3(1.,.64,.24),vec3(1.,.88,.62),luck),step(.5,fract(shell*.5+.25)));
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=lit>0.?(1.6+1.7*(1.-own.y)+luck)*px*clamp(lensK/gl_Position.w,.5,1.6):0.;}`,
        fragmentShader:`varying float lit;varying vec3 tone;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(tone*lit*exp(-d*d*3.5)*(1.-step(1.,d))*1.35,1.);}`});
    const points=new THREE.Points(geometry,material);
    points.frustumCulled=false;points.name='fireworks';points.renderOrder=ORDER.scene;points.visible=false;root.add(points);
    return {
        update(view){
            const since=view.festive;
            points.visible=since>=0&&since<LASTS&&!view.paused&&!view.calm;
            material.uniforms.since.value=since;material.uniforms.wide.value=view.W<700?.72:1;
        }
    };
}
