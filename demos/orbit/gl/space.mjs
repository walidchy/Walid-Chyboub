// Deep space behind Orbit, in depth layers: a nebula sky baked once into an
// equirectangular texture and sampled by view direction, so it turns with the
// camera; seeded distant stars of different temperatures that twinkle; and
// slow dust drifting between the camera and the stars, fading with depth.
import {THREE,ORDER} from './stage.mjs';
import {noise,linear,disc} from './glsl.mjs';
import {touch} from './ripples.mjs';

const COUNTS={high:{stars:4200,dust:1400},medium:{stars:2600,dust:800},low:{stars:1400,dust:380}};

function bakeNebula(renderer){
    const target=new THREE.WebGLRenderTarget(1024,512,{type:THREE.HalfFloatType,colorSpace:THREE.LinearSRGBColorSpace,
        wrapS:THREE.RepeatWrapping,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false});
    const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
        depthTest:false,depthWrite:false,
        vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader:`varying vec2 vUv;${noise}${linear}
        void main(){
            float lon=(vUv.x-.5)*6.2831853,lat=(vUv.y-.5)*3.1415927;
            vec3 d=vec3(cos(lat)*sin(lon),sin(lat),cos(lat)*cos(lon));
            float a=fbm(d*1.5+vec3(3.1,0.,1.));
            float b=fbm(d*3.2+a*.9+vec3(0.,7.,2.));
            float c=fbm(d*6.5+b*.6);
            // A faint band of denser gas, tilted across the sky.
            float band=exp(-pow(dot(d,normalize(vec3(.3,1.,.2)))*2.6,2.));
            vec3 col=lin(vec3(.07,.25,.66))*smoothstep(-.1,.8,a)*.30
                    +lin(vec3(.23,.12,.58))*smoothstep(0.,.9,b)*.26*(.4+band)
                    +lin(vec3(.04,.37,.52))*pow(max(b*c,0.),1.2)*.55
                    +lin(vec3(.13,.19,.48))*band*smoothstep(-.3,.6,c)*.20;
            // Dark lanes of dust cut through the brightest gas.
            col*=1.-.55*smoothstep(.15,.55,c)*band;
            gl_FragColor=vec4(col,1.);
        }`
    }));
    const scene=new THREE.Scene();scene.add(quad);
    const cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    const previous=renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(scene,cam);
    renderer.setRenderTarget(previous);
    quad.geometry.dispose();quad.material.dispose();
    return target;
}

