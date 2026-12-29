// The hero's WC mark in real 3D, at the heart of the reactor that cosmos.js
// and reactor.js draw around it: the mark extruded with chrome bevels, a white
// W and a cyan C, over the dark disc the flat mark sat on, with a neon glow
// behind it and a light that sweeps across its face. Every few seconds, and
// when the lens is hovered, an energy pulse rings out from the core through
// the reactor's rails, which emblem-rings.mjs draws around it. The mark turns with the rails toward the pointer and
// fades as the visitor scrolls into the work, as the flat mark did.
// script.js calls window.drawEmblem(state) on each frame it draws the sky.
import * as THREE from './vendor/three/three.module.min.js';
import {makeRings} from './emblem-rings.mjs';

const {sin,cos,min,max,PI} = Math, tau = PI*2;
const smooth = (a,b,x) => { x = min(1,max(0,(x-a)/(b-a))); return x*x*(3-2*x); };
const settle = x => { x = min(1,max(0,x)); const c = 1.5; return 1+(c+1)*(x-1)**3+c*(x-1)**2; };
// Camera distance, and one world unit as a share of the reactor's radius on
// screen: the mark, 1.5 units wide, matches the flat one (.49 of the radius).
const DISTANCE = 12;
const UNIT = .33;
// Seconds a sweep takes to cross the mark.
const SWEEP = .9;

// The brand gradient by screen angle: cyan at the upper left, blue, violet at the lower right.
const GLSL = `
vec3 hue(float a){
  float t=(1.-cos(a-2.4))*.5;
  vec3 c1=vec3(.1,.86,1.),c2=vec3(.1,.45,1.),c3=vec3(.55,.3,1.);
  return t<.5?mix(c1,c2,t*2.):mix(c2,c3,(t-.5)*2.);
}
// Light added over the page: premultiplied colour with alpha at its brightest channel.
vec4 light(vec3 c){c=max(c,0.);return vec4(c,min(1.,max(c.r,max(c.g,c.b))));}
`;
// Glows add to whatever lies beneath the canvas. The canvas has no depths: the order of drawing says what is in front.
const glow = {transparent:true, depthTest:false, depthWrite:false, blending:THREE.CustomBlending, blendEquation:THREE.AddEquation,
    blendSrc:THREE.OneFactor, blendDst:THREE.OneFactor, blendSrcAlpha:THREE.OneFactor, blendDstAlpha:THREE.OneFactor};
// Shade laid over the page: premultiplied colour, ordinary coverage.
const shade = {transparent:true, depthTest:false, depthWrite:false, blending:THREE.CustomBlending, blendEquation:THREE.AddEquation,
    blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor, blendSrcAlpha:THREE.OneFactor, blendDstAlpha:THREE.OneMinusSrcAlphaFactor};
