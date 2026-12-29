// The workshop's stage: light, camera, reflections and the frame. It draws on a
// clear canvas, so the page's stars show behind it.
import * as THREE from '../vendor/three/three.module.min.js';
import {island} from './island.mjs';
import {desk} from './desk.mjs';
import {developer} from './dev.mjs';
const {sin,cos,min,max,PI} = Math;
export const VIEW = {turn:.43,tilt:.33,distance:15.4};
const TARGET = new THREE.Vector3(.02,.4,0);
// The flag's ripple grows away from the pole.
function ripple(geometry,t) {
    const {position} = geometry.attributes;
    for (let i=0;i<position.count;i++) { const x = position.getX(i); position.setZ(i,sin(x*11-t*3.4+position.getY(i)*2)*.05*x/.62); }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
}

// Soft panels around a dark room: what the visor, the tiles and the teapot reflect.
function reflections(renderer) {
    const room = new THREE.Scene(), panel = (color,power,size,at) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(...size),new THREE.MeshBasicMaterial({color:new THREE.Color(color).multiplyScalar(power),side:THREE.DoubleSide}));
        m.position.set(...at); m.lookAt(0,0,0); room.add(m);
    };
    room.background = new THREE.Color('#0c1230');
    panel('#dfe8ff',5.5,[7,5],[-6,7,4]);
    panel('#54e6ff',3.6,[3,8],[8,2.5,1]);
    panel('#9a6dff',3.4,[9,3],[-3,2,-8]);
    panel('#ffb27a',2.2,[3,2],[4,-1.5,7]);
    panel('#22306e',1.4,[16,16],[0,-8,0]);
    const pmrem = new THREE.PMREMGenerator(renderer), map = pmrem.fromScene(room,.035).texture;
    pmrem.dispose();
    room.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    return map;
}

// It is built in parts, so that the page can move and answer between them.
const pause = () => new Promise(resolve => setTimeout(resolve));

