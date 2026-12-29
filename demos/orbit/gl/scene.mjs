// Assembles Orbit's WebGL scene from its layers and compiles it before the
// first frame. The layers share Orbit's data: the five regions of its mind.
import {createStage} from './stage.mjs';
import {makeHud} from './hud.mjs';
import {makeSpace} from './space.mjs';
import {makePulse} from './pulse.mjs';
import {makeMind} from './mind.mjs';
import {makePanels} from './windows.mjs';
import {makeBreath} from './breath.mjs';
import {makeRings} from './rings.mjs';
import {makeFireworks} from './fireworks.mjs';
import {makeLinks} from './links.mjs';
import {makeAtmosphere} from './atmosphere.mjs';
import {makeThreads} from './threads.mjs';
import {readPictures} from '../pictures.mjs';
import {makeRipples,touchUniforms} from './ripples.mjs';
import {makePoint} from './point.mjs';
import {ramp} from '../motion.mjs';

export async function createScene(canvas,context,data){
    const stage=await createStage(canvas,context,{tier:data.tier||'medium'});
    // Seeded, so every visit and every test sees the same sky.
    let seed=7919;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    // Uniforms every layer reads: the clock, the focal length and the pixel ratio.
    const shared=stage.shared;
    // The pointer and taps, shared by the dust, the neurons and the rings.
    const touched=touchUniforms();
    // The breath updates first: the layers after it read view.breath.
    stage.add(makeBreath());
    stage.add(makeSpace(stage,{rand,touched}));
    // One network of threads: the core and the five topics are wound from it, and what
    // Orbit talks about is drawn with it.
    await Promise.all([readPictures(),document.fonts.load('600 150px "Space Grotesk"').catch(()=>{})]);
    const pulse=stage.add(makePulse(stage,{shared,regions:data.regions}));
    const net=stage.add(makeThreads(stage,{pulse,regions:data.regions}));
    const mind=stage.add(await makeMind(stage,{pulse,net,tones:data.tones}));
    const links=makeLinks(stage,{pulse,root:mind.root});
    stage.add(makeRings(stage,{pulse,root:mind.root}));
    stage.add(makeFireworks(stage,{pulse,root:mind.root}));
    stage.add(makeAtmosphere(stage,{shared}));
    // The projects' windows circle the core while Projects is open.
    const windows=makePanels({projects:data.projects||[],tone:data.tones[0],U:pulse.uniforms,parent:mind.root});
    stage.add({
        update(view){
            windows.open(view.first>0&&view.selected>=0&&mind.form===view.selected&&!view.leaving);
            windows.update(view,stage.camera,mind.root);
            // Topics, windows and labels all hang on links from the core.
            let n=0;
            // A topic's link ends on the shell of its field.
            data.regions.forEach((_,i)=>{
                if(net.out[i]<.01)return;
                const at=net.place(i,mind.root),far=at.length();
                links.tie(n++,at.multiplyScalar(Math.max(.01,1-net.radius(i)/pulse.size/far)),net.out[i],view.flare[i],i);
            });
            // A window opens once the light on its link has reached it.
            for(const item of windows.items)if(item.show>.01)links.tie(n++,item.tail,ramp(0,.34,item.show),item.fresh,item.i*1.3);
            for(const mark of mind.anchors)if(mark.grow>.01)links.tie(n++,mark.at,mark.grow,mark.heat,mark.i*1.3);
            links.rest(n);links.update();
        },
        setTier:links.setTier,
        dispose:windows.dispose
    });
    stage.mind=mind;stage.windows=windows;
    stage.add(makeRipples(stage,{shared,touched}));
    stage.add(makeHud(stage,data));
    stage.add(makePoint(stage));
    stage.resize(canvas.clientWidth||1,canvas.clientHeight||1,data.ratio||1);
    await stage.compile();
    return stage;
}