const quad = `varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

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

// The mark's neon glow: its outline blurred in canvas, white around the W and
// cyan around the C, on a quad that matches the mark (1.5 units for 148.5 of
// the SVG's units).
const PATHS = {
    w:'M8 42h15l6 38 19-38h12l5.2 39L56 102h-2.31L49 67l-17 35H18Z',
    c:['M53.69 102L78.75 51.88A45 45 0 0 1 154.94 44.92L142.96 53.95A30 30 0 0 0 92.17 58.58L70.46 102Z',
       'M89.44 77.12A30 30 0 0 0 142.96 90.05L154.94 99.08A45 45 0 0 1 80.42 95.16Z']
};
function glowTexture() {
    const k = 3, pad = 60, far = 4000;
    const canvas = document.createElement('canvas');
    canvas.width = 165*k+pad*2; canvas.height = 106*k+pad*2;
    const c = canvas.getContext('2d');
    const dot = new Path2D(); dot.arc(149,72,7.5,0,tau);
    const parts = [[[new Path2D(PATHS.w)],'rgba(215,240,255,.95)'],[[...PATHS.c.map(d => new Path2D(d)),dot],'rgba(0,229,255,1)']];
    // Each shape is drawn far off the canvas; only its shadow lands on it.
    c.shadowOffsetX = far;
    for (const [blur,strength] of [[46,.5],[16,1]]) {
        c.shadowBlur = blur;
        for (const [paths,color] of parts) {
            c.shadowColor = color.replace(/[\d.]+\)$/,m => String(parseFloat(m)*strength)+')');
            c.setTransform(k,0,0,k,pad-far,pad-19*k);
            c.fillStyle = '#fff';
            for (const path of paths) c.fill(path);
        }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.NoColorSpace;
    const s = 1.5/148.5;
    return {texture, width:canvas.width/k*s, height:canvas.height/k*s};
}

export function mount() {
    const html = document.documentElement;
    const canvas = document.createElement('canvas');
    canvas.id = 'emblem';
    canvas.setAttribute('aria-hidden','true');
    canvas.style.opacity = '0';
    document.querySelector('.sky').append(canvas);
    const renderer = new THREE.WebGLRenderer({canvas, alpha:true, antialias:false, depth:false, premultipliedAlpha:true, powerPreference:'high-performance'});
    renderer.setClearColor(0x000000,0);
    // No synchronous link checks: without parallel shader compilation they stall
    // the main thread, which the homepage keeps free (see cosmos.js).
    renderer.debug.checkShaderErrors = false;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30,1,.1,60);
    camera.position.set(0,0,DISTANCE);
    camera.updateMatrixWorld();
    // Only the mark has hard edges. It is drawn by itself, as large as it can get, with its edges smoothed, and that
    // picture is laid over the light behind it. Smoothing the whole canvas cost more than everything drawn on it.
    const cut = new THREE.WebGLRenderTarget(1,1,{samples:4, resolveDepthBuffer:false, minFilter:THREE.NearestFilter, magFilter:THREE.NearestFilter});
    const stage = new THREE.Scene(), lens = camera.clone();
    lens.updateMatrixWorld();
    // Where that picture lies on the canvas, in pixels from the lower left: x, y, width, height.
    const piece = {uMark:{value:cut.texture}, uPlace:{value:new THREE.Vector4()}};

    // The dark disc the flat mark sat on (.portal::after in style.css): solid to
    // .131 of the radius, 93% at .246 and clear at .367, blended as CSS does.
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(2.4,2.4), new THREE.ShaderMaterial({...shade,
        vertexShader:quad,
        fragmentShader:`varying vec2 vP;
            void main(){float d=length(vP)*${UNIT};
            vec4 a=vec4(.0235,.0431,.098,1.),b=vec4(vec3(.0235,.0667,.157)*.93,.93);
            vec4 c=d<.131?a:d<.246?mix(a,b,(d-.131)/.115):mix(b,vec4(0.),min(1.,(d-.246)/.121));
            gl_FragColor=c;}`}));
    disc.renderOrder = -3;
    // A core of light behind the mark that flares as each pulse leaves it.
    const bloom = new THREE.Mesh(new THREE.PlaneGeometry(3,3), new THREE.ShaderMaterial({...glow,
        uniforms:{uFlare:{value:0}},vertexShader:quad,
        fragmentShader:`uniform float uFlare;varying vec2 vP;${GLSL}
            void main(){float d=length(vP);
            vec3 c=(hue(atan(vP.y,vP.x))*exp(-d*3.2)*.4+vec3(.7,.95,1.)*exp(-d*d*9.)*.25)*uFlare;
            gl_FragColor=light(c);}`}));
    bloom.position.z = -.5;
    bloom.renderOrder = -2;
    // Shafts of light turn slowly between the mark and the rings. How bright each is gets worked out at the corners
    // of a fine ring, and only how it fades outward at every pixel: they cover the whole canvas.
    const rays = new THREE.Mesh(new THREE.RingGeometry(1.04,6.5,384,10), new THREE.ShaderMaterial({...glow,
        uniforms:{uTime:{value:0},uFlare:{value:0},uPull:{value:0}},
        vertexShader:`uniform float uTime,uFlare,uPull;varying vec2 vP;varying vec3 vC;${GLSL}
            void main(){vP=position.xy;float a=atan(vP.y,vP.x);
            float n=.5+.5*sin(a*5.+uTime*.11+1.7*sin(a*2.-uTime*.07)),m=.5+.5*sin(a*11.-uTime*.17+2.*sin(a*3.+uTime*.05));
            vC=hue(a)*pow(n*m,2.2)*(.2+.16*uPull+.5*uFlare);
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying vec2 vP;varying vec3 vC;${GLSL}
            void main(){float d=length(vP);gl_FragColor=light(vC*smoothstep(1.05,1.6,d)*exp(-(d-1.05)*1.05));}`}));
    // A thin horizontal streak opens with each pulse.
    const streak = new THREE.Mesh(new THREE.PlaneGeometry(9,.24), new THREE.ShaderMaterial({...glow,
        uniforms:{uFlare:rays.material.uniforms.uFlare},vertexShader:quad,
        fragmentShader:`uniform float uFlare;varying vec2 vP;${GLSL}
            void main(){gl_FragColor=light(vec3(.62,.9,1.)*exp(-abs(vP.y)*60.-abs(vP.x)*.85)*smoothstep(4.5,3.,abs(vP.x))*uFlare*.55);}`}));
    for (const light of [rays,streak]) { light.position.z = -.6; light.renderOrder = -2; }
    scene.add(disc, bloom, rays, streak);

    const rings = makeRings(glow, UNIT, piece);
    scene.add(rings.group);
    const mark = new THREE.Group();
    stage.add(mark);
    const shapes = markShapes();
    const extrude = {depth:.22, bevelEnabled:true, bevelThickness:.035, bevelSize:.02, bevelSegments:6, curveSegments:48};
    const chrome = new THREE.MeshMatcapMaterial({matcap:matcap('#f6faff','#9fb6dc','#0d1830')});
    const glass = new THREE.MeshMatcapMaterial({matcap:matcap('#6ae8ff','#1a8fe6','#06163a')});
    // Three.js would leave the colours of a picture that is not the canvas unencoded.
    chrome.onBeforeCompile = glass.onBeforeCompile = shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <colorspace_fragment>','gl_FragColor=sRGBTransferOETF(gl_FragColor);'); };
    const solid = new THREE.Group();
    solid.add(new THREE.Mesh(new THREE.ExtrudeGeometry(shapes.w,extrude),chrome), new THREE.Mesh(new THREE.ExtrudeGeometry(shapes.c,extrude),glass));
    // Centred in depth; the face lies at depth/2 plus the bevel.
    solid.position.z = -extrude.depth/2;
    mark.add(solid);
    // A band of light that sweeps across the face of the letters.
    const sheen = new THREE.Mesh(new THREE.ShapeGeometry([...shapes.w,...shapes.c],32), new THREE.ShaderMaterial({...glow, depthTest:true,
        uniforms:{uSweep:{value:-9}},vertexShader:quad,
        fragmentShader:`uniform float uSweep;varying vec2 vP;${GLSL}
            void main(){float x=vP.x+vP.y*.5-uSweep;gl_FragColor=light(vec3(.95,1.,1.)*exp(-x*x*260.)*.85);}`}));
    sheen.position.z = extrude.depth/2+extrude.bevelThickness+.005;
    sheen.renderOrder = 2;
    mark.add(sheen);
    const halo = glowTexture();
    const neon = new THREE.Mesh(new THREE.PlaneGeometry(halo.width,halo.height), new THREE.ShaderMaterial({...glow,
        uniforms:{uMap:{value:halo.texture},uLevel:{value:1}},vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`uniform sampler2D uMap;uniform float uLevel;varying vec2 vUv;${GLSL}
            void main(){vec4 t=texture2D(uMap,vUv);gl_FragColor=light(t.rgb*t.a*uLevel);}`}));
    neon.position.set(.0025,0,-.2);
    neon.renderOrder = -1;
    // It turns with the mark, behind it.
    const back = new THREE.Group();
    back.add(neon);
    const card = new THREE.Mesh(new THREE.PlaneGeometry(1,1), new THREE.ShaderMaterial({...shade, uniforms:{...piece, uCanvas:{value:1}},
        vertexShader:`uniform vec4 uPlace;uniform float uCanvas;void main(){gl_Position=vec4((uPlace.xy+(position.xy+.5)*uPlace.zw)/uCanvas*2.-1.,0.,1.);}`,
        fragmentShader:`uniform sampler2D uMark;uniform vec4 uPlace;void main(){gl_FragColor=texture2D(uMark,(gl_FragCoord.xy-uPlace.xy)/uPlace.zw);}`}));
    card.frustumCulled = false;
    scene.add(back, card);
    // The pulse's front, a faint ring; the reactor lights the rails it crosses.
    const pulse = new THREE.Mesh(new THREE.PlaneGeometry(9,9), new THREE.ShaderMaterial({...glow,
        uniforms:{uRadius:{value:0},uWidth:{value:.05},uLevel:{value:0}},vertexShader:quad,
        fragmentShader:`uniform float uRadius,uWidth,uLevel;varying vec2 vP;${GLSL}
            void main(){float d=length(vP),x=(d-uRadius)/uWidth;
            float ring=exp(-x*x)+.3*exp((d-uRadius)*2.)*(1.-smoothstep(-.6,.6,x));
            gl_FragColor=light(mix(hue(atan(vP.y,vP.x)),vec3(.85,.98,1.),.35)*ring*uLevel);}`}));
    pulse.renderOrder = 3;
    scene.add(pulse);

    let pixels = 0, size = 0, ratio = 0, place = '', born = -1, lost = false, shown = -1;
    // The canvas covers only the lens and the pulse's reach, three radii square,
    // at the screen's own density (so the mark is as sharp as the flat one) up to
    // about 1480 device pixels a side. A screen that falls behind gets fewer (`sharp`, script.js), but not so few that
    // the mark looks soft.
    function resize(radius,sharp) {
        const full = min(devicePixelRatio||1, 3, 1480/(radius*3)), r = max(min(full,1.25),full*sharp), p = Math.ceil(radius*3*r);
        if (p === pixels && r === ratio) return;
        pixels = p; ratio = r; size = p/r;
        renderer.setSize(p,p,false);
        canvas.style.width = canvas.style.height = size+'px';
        // Room for the mark at any angle and at its largest, when the visitor leaves (`approach`).
        const unit = radius*UNIT*1.22*r;
        cut.setSize(2*Math.ceil(.9*unit),2*Math.ceil(.68*unit));
        card.material.uniforms.uCanvas.value = p;
    }
    function draw(state, paused) {
        if (lost) return 0;
        // The mark fades as the flat one did, while the reactor carries on.
        const fade = max(0,1-state.journey/.15);
        // Over the static sky (its image already carries the emblem) nothing is drawn.
        if (!state.heroVisible || fade <= 0 || !state.radius || html.classList.contains('static-sky')) {
            if (shown !== 0) { canvas.style.visibility = 'hidden'; shown = 0; }
            return 0;
        }
        resize(state.radius,state.sharp);
        const t = state.time, pull = state.pull || 0;
        if (born < 0) born = paused ? t-10 : t;
        const age = paused ? 10 : t-born;
        const opacity = fade*smooth(0,.6,age);
        if (Math.abs(opacity-shown) > .002) {
            canvas.style.visibility = 'visible';
            canvas.style.opacity = opacity.toFixed(3);
            shown = opacity;
        }
        // The canvas sits on whole device pixels around the lens, so it is never
        // resampled, and the projection centres the mark on the lens exactly; one
        // world unit is a fixed share of the reactor's radius.
        const {cx,cy} = state;
        const x0 = Math.round((cx-size/2)*ratio)/ratio, y0 = Math.round((cy-size/2)*ratio)/ratio;
        if (place !== x0+','+y0) { place = x0+','+y0; canvas.style.transform = `translate(${x0}px,${y0}px)`; }
        const focal = state.radius*UNIT*DISTANCE*(1+.22*state.approach), n = camera.near;
        const left = (x0-cx)*n/focal, bottom = (cy-y0-size)*n/focal, pixel = n/focal/ratio;
        camera.projectionMatrix.makePerspective(left,left+pixels*pixel,bottom+pixels*pixel,bottom,n,camera.far);
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
        // The mark's own picture is a piece of the same view, on the same pixels.
        const {width,height} = cut, x = Math.round((cx-x0)*ratio-width/2), y = Math.round((y0+size-cy)*ratio-height/2);
        piece.uPlace.value.set(x,y,width,height);
        lens.projectionMatrix.makePerspective(left+x*pixel,left+(x+width)*pixel,bottom+(y+height)*pixel,bottom+y*pixel,n,lens.far);
        lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert();
        // Turn with the reactor's rails (reactor.js), swaying a little so the bevels catch the light.
        const sway = paused ? 0 : 1;
        mark.rotation.set(-.26*state.y+sin(t*.37)*.08*sway, -.32*state.x+sin(t*.5)*.22*sway, 0);
        mark.scale.setScalar(.9+.1*settle(age/.9));
        back.rotation.copy(mark.rotation); back.scale.copy(mark.scale);
        const since = state.waveAge ?? 99, level = state.waveLevel || 0;
        const flare = paused ? 0 : Math.exp(-since*3.5)*fade;
        const ignite = Math.exp(-age*2.2);
        bloom.material.uniforms.uFlare.value = min(1.5,flare+ignite+.45*pull);
        bloom.visible = bloom.material.uniforms.uFlare.value > .004;
        const shafts = rays.material.uniforms;
        shafts.uTime.value = t; shafts.uFlare.value = min(1,flare+ignite); shafts.uPull.value = pull;
        streak.visible = shafts.uFlare.value > .004;
        neon.material.uniforms.uLevel.value = (1+.08*sin(t*1.6)*sway)*(1+.6*pull+.9*flare+1.2*ignite);
        const u = pulse.material.uniforms;
        u.uRadius.value = (state.waveRadius||0)/UNIT;
        u.uWidth.value = .035+.05*min(1,since/1.8);
        u.uLevel.value = level*.55;
        pulse.visible = level > .004;
        // A light crosses the face of the mark just after each pulse and again between them.
        const sweep = paused ? -1 : [since-.15,since-3.4].map(x => x/SWEEP).find(x => x >= 0 && x <= 1) ?? -1;
        sheen.material.uniforms.uSweep.value = sweep >= 0 && sweep <= 1 ? -1.3+2.6*sweep : -9;
        sheen.visible = sweep >= 0 && sweep <= 1;
        rings.update(state,ratio);
        renderer.setRenderTarget(cut);
        renderer.render(stage,lens);
        renderer.setRenderTarget(null);
        renderer.render(scene,camera);
        return opacity;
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
        for (const part of [scene,stage]) part.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
        chrome.matcap.dispose(); glass.matcap.dispose(); halo.texture.dispose(); cut.dispose();
        renderer.dispose();
        teardown();
    });
    // Compile before the first visible frame, each program for the picture it draws into, then take over from the flat mark.
    renderer.setRenderTarget(cut);
    const built = [renderer.compileAsync(stage,lens)];
    renderer.setRenderTarget(null);
    built.push(renderer.compileAsync(scene,camera));
    Promise.all(built).catch(() => {}).then(() => {
        if (lost) return;
        window.drawEmblem = draw;
        html.classList.add('emblem');
        window.dispatchEvent(new Event('orbit:emblem'));
    });
}
