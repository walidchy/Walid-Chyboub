// The hero emblem in real 3D: the WC mark extruded in chrome and cyan glass,
// floating before a dark glass core whose rim is lit from cyan at the upper left
// to violet at the lower right; machined orbit rings that pass in front of and
// behind the core, each carrying a glint; and a disc of particles on Keplerian
// orbits. It turns toward the pointer, quickens while the lens is hovered and
// dives away as the visitor scrolls into the work. script.js calls
// window.drawEmblem(state) on each frame it draws the sky.
import * as THREE from './vendor/three/three.module.min.js';

const {sin,cos,min,max,PI,sqrt,random} = Math, tau = PI*2;
const smooth = (a,b,x) => { x = min(1,max(0,(x-a)/(b-a))); return x*x*(3-2*x); };
const settle = x => { x = min(1,max(0,x)); const c = 1.5; return 1+(c+1)*(x-1)**3+c*(x-1)**2; };
// Camera distance; the scale on screen comes from the sky's reactor radius.
const DISTANCE = 12;
const UNIT = .46;

// The brand gradient by screen angle: cyan at the upper left, blue, violet at the lower right.
const GLSL = `
vec3 hue(float a){
  float t=(1.-cos(a-2.4))*.5;
  vec3 c1=vec3(.1,.86,1.),c2=vec3(.1,.45,1.),c3=vec3(.55,.3,1.);
  return t<.5?mix(c1,c2,t*2.):mix(c2,c3,(t-.5)*2.);
}
// Light added over the page: premultiplied colour with alpha at its brightest channel.
vec4 light(vec3 c){c=max(c,0.);return vec4(c,min(1.,max(c.r,max(c.g,c.b))));}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}
`;
// Glows add to whatever lies beneath the canvas; nothing writes depth.
const glow = {transparent:true, depthWrite:false, blending:THREE.CustomBlending, blendEquation:THREE.AddEquation,
    blendSrc:THREE.OneFactor, blendDst:THREE.OneFactor, blendSrcAlpha:THREE.OneFactor, blendDstAlpha:THREE.OneFactor};

// The WC mark from brand/wc.svg (viewBox 0 19 165 106), centred, 1.5 units wide, y up.
function markShapes() {
    const s = 1.5/148.5, ox = 82.25, oy = 72;
    const P = (x,y) => [(x-ox)*s, -(y-oy)*s];
    const C = P(119,72);
    const angle = (x,y) => { const [px,py] = P(x,y); return Math.atan2(py-C[1],px-C[0]); };
    const poly = points => { const shape = new THREE.Shape(); points.forEach(([x,y],i) => i ? shape.lineTo(...P(x,y)) : shape.moveTo(...P(x,y))); return shape; };
    const w = poly([[8,42],[23,42],[29,80],[48,42],[60,42],[65.2,81],[56,102],[53.69,102],[49,67],[32,102],[18,102]]);
    const upper = new THREE.Shape();
    upper.moveTo(...P(53.69,102));
    upper.lineTo(...P(78.75,51.88));
    upper.absarc(C[0],C[1],45*s,angle(78.75,51.88),angle(154.94,44.92),true);
    upper.lineTo(...P(142.96,53.95));
    upper.absarc(C[0],C[1],30*s,angle(142.96,53.95),angle(92.17,58.58),false);
    upper.lineTo(...P(70.46,102));
    const lower = new THREE.Shape();
    lower.moveTo(...P(89.44,77.12));
    lower.absarc(C[0],C[1],30*s,angle(89.44,77.12),angle(142.96,90.05),false);
    lower.lineTo(...P(154.94,99.08));
    lower.absarc(C[0],C[1],45*s,angle(154.94,99.08),angle(80.42,95.16),true);
    const dot = new THREE.Shape();
    const [dx,dy] = P(149,72);
    dot.absarc(dx,dy,7.5*s,0,tau,false);
    return {w:[w], c:[upper,lower,dot]};
}

