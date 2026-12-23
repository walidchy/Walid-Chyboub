// Layer 4, the magnetic field: thin dipole field lines leave the nucleus near
// one pole and return near the other, r = L sin^2(theta), turning slowly about
// a tilted axis. Packets of energy travel along them. Two extra loops per
// region reach out toward its cluster, so the field visibly ties the core to
// the network; they take the region's colour when it is active. The lines
// pass behind the core and are hidden there by its depth.
import {THREE,ORDER} from './stage.mjs';
import {ribbon,ribbonEdge,linear} from './glsl.mjs';
import {strips} from './strips.mjs';
import {R} from './nucleus.mjs';

const SAMPLES=56;
const SHELLS={high:[1.4,1.8,2.35],medium:[1.45,2.1],low:[1.7]};
const AZIMUTHS={high:8,medium:6,low:5};

export function makeField(stage,{shared,regions,tones}){
    const {world}=stage;
    const axis=new THREE.Vector3(.22,-.95,.2).normalize();
    const e1=new THREE.Vector3().crossVectors(axis,new THREE.Vector3(1,0,0)).normalize();
    const u={...shared,uView:{value:new THREE.Vector2(1,1)},uSpin:{value:0},uFlow:{value:0},uGrow:{value:0},
        uEnergy:{value:0},uBreath:{value:0},
        uLit:{value:new Float32Array(6)},uTones:{value:tones.map(t=>new THREE.Color(t))}};
    const material=new THREE.ShaderMaterial({
        transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:u,
        vertexShader:`attribute vec2 aStrip;attribute vec4 aLine;attribute vec3 aAxis,aE1;
        uniform float uTime,uSpin,uGrow;
        varying float vU,vR,vSeed,vRegion;
        ${ribbon}
        vec3 fieldPoint(float s){
            float L=aLine.x,t0=asin(sqrt(${R.toFixed(3)}/L));
            float th=mix(t0,3.14159265-t0,s);
            float r=L*sin(th)*sin(th);
            // The main family turns slowly about its axis; region loops hold their aim.
            float ph=aLine.y+(aLine.w<0.?uSpin:sin(uTime*.21+aLine.z*6.)*.06);
            vec3 e2=cross(aAxis,aE1);
            return r*(sin(th)*(cos(ph)*aE1+sin(ph)*e2)+cos(th)*aAxis);
        }
        void main(){
            float s=aStrip.x;
            // The field grows out of the core during the entrance.
            vec3 p=fieldPoint(s)*mix(.6,1.,uGrow);
            float ds=s<.99?.01:-.01;
            vec3 q=fieldPoint(s+ds)*mix(.6,1.,uGrow);
            vU=s;vR=length(p);vSeed=aLine.z;vRegion=aLine.w;
            float width=aLine.w<0.?.9:1.15;
            gl_Position=ribbon(p,q,aStrip.y,width,sign(ds));
        }`,
        fragmentShader:`varying float vU,vR,vSeed,vRegion;
        uniform float uFlow,uGrow,uEnergy,uBreath;uniform float uLit[6];uniform vec3 uTones[6];
        ${ribbonEdge}${linear}
        void main(){
            // Two packets run pole to pole, each line on its own phase.
            float a=fract(uFlow*(.32+vSeed*.25)+vSeed*7.31),b=fract(uFlow*(.21+vSeed*.18)+vSeed*3.17+.5);
            float pulse=exp(-pow(abs((vU-a)*16.),2.))+.6*exp(-pow(abs((vU-b)*22.),2.));
            // Fade where the line meets the core, and toward the far ends.
            float fade=smoothstep(${R.toFixed(3)},${(R*1.22).toFixed(3)},vR);
            vec3 base=mix(lin(vec3(.1,.55,1.)),lin(vec3(0.,.9,1.)),.4);
            vec3 c;float alpha;
            if(vRegion<0.){
                c=base*(.055+.02*uBreath)+lin(vec3(.75,.97,1.))*pulse*(.5+uEnergy*.6);
                alpha=1.;
            }else{
                int i=int(vRegion+.5);
                float lit=uLit[i];
                c=mix(base,uTones[i],.55+.4*lit)*(.05+.24*lit)+uTones[i]*pulse*(.3+.8*lit);
                alpha=1.;
            }
            gl_FragColor=vec4(c*fade*uGrow*ribbonEdge(1.),alpha);
        }`
    });
    let mesh;
    function build(tier){
        if(mesh){world.remove(mesh);mesh.geometry.dispose()}
        const lines=[];
        const shells=SHELLS[tier]||SHELLS.medium,n=AZIMUTHS[tier]||AZIMUTHS.medium;
        shells.forEach((L,k)=>{
            for(let i=0;i<n;i++)lines.push({axis,e1,line:[L*R,(i+(k%2)*.5)/n*Math.PI*2,((k*n+i)*.618034)%1,-1]});
        });
        // Two loops per region, aimed at its cluster.
        regions.forEach((r,ri)=>{
            const d=new THREE.Vector3(...r.dir);
            const side=new THREE.Vector3().crossVectors(d,axis).normalize();
            for(const tilt of [-.32,.32]){
                const loopAxis=side.clone().applyAxisAngle(d,tilt);
                lines.push({axis:loopAxis,e1:d,line:[1.72,0,(ri*2+(tilt>0)+.5)*.137%1,ri]});
            }
        });
        const geometry=strips(lines.length,SAMPLES,i=>({aLine:lines[i].line,aAxis:lines[i].axis.toArray(),aE1:lines[i].e1.toArray()}));
        mesh=new THREE.Mesh(geometry,material);
        mesh.name='field';
        mesh.frustumCulled=false;
        mesh.renderOrder=ORDER.scene;
        world.add(mesh);
    }
    build(stage.tier);
    return {
        setTier:build,
        update(view){
            const {fx,dt}=view;
            u.uView.value.set(view.W,view.H);
            u.uGrow.value=view.reach;
            u.uSpin.value+=dt*(.045+fx.mood.thinking*.08);
            u.uFlow.value+=dt*(.35+fx.mood.thinking*.7+(fx.signal?fx.energy*.6:0));
            u.uEnergy.value=fx.signal?fx.energy:0;
            u.uBreath.value=view.breath.fiber;
            for(let i=0;i<6;i++)u.uLit.value[i]=view.regions[i].lit;
        }
    };
}
