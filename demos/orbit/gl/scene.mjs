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
import {makeAtmosphere} from './atmosphere.mjs';
import {makeThreads} from './threads.mjs';
import {makeRipples,touchUniforms} from './ripples.mjs';
import {makePoint} from './point.mjs';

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
    // One network of threads: the core and the five topics are wound from it.
    const pulse=stage.add(makePulse(stage,{shared,regions:data.regions,tones:data.tones}));
    const net=stage.add(makeThreads(stage,{pulse,regions:data.regions}));
    // The core pictures what Orbit talks about inside it.
    const mind=stage.add(await makeMind(stage,{pulse,threads:net.threads,tones:data.tones,details:data.details,dreams:data.dreams}));
    stage.add(makeRings(stage,{pulse,root:mind.root}));
    stage.add(makeAtmosphere(stage,{shared}));
    // The projects' windows circle the core while Projects is open.
    const windows=makePanels({projects:data.projects||[],tone:data.tones[0],U:pulse.uniforms,parent:mind.root});
    document.fonts.load('600 60px "Space Grotesk"').then(windows.draw,windows.draw);
    stage.add({
        update(view){
            windows.open(view.selected===0&&mind.form===0&&!view.leaving);
            windows.update(view.dt,stage.camera,mind.root,view.paused||view.calm);
        },
        dispose:windows.dispose
    });
    stage.mind=mind;stage.windows=windows;
    stage.add(makeRipples(stage,{shared,touched}));
    stage.add(makeHud(stage,data));
    stage.add(makePoint(stage));
    stage.resize(canvas.clientWidth||1,canvas.clientHeight||1,1);
    await stage.compile();
    return stage;
}