// Pre-lit spheres the mark samples by its normal (matcaps): its face looks at
// the centre, white for the W and cyan for the C, and its bevels at the rim,
// where chrome highlights, the brand gradient and a dark edge are painted.
function matcap(face, mid, edge) {
    const size = 256, h = size/2, canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const c = canvas.getContext('2d');
    c.fillStyle = edge;
    c.fillRect(0,0,size,size);
    const body = c.createRadialGradient(h*.92,h*.88,0,h,h,h);
    body.addColorStop(0,face);body.addColorStop(.5,face);body.addColorStop(.78,mid);body.addColorStop(1,edge);
    c.fillStyle = body;
    c.beginPath();c.arc(h,h,h,0,Math.PI*2);c.fill();
    c.globalCompositeOperation = 'lighter';
    for (const [x,y,r,color] of [[.3,.26,.34,'rgba(255,255,255,.95)'],[.86,.5,.2,'rgba(0,229,255,.55)'],[.62,.88,.26,'rgba(146,92,255,.5)']]) {
        const g = c.createRadialGradient(x*size,y*size,0,x*size,y*size,r*size);
        g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');
        c.fillStyle = g;c.fillRect(0,0,size,size);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

function core() {
    return new THREE.Mesh(new THREE.SphereGeometry(1,96,64), new THREE.ShaderMaterial({
        uniforms:{uTime:{value:0},uPull:{value:0}},
        vertexShader:`varying vec3 vN,vV,vL;
            void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);vL=position;gl_Position=projectionMatrix*mv;}`,
        fragmentShader:`uniform float uTime,uPull;varying vec3 vN,vV,vL;${GLSL}
            void main(){
                vec3 n=normalize(vN),v=normalize(vV);
                float facing=max(dot(n,v),0.),fres=pow(1.-facing,2.6);
                vec3 tint=hue(atan(n.y,n.x));
                // Deep glass with a nebula turning inside it, lit from the mark in front.
                float a=uTime*.06;vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*vL.xy*1.7;
                float swirl=fbm(q+vec2(fbm(q*1.3+uTime*.05)*1.6,0.));
                vec3 inner=mix(vec3(.03,.16,.42),vec3(.22,.08,.42),smoothstep(-.7,.8,vL.x-vL.y));
                vec3 c=vec3(.006,.014,.04)+inner*swirl*swirl*facing*.95;
                c+=vec3(.05,.42,.75)*exp(-dot(vL.xy,vL.xy)*2.6)*facing*(.34+.2*uPull);
                // The rim, and a white edge where the glass turns away.
                c+=tint*fres*(1.35+.8*uPull)+vec3(.85,.97,1.)*pow(fres,7.)*.7;
                vec3 l=normalize(vec3(-.55,.7,.55));
                c+=vec3(.85,.96,1.)*pow(max(dot(reflect(-l,n),v),0.),70.)*.6;
                gl_FragColor=vec4(c,1.);
            }`
    }));
}

// Ring styles: 0 machined band with an etched index, 1 dashed hairline, 2 segmented band.
function ring(inner, outer, style, seed, ticks = 96) {
    const material = new THREE.ShaderMaterial({...glow, side:THREE.DoubleSide,
        uniforms:{uInner:{value:inner},uOuter:{value:outer},uStyle:{value:style},uTicks:{value:ticks},uSpin:{value:0},uGlint:{value:seed*6.},uLevel:{value:1},uPull:{value:0}},
        vertexShader:`varying vec2 vP,vS;
            void main(){vP=position.xy;vec4 mv=modelViewMatrix*vec4(position,1.);
            vS=mv.xy-(modelViewMatrix*vec4(0.,0.,0.,1.)).xy;gl_Position=projectionMatrix*mv;}`,
        fragmentShader:`uniform float uInner,uOuter,uStyle,uTicks,uSpin,uGlint,uLevel,uPull;varying vec2 vP,vS;${GLSL}
            float band(float r,float at,float width,float px){return 1.-smoothstep(width*.5,width*.5+px*1.2,abs(r-at));}
            void main(){
                float r=length(vP),a=atan(vP.y,vP.x),s=a+uSpin,px=fwidth(r);
                float w=uOuter-uInner,x=(r-uInner)/w,k=0.;
                if(uStyle<.5){
                    k=band(r,uInner,px*1.2,px)+band(r,uOuter,px*1.2,px)*.8;
                    float ticks=step(.55,fract(s*uTicks/6.2831853))*step(.3,x)*step(x,.62);
                    float gaps=step(.08,fract(s*3./6.2831853));
                    k+=ticks*gaps*.75+band(r,uInner+w*.82,w*.08,px)*.45*step(.5,fract(s*12./6.2831853+.25));
                }else if(uStyle<1.5){
                    k=band(r,(uInner+uOuter)*.5,px*1.3,px)*(.35+.65*step(.42,fract(s*30./6.2831853)));
                }else{
                    float seg=step(.14,fract(s*8./6.2831853));
                    k=seg*smoothstep(0.,.25,x)*(1.-smoothstep(.75,1.,x))*.42+band(r,uInner,px,px)*.6;
                    k+=step(.7,fract(s*180./6.2831853))*step(.75,x)*.5;
                }
                float d=abs(mod(a-uGlint+3.1415927,6.2831853)-3.1415927);
                float glint=exp(-d*d*70.);
                vec3 c=hue(atan(vS.y,vS.x))*k*uLevel*(1.+.7*uPull)+vec3(.85,.98,1.)*glint*k*2.2*uLevel;
                gl_FragColor=light(c*1.15);
            }`
    });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 384, 1), material);
    mesh.renderOrder = 2;
    return mesh;
}