export async function createWorkshop(canvas,{pictures,shadows=2048,tiles=2048}) {
    const renderer = new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
    // What asks the graphics card for an answer waits for all it was given before: ask now, while that is nothing.
    const sharpest = renderer.capabilities.getMaxAnisotropy();
    renderer.debug.checkShaderErrors = false;
    renderer.setClearColor(0,0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(21,1.25,1,40);
    scene.environment = reflections(renderer);
    scene.environmentIntensity = .62;
    await pause();
    const matte = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78});
    const gloss = new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.32,clearcoat:.6,clearcoatRoughness:.2});
    const metal = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.24,metalness:.95,envMapIntensity:1.5});
    const glazed = new THREE.MeshPhysicalMaterial({roughness:.42,clearcoat:.85,clearcoatRoughness:.16});

    const world = new THREE.Group(), land = await island({matte,glazed,metal},tiles,pause);
    await pause();
    const work = desk({matte,gloss,metal});
    await pause();
    const dev = developer({matte,gloss,metal});
    await pause();
    dev.root.position.set(-.62,0,1);
    world.add(land.root,work.root,dev.root);
    scene.add(world,land.moon);

    const key = new THREE.DirectionalLight('#eaf0ff',2.9);
    key.position.set(-4.2,7.5,4.6); key.castShadow = true;
    key.shadow.mapSize.set(shadows,shadows); key.shadow.radius = 5; key.shadow.bias = -.0004; key.shadow.normalBias = .025;
    Object.assign(key.shadow.camera,{left:-3.4,right:3.4,top:3.6,bottom:-3.4,near:2,far:16});
    const rim = new THREE.DirectionalLight('#7d8bff',2.1), edge = new THREE.DirectionalLight('#38dcff',1.2);
    rim.position.set(3.5,3,-6); edge.position.set(6,1.2,2.5);
    // The monitors light the desk and whoever sits at it.
    const screens = new THREE.PointLight('#7fd4ff',3.2,3.6,1.6);
    screens.position.set(0,1.62,.12);
    world.add(key,key.target,rim,edge,screens,new THREE.HemisphereLight('#a9b8ff','#2b2058',.62));

    const loader = new THREE.TextureLoader(), maps = pictures.map(() => null);
    let active = 0;
    const show = () => work.screens.forEach((screen,i) => {
        const map = maps[(active+i)%maps.length];
        if (map && screen.material.map !== map) { screen.material.map = map; screen.material.color.set('#fff'); screen.material.needsUpdate = true; }
    });
    const ready = Promise.all(pictures.map(async (src,i) => {
        const map = await loader.loadAsync(src);
        map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = sharpest;
        map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter;
        maps[i] = map; show();
    }));

    let stirred = -9, shaded = -9;
    const state = {time:.4,turn:1,greet:1,yaw:0,pitch:0,look:[0,0],blink:0};
    function aim() {
        const a = VIEW.turn+state.yaw, b = min(1.25,max(-.12,VIEW.tilt+state.pitch));
        camera.position.set(sin(a)*cos(b),sin(b),cos(a)*cos(b)).multiplyScalar(VIEW.distance).add(TARGET);
        camera.lookAt(TARGET);
    }
    const tone = new THREE.Color();
    function render() {
        const t = state.time;
        dev.pose(state);
        world.position.y = sin(t*.7)*.035;
        world.rotation.set(sin(t*.43)*.006,0,cos(t*.51)*.006);
        land.crown.rotation.set(sin(t*.8)*.025,sin(t*.37)*.03,cos(t*.66)*.03);
        const cross = max(0,1-(t-stirred)/2.4);
        work.tail.rotation.y = sin(t*1.1)*.16+sin(t*13)*.3*cross;
        ripple(land.cloth.geometry,t);
        const orbit = 5.62-t*.09;
        land.moon.position.set(cos(orbit)*3.05,2.55+sin(orbit*2)*.16,sin(orbit)*3.05); land.moon.rotation.y = t*.12;
        work.cat.scale.y = 1.08+sin(t*1.5)*.018;
        work.lamp.intensity = 2.5+sin(t*7.3)*.1+sin(t*3.1)*.14;
        for (const puff of work.steam) {
            const p = (t*.22+puff.userData.phase)%1;
            puff.position.set(puff.userData.x+sin(p*5+puff.userData.phase*9)*.025,.15+p*.34,puff.userData.z);
            puff.scale.setScalar(.05+p*.13); puff.material.opacity = sin(PI*p)*.5;
        }
        work.lights.userData.tones.forEach((c,i) => work.lights.setColorAt(i,tone.copy(c).multiplyScalar(sin(t*(1.3+i%5*1.1)+i*2.4) > -.35 ? 1 : .16)));
        work.lights.instanceColor.needsUpdate = true;
        // The shadows follow thirty times a second: nothing here moves so fast that it would show.
        if (Math.abs(t-shaded) > .03) { shaded = t; renderer.shadowMap.needsUpdate = true; }
        aim();
        renderer.render(scene,camera);
    }
    const ray = new THREE.Raycaster(), spot = new THREE.Vector2(), bubble = new THREE.Vector3();
    return {
        ready, state, render, camera,
        size(width,height,ratio) { renderer.setDrawingBufferSize(width,height,ratio); camera.aspect = width/height; camera.updateProjectionMatrix(); },
        select(i) { active = i; show(); },
        // What lies under a point of the canvas, given from -1 to 1: a screen's project, 'dev', 'cat' or nothing.
        pick(x,y) {
            ray.setFromCamera(spot.set(x,y),camera);
            const hit = ray.intersectObjects([...work.screens,dev.body,work.cat],true)[0]?.object;
            if (!hit) return null;
            if (work.screens.includes(hit)) return (active+hit.userData.place)%maps.length;
            for (let o=hit;o;o=o.parent) { if (o === dev.body) return 'dev'; if (o === work.cat) return 'cat'; }
            return null;
        },
        // Where a speech bubble points, as shares of the canvas.
        above(who) {
            const cat = who === 'cat'; bubble.set(cat ? .2 : 0,cat ? .3 : .78,cat ? .07 : 0);
            (cat ? work.cat : dev.head).localToWorld(bubble).project(camera);
            return [bubble.x*.5+.5,.5-bubble.y*.5];
        },
        // The cat's tail lashes when it is poked.
        stir() { stirred = state.time; },
        async compile() { aim(); await renderer.compileAsync(scene,camera); },
        dispose() {
            scene.traverse(o => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.bumpMap?.dispose(); m.dispose(); } });
            maps.forEach(m => m?.dispose()); scene.environment.dispose(); renderer.dispose(); renderer.forceContextLoss();
        }
    };
}