export function makeSpace(stage,{rand,touched}){
    const {renderer,world,scene,distant}=stage;
    const sky=bakeNebula(renderer);
    // The backdrop: a gradient around the nucleus plus the nebula in the view direction.
    const backdrop=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
        depthTest:false,depthWrite:false,
        uniforms:{uSky:{value:sky.texture},uInvProj:{value:distant.inverse},uRot:{value:new THREE.Matrix3()},
            uCenter:{value:new THREE.Vector2()},uAspect:{value:1},uFade:{value:1}},
        vertexShader:`varying vec2 vNdc;void main(){vNdc=position.xy;gl_Position=vec4(position.xy,1.,1.);}`,
        fragmentShader:`varying vec2 vNdc;uniform sampler2D uSky;uniform mat4 uInvProj;uniform mat3 uRot;
        uniform vec2 uCenter;uniform float uAspect,uFade;${linear}
        void main(){
            vec4 v=uInvProj*vec4(vNdc,1.,1.);
            vec3 d=transpose(uRot)*normalize(v.xyz/v.w);
            vec2 uv=vec2(atan(d.x,d.z)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.1415927+.5);
            vec2 q=(vNdc-uCenter)*vec2(uAspect,1.)*.5;
            float r=length(q);
            vec3 col=mix(lin(vec3(.031,.082,.216)),lin(vec3(.016,.039,.125)),smoothstep(0.,.55,r));
            col=mix(col,lin(vec3(.004,.008,.031)),smoothstep(.35,1.05,r));
            col+=texture2D(uSky,uv).rgb*(.36+.34*smoothstep(.1,.7,r));
            col*=1.-smoothstep(.55,1.25,length(vNdc*vec2(1.,.92)))*.55;
            gl_FragColor=vec4(col*uFade,1.);
        }`
    }));
    backdrop.name='space.backdrop';
    backdrop.frustumCulled=false;
    backdrop.renderOrder=ORDER.space;
    scene.add(backdrop);

    // Distant stars on a far sphere: most are faint points; a few are brighter
    // and larger, concentrated toward the same tilted band as the nebula.
    // Stars and dust stay where they are while AI Mode implodes on closing,
    // so they project with the camera's frustum before the implosion.
    const shared={uTime:{value:0},uFocal:{value:1},uRatio:{value:1},uFade:{value:1},uDistant:{value:distant.projection}};
    function starField(count){
        const p=new Float32Array(count*3),a=new Float32Array(count*4);
        const axis=new THREE.Vector3(.3,1,.2).normalize();
        for(let i=0;i<count;i++){
            let x,y,z;
            do{
                const u=rand()*2-1,t=rand()*Math.PI*2,s=Math.sqrt(1-u*u);
                x=s*Math.cos(t);y=u;z=s*Math.sin(t);
            }while(Math.abs(x*axis.x+y*axis.y+z*axis.z)>.32&&rand()<.55);
            const R=36+rand()*8;
            p.set([x*R,y*R,z*R],i*3);
            const bright=rand()**6;
            // Temperature from 0 (hot, blue-white) to 1 (cool, amber).
            a.set([bright,rand(),rand()**1.6,rand()*6.283],i*4);
        }
        const g=new THREE.BufferGeometry();
        g.setAttribute('position',new THREE.BufferAttribute(p,3));
        g.setAttribute('aStar',new THREE.BufferAttribute(a,4));
        const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:shared,
            vertexShader:`attribute vec4 aStar;uniform float uTime,uRatio,uFade;uniform mat4 uDistant;varying vec3 vC;varying float vA;${linear}
            void main(){
                vec4 mv=modelViewMatrix*vec4(position,1.);
                gl_Position=uDistant*mv;
                float b=aStar.x,twinkle=.75+.25*sin(uTime*(.6+aStar.y*2.2)+aStar.w);
                gl_PointSize=(1.1+b*3.4)*uRatio;
                vec3 hot=lin(vec3(.72,.84,1.)),mid=lin(vec3(1.,.97,.92)),cool=lin(vec3(1.,.8,.58));
                vC=aStar.z<.5?mix(hot,mid,aStar.z*2.):mix(mid,cool,(aStar.z-.5)*2.);
                vA=(.22+b*.9)*twinkle*uFade;
            }`,
            fragmentShader:`varying vec3 vC;varying float vA;${disc}
            void main(){float k=disc(gl_PointCoord);gl_FragColor=vec4(vC*vA*(k*k+k*.25),1.);}`
        });
        const pts=new THREE.Points(g,m);
        pts.frustumCulled=false;pts.renderOrder=ORDER.space+1;
        return pts;
    }
    // Dust between the camera and the stars, on slow individual orbits.
    function dustField(count){
        const p=new Float32Array(count*3),a=new Float32Array(count*2);
        for(let i=0;i<count;i++){
            const u=rand()*2-1,t=rand()*Math.PI*2,s=Math.sqrt(1-u*u),d=2.8+rand()**.8*9;
            p.set([s*Math.cos(t)*d,u*d*.75,s*Math.sin(t)*d],i*3);
            a.set([.008+rand()*.03,rand()],i*2);
        }
        const g=new THREE.BufferGeometry();
        g.setAttribute('position',new THREE.BufferAttribute(p,3));
        g.setAttribute('aDust',new THREE.BufferAttribute(a,2));
        // Dust also answers touch: the pointer parts it and tap rings push it.
        const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{...shared,...touched},
            vertexShader:`attribute vec2 aDust;uniform float uTime,uFocal,uRatio,uFade;uniform mat4 uDistant;varying float vA;
            ${touch}
            void main(){
                float a=uTime*aDust.x,c=cos(a),s=sin(a);
                vec3 q=vec3(position.x*c-position.z*s,position.y+sin(uTime*.07+aDust.y*9.)*.08,position.x*s+position.z*c);
                vec4 mv=modelViewMatrix*vec4(q,1.);
                float depth=-mv.z;
                // Fade near the camera and far away, so dust never pops.
                vA=smoothstep(2.,4.5,depth)*(1.-smoothstep(16.,22.,depth))*(.18+.5*aDust.y)*uFade;
                // Grains too close to see are dropped before they rasterise:
                // their sprites would grow without bound and cost fill rate.
                if(vA<.004){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}
                gl_Position=uDistant*mv;
                vec3 t=touchAt(screenPx(gl_Position));
                gl_Position=nudge(gl_Position,t.xy);
                vA*=1.+t.z;
                gl_PointSize=clamp((.012+aDust.y*.02)*uFocal/depth*uRatio,1.,6.*uRatio);
            }`,
            fragmentShader:`varying float vA;${disc}${linear}
            void main(){float k=disc(gl_PointCoord);gl_FragColor=vec4(lin(vec3(.75,.89,1.))*k*vA,1.);}`
        });
        const pts=new THREE.Points(g,m);
        pts.frustumCulled=false;pts.renderOrder=ORDER.space+2;
        return pts;
    }
    let stars,dust;
    function build(tier){
        for(const o of [stars,dust])if(o){world.remove(o);o.geometry.dispose();o.material.dispose()}
        const n=COUNTS[tier]||COUNTS.medium;
        stars=starField(n.stars);dust=dustField(n.dust);
        stars.name='space.stars';dust.name='space.dust';
        world.add(stars,dust);
    }
    build(stage.tier);
    const rot=backdrop.material.uniforms.uRot.value;
    return {
        setTier(tier){build(tier)},
        update(view){
            const {cam,W,H}=view;
            rot.setFromMatrix4(world.matrix);
            const u=backdrop.material.uniforms;
            u.uCenter.value.set(cam.coreX/W*2-1,1-cam.coreY/H*2);
            u.uAspect.value=W/H;
            shared.uTime.value=view.t;
            shared.uFocal.value=cam.scale/(cam.implode||1)*cam.zoom*cam.distance;
            shared.uRatio.value=stage.pixelRatio;
        },
        dispose(){sky.dispose()}
    };
}