function disc(count) {
    const orbit = new Float32Array(count*4);
    for (let i=0;i<count;i++) {
        const r = 1.18+1.35*random()**1.7;
        orbit.set([r, random()*tau, .012+.022*random()**3, random()], i*4);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count*3),3));
    geometry.setAttribute('aOrbit', new THREE.BufferAttribute(orbit,4));
    const material = new THREE.ShaderMaterial({...glow,
        uniforms:{uTime:{value:0},uFlow:{value:0},uFocal:{value:1},uRatio:{value:1},uLevel:{value:1}},
        vertexShader:`attribute vec4 aOrbit;uniform float uTime,uFlow,uFocal,uRatio,uLevel;varying vec3 vC;varying float vA;${GLSL}
            void main(){
                float r=aOrbit.x,a=aOrbit.y+uFlow*pow(r,-1.5)*1.7;
                vec3 p=vec3(cos(a)*r,sin(a)*r,(aOrbit.w-.5)*.07*r);
                vec4 mv=modelViewMatrix*vec4(p,1.);
                gl_Position=projectionMatrix*mv;
                gl_PointSize=max(1.,aOrbit.z*uFocal/-mv.z*uRatio);
                vec2 s=mv.xy-(modelViewMatrix*vec4(0.,0.,0.,1.)).xy;
                vC=mix(hue(atan(s.y,s.x)),vec3(.85,.97,1.),step(.93,aOrbit.w));
                vA=(.3+1.1*(1.-smoothstep(1.2,2.5,r)))*uLevel*(.65+.35*sin(uTime*2.3+aOrbit.w*60.));
            }`,
        fragmentShader:`varying vec3 vC;varying float vA;${GLSL}
            void main(){float d=length(gl_PointCoord-.5)*2.,k=max(0.,1.-d);gl_FragColor=light(vC*vA*(k*k+k*.15));}`
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = 1;
    return points;
}

// Sparks in a shell around the core, drifting slowly and twinkling.
function shell(count) {
    const seed = new Float32Array(count*4);
    for (let i=0;i<count;i++) {
        const u = random()*2-1, a = random()*tau, r = 1.08+.75*random()**2, q = sqrt(1-u*u);
        seed.set([q*cos(a)*r, u*r, q*sin(a)*r, random()], i*4);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count*3),3));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seed,4));
    const material = new THREE.ShaderMaterial({...glow,
        uniforms:{uTime:{value:0},uFlow:{value:0},uFocal:{value:1},uRatio:{value:1},uLevel:{value:1}},
        vertexShader:`attribute vec4 aSeed;uniform float uTime,uFlow,uFocal,uRatio,uLevel;varying vec3 vC;varying float vA;${GLSL}
            void main(){
                float a=uFlow*(.05+.05*aSeed.w),c=cos(a),s=sin(a);
                vec3 p=vec3(aSeed.x*c-aSeed.z*s,aSeed.y,aSeed.x*s+aSeed.z*c);
                vec4 mv=modelViewMatrix*vec4(p,1.);
                gl_Position=projectionMatrix*mv;
                gl_PointSize=max(1.,(.008+.018*fract(aSeed.w*7.))*uFocal/-mv.z*uRatio);
                vec2 v=mv.xy-(modelViewMatrix*vec4(0.,0.,0.,1.)).xy;
                vC=mix(hue(atan(v.y,v.x)),vec3(.9,.98,1.),step(.85,aSeed.w));
                float tw=pow(.5+.5*sin(uTime*(1.3+aSeed.w*2.)+aSeed.w*90.),3.);
                vA=(.25+.9*tw)*(1.-smoothstep(1.2,1.85,length(p)))*uLevel;
            }`,
        fragmentShader:`varying vec3 vC;varying float vA;${GLSL}
            void main(){float d=length(gl_PointCoord-.5)*2.,k=max(0.,1.-d);gl_FragColor=light(vC*vA*k*k);}`
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = 1;
    return points;
}

// A soft halo behind the core and a faint anamorphic streak through it, facing the camera.
function sprite(width, height, shader, order, depthTest) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width,height), new THREE.ShaderMaterial({...glow, depthTest,
        uniforms:{uLevel:{value:1},uPull:{value:0},uTime:{value:0}},
        vertexShader:`varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`uniform float uLevel,uPull,uTime;varying vec2 vP;${GLSL}void main(){${shader}}`
    }));
    mesh.renderOrder = order;
    return mesh;
}

export function mount() {
    const html = document.documentElement;
    const canvas = document.createElement('canvas');
    canvas.id = 'emblem';
    canvas.setAttribute('aria-hidden','true');
    canvas.style.opacity = '0';
    document.querySelector('.sky').append(canvas);
    const renderer = new THREE.WebGLRenderer({canvas, alpha:true, antialias:true, premultipliedAlpha:true, powerPreference:'high-performance'});
    renderer.setClearColor(0x000000,0);
    // No synchronous link checks: without parallel shader compilation they stall
    // the main thread, which the homepage keeps free (see cosmos.js).
    renderer.debug.checkShaderErrors = false;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30,1,.1,60);
    camera.position.set(0,0,DISTANCE);
    camera.updateMatrixWorld();

    // Behind everything, the halo; in front, the streak.
    const halo = sprite(7,7,`float d=length(vP);vec3 c=hue(atan(vP.y,vP.x))*exp(-max(d-1.,0.)*2.2)*smoothstep(3.5,1.6,d)*smoothstep(.92,1.04,d)*.22*(1.+.8*uPull);
        gl_FragColor=light(c*uLevel);`,0,true);
    const streak = sprite(9,.5,`float y=abs(vP.y),x=abs(vP.x);vec3 c=vec3(.45,.85,1.)*exp(-y*y*900.)*exp(-x*.9)*(.1+.2*uPull+.03*sin(uTime*1.7));
        gl_FragColor=light(c*uLevel);`,5,false);
    scene.add(halo, streak);

    const mark = new THREE.Group();
    scene.add(mark);
    const sphere = core();
    sphere.renderOrder = -1;
    mark.add(sphere);

    const shapes = markShapes();
    const extrude = {depth:.11, bevelEnabled:true, bevelThickness:.026, bevelSize:.016, bevelSegments:5, curveSegments:48};
    const chrome = new THREE.MeshMatcapMaterial({matcap:matcap('#f6faff','#9fb6dc','#0d1830')});
    const glass = new THREE.MeshMatcapMaterial({matcap:matcap('#6ae8ff','#1a8fe6','#06163a')});
    const logo = new THREE.Group();
    logo.add(new THREE.Mesh(new THREE.ExtrudeGeometry(shapes.w,extrude),chrome), new THREE.Mesh(new THREE.ExtrudeGeometry(shapes.c,extrude),glass));
    logo.position.z = 1.08;
    mark.add(logo);

    // Three machined rings at different inclinations, and the particle disc in the first one's plane.
    const phone = innerWidth < 800;
    const tilts = [[1.2,0,-.32],[1.02,.5,.42],[1.34,-.18,.14],[1.12,.3,-.62]];
    const rings = [ring(1.36,1.46,0,.1), ring(1.74,1.78,1,.5), ring(2.3,2.4,2,.8), ring(2.62,2.66,1,.3)];
    const planes = rings.map((r,i) => {
        const plane = new THREE.Group();
        plane.rotation.set(...tilts[i]);
        plane.add(r);
        mark.add(plane);
        return plane;
    });
    const particles = disc(phone ? 1500 : 3800);
    planes[0].add(particles);
    // A machined bezel that frames the core, facing the visitor, and sparks around it.
    const bezel = [ring(1.1,1.17,0,.2,180), ring(1.2,1.25,2,.65), ring(1.29,1.31,1,.9)];
    const bezelSpeeds = [-.05,.035,-.02];
    for (const b of bezel) mark.add(b);
    const sparks = shell(phone ? 500 : 1300);
    mark.add(sparks);

    let W = 0, H = 0, ratio = 0, born = -1, flow = 0, last = -1, lost = false, shown = -1;
    const speeds = [.11,-.07,.045,-.03];
    function resize(width, height) {
        const r = min(devicePixelRatio||1, 1.5);
        if (width === W && height === H && r === ratio) return;
        W = width; H = height; ratio = r;
        renderer.setPixelRatio(ratio);
        renderer.setSize(W,H,false);
    }
    function draw(state, paused) {
        if (lost) return;
        const fade = 1-smooth(.1,.3,state.journey);
        // Over the static sky (its image already carries the emblem) nothing is drawn.
        if (!state.heroVisible || fade <= 0 || html.classList.contains('static-sky')) {
            if (shown !== 0) { canvas.style.visibility = 'hidden'; shown = 0; }
            return;
        }
        resize(state.width, state.height);
        const t = state.time;
        if (born < 0) born = paused ? t-10 : t;
        // The entrance: rings unfold one after another and the mark settles forward.
        const age = paused ? 10 : t-born;
        const dt = last < 0 ? 0 : max(0,min(.1,t-last));
        last = t;
        const pull = state.pull || 0;
        flow += dt*(1+1.6*pull);
        const opacity = fade*smooth(0,.9,age);
        if (Math.abs(opacity-shown) > .002) {
            canvas.style.visibility = 'visible';
            canvas.style.opacity = opacity.toFixed(3);
            shown = opacity;
        }
        // One world unit is a fixed share of the reactor's radius, centred on the lens.
        const focal = state.radius*UNIT*DISTANCE, n = camera.near;
        const {cx,cy} = state;
        camera.projectionMatrix.makePerspective(-cx*n/focal,(W-cx)*n/focal,cy*n/focal,-(H-cy)*n/focal,n,camera.far);
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
        const dive = smooth(0,.3,state.journey);
        mark.scale.setScalar(1+2.2*dive*dive);
        mark.rotation.set(-state.y*.3+sin(t*.29)*.05, state.x*.42+sin(t*.23)*.09, 0);
        logo.position.set(0, sin(t*.9)*.018, .62+.46*settle(age/1.3));
        logo.rotation.set(sin(t*.41)*.05, sin(t*.53)*.14, 0);
        logo.scale.setScalar(.72+.28*settle((age-.1)/1.2));
        planes.forEach((plane,i) => {
            plane.scale.setScalar(max(.001,settle((age-.15-.14*i)/1.1)));
            const u = rings[i].material.uniforms;
            u.uSpin.value += dt*speeds[i]*(1+2.2*pull)*tau*.25;
            u.uGlint.value += dt*(.5+.18*i)*(1+1.5*pull);
            u.uPull.value = pull;
        });
        bezel.forEach((b,i) => {
            b.scale.setScalar(max(.001,settle((age-.05*i)/.9)));
            const u = b.material.uniforms;
            u.uSpin.value += dt*bezelSpeeds[i]*(1+2*pull)*tau*.25;
            u.uGlint.value -= dt*(.4+.2*i)*(1+1.5*pull);
            u.uPull.value = pull;
        });
        const k = sparks.material.uniforms;
        k.uTime.value = t; k.uFlow.value = flow; k.uFocal.value = focal; k.uRatio.value = ratio; k.uLevel.value = smooth(.4,1.8,age);
        sphere.material.uniforms.uTime.value = t;
        sphere.material.uniforms.uPull.value = pull;
        const p = particles.material.uniforms;
        p.uTime.value = t; p.uFlow.value = flow; p.uFocal.value = focal; p.uRatio.value = ratio;
        p.uLevel.value = smooth(.3,1.6,age);
        for (const s of [halo, streak]) {
            const u = s.material.uniforms;
            u.uPull.value = pull; u.uTime.value = t; u.uLevel.value = smooth(.2,1.2,age);
            s.scale.setScalar(mark.scale.x);
        }
        renderer.render(scene,camera);
    }
    function teardown() {
        lost = true;
        delete window.drawEmblem;
        html.classList.remove('emblem');
        canvas.remove();
        window.dispatchEvent(new Event('orbit:emblem'));
    }
    canvas.addEventListener('webglcontextlost', teardown, {once:true});
    window.addEventListener('pagehide', event => {
        if (event.persisted || lost) return;
        scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
        chrome.matcap.dispose(); glass.matcap.dispose();
        renderer.dispose();
        teardown();
    });
    // Compile before the first visible frame, then take over from the flat emblem.
    renderer.compileAsync(scene,camera).catch(() => {}).then(() => {
        if (lost) return;
        window.drawEmblem = draw;
        html.classList.add('emblem');
        window.dispatchEvent(new Event('orbit:emblem'));
    });
}
