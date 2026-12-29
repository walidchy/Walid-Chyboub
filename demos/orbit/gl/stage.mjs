// Orbit's WebGL2 stage. It owns the three.js renderer, the scene graph and the
// post-processing chain, and it reproduces the projection of camera.mjs exactly:
// the world keeps Orbit's axes (x right, y down, z away from the viewer), the
// camera stays on the axis at the camera's distance, and an off-axis frustum
// puts the nucleus at the same screen point as the Canvas 2D renderer. Topic
// tags, hit tests and leader lines therefore agree with both renderers.
import * as THREE from '/js/vendor/three/three.module.min.js';
import {makePost} from './post.mjs';
import {makeProfiler} from './profiler.mjs';

export {THREE};

// Layers draw in this order. The nucleus writes the depth of its far side
// first, so anything behind it is hidden while its interior stays visible.
export const ORDER={space:-10,occluder:0,interior:1,membrane:2,scene:3,front:4};

export async function createStage(canvas,context,{tier}){
    const renderer=new THREE.WebGLRenderer({canvas,context,antialias:false,powerPreference:'high-performance'});
    renderer.setClearColor(0x02050f,1);
    // The scene renders linear into a half-float target; post.mjs tone maps
    // and encodes it. Only the HUD draws straight to the screen, in sRGB.
    renderer.toneMapping=THREE.NoToneMapping;
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    const scene=new THREE.Scene();
    // Everything in Orbit's world coordinates hangs from this group. Its matrix
    // turns world axes into view axes for the current yaw and pitch.
    const world=new THREE.Group();
    world.matrixAutoUpdate=false;
    scene.add(world);
    const camera=new THREE.PerspectiveCamera(30,1,.1,80);
    // Screen-space overlay for HUD lines, in CSS pixels from the top left.
    const hud=new THREE.Scene();
    const hudCamera=new THREE.OrthographicCamera(0,1,0,-1,-1,1);
    // Development timings: ?glprofile exposes them as window.__orbitGL.
    // The scene inspector also works on devices without a GPU timer extension.
    const inspect=new URLSearchParams(location.search).has('glprofile');
    // Asking how a program came out stops the page until the graphics card has
    // answered, for each program again. Only the inspector asks.
    renderer.debug.checkShaderErrors=inspect;
    const post=makePost(renderer);
    post.setTier(tier);
    const profiler=inspect?makeProfiler(renderer):null;
    const layers=[];
    let W=1,H=1,dpr=1;
    // Uniform objects shared by reference, so one write updates every material.
    const shared={uTime:{value:0},uFocal:{value:1},uRatio:{value:1},uDolly:{value:9}};
    // Deep space is projected without the implosion that closes AI Mode.
    const distant={projection:new THREE.Matrix4(),inverse:new THREE.Matrix4()};
    const stage={THREE,renderer,scene,world,camera,hud,post,tier,shared,distant,
        get width(){return W},get height(){return H},get pixelRatio(){return dpr},
        // A layer is {update(view),resize?(stage),setTier?(tier),dispose?()}.
        add(layer){layers.push(layer);return layer},
        resize(width,height,ratio){
            // The same size again would still throw the canvas away and make a new one.
            if(width===W&&height===H&&ratio===dpr)return;
            W=Math.max(1,width);H=Math.max(1,height);dpr=ratio;
            renderer.setDrawingBufferSize(W,H,dpr);
            post.setSize(Math.round(W*dpr),Math.round(H*dpr));
            hudCamera.right=W;hudCamera.bottom=-H;hudCamera.updateProjectionMatrix();
            for(const layer of layers)layer.resize?.(stage);
        },
        setTier(next){
            stage.tier=next;
            post.setTier(next);
            for(const layer of layers)layer.setTier?.(next,stage);
        },
        // Match camera.mjs: x1 = x cos(yaw) - z sin(yaw), z1 = x sin(yaw) + z cos(yaw),
        // y2 = y cos(pitch) - z1 sin(pitch), z2 = y sin(pitch) + z1 cos(pitch);
        // the view takes (x1, -y2, -z2) with the eye at the camera's distance.
        frame(cam){
            const c=cam.cosYaw,s=cam.sinYaw,cp=cam.cosPitch,sp=cam.sinPitch;
            world.matrix.set(
                c,0,-s,0,
                sp*s,-cp,sp*c,0,
                -cp*s,-sp,-cp*c,0,
                0,0,0,1);
            world.matrixWorldNeedsUpdate=true;
            // Parallax moves the eye sideways; the frustum stays centred on
            // the principal point, as camera.mjs projects.
            camera.position.set(cam.ox||0,-(cam.oy||0),cam.distance);
            camera.updateMatrixWorld();
            // Focal length in CSS pixels, with the principal point at the nucleus.
            const f=cam.scale*cam.zoom*cam.distance,n=camera.near;
            const frustum=(m,f)=>m.makePerspective(-cam.cx*n/f,(W-cam.cx)*n/f,cam.cy*n/f,-(H-cam.cy)*n/f,n,camera.far);
            frustum(camera.projectionMatrix,f);
            camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
            frustum(distant.projection,f/(cam.implode||1));
            distant.inverse.copy(distant.projection).invert();
        },
        render(view){
            stage.frame(view.cam);
            shared.uTime.value=view.t;
            shared.uFocal.value=view.cam.scale*view.cam.zoom*view.cam.distance;
            shared.uRatio.value=dpr;
            // Zoom times distance: with depth, gives the 2D renderer's perspective factor.
            shared.uDolly.value=view.cam.zoom*view.cam.distance;
            for(const layer of layers)layer.update?.(view,stage);
            renderer.autoClear=true;
            profiler?.poll();
            profiler?.begin('scene');
            renderer.setRenderTarget(post.sceneTarget);
            renderer.render(scene,camera);
            post.drawn();
            profiler?.end();
            profiler?.begin('post');
            post.render(view.exposure??1);
            profiler?.end();
            if(hud.children.length){
                profiler?.begin('hud');
                renderer.autoClear=false;
                renderer.setRenderTarget(null);
                renderer.render(hud,hudCamera);
                renderer.autoClear=true;
                profiler?.end();
            }
        },
        // Compile every program before the first visible frame. Three.js builds a program for
        // the picture that is chosen at that moment, and would build it again for another.
        async compile(){
            const build=([target,what])=>{
                renderer.setRenderTarget(target);
                const built=renderer.compileAsync(what,camera);
                renderer.setRenderTarget(null);
                return built.catch(()=>{});
            };
            await Promise.all([[post.sceneTarget,scene],[null,hud],...post.passes()].map(build));
        },
        info(){return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,points:renderer.info.render.points,programs:renderer.info.programs?.length||0}},
        dispose(){
            if(inspect&&window.__orbitGL?.stage===stage)delete window.__orbitGL;
            for(const layer of layers)layer.dispose?.();
            layers.length=0;
            scene.traverse(o=>{o.geometry?.dispose?.();for(const m of [o.material].flat())m?.dispose?.()});
            hud.traverse(o=>{o.geometry?.dispose?.();for(const m of [o.material].flat())m?.dispose?.()});
            post.dispose();
            renderer.dispose();
            renderer.forceContextLoss();
        }
    };
    if(inspect)window.__orbitGL={stage,profiler};
    return stage;
}
