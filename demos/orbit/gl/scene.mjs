// Assembles Orbit's WebGL scene from its layers and compiles it before the
// first frame. The layers share Orbit's data: the six regions and the fibres.
import {createStage} from './stage.mjs';
import {makeHud} from './hud.mjs';
import {makeSpace} from './space.mjs';
import {makeNucleus} from './nucleus.mjs';
import {makeBreath} from './breath.mjs';
import {makeField} from './field.mjs';
import {makeRings} from './rings.mjs';
import {makeAtmosphere} from './atmosphere.mjs';
import {makeClusters} from './clusters.mjs';
import {makeFibers} from './fibers.mjs';
import {makeImpulses} from './impulses.mjs';
import {makeRipples,touchUniforms} from './ripples.mjs';
import {makeHologram} from './hologram.mjs';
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
    stage.add(makeNucleus(stage,{shared}));
    stage.add(makeField(stage,{shared,regions:data.regions,tones:data.tones}));
    stage.add(makeRings(stage,{shared}));
    stage.add(makeAtmosphere(stage,{shared}));
    const fibers=stage.add(makeFibers(stage,{shared,regions:data.regions,fibers:data.fibers,tones:data.tones}));
    stage.add(makeImpulses(stage,{shared,fibers,regions:data.regions,tones:data.tones}));
    stage.add(makeClusters(stage,{shared,regions:data.regions,bridges:data.bridges,tones:data.tones,touched}));
    stage.add(makeHologram(stage,{shared,tones:data.tones}));
    stage.add(makeRipples(stage,{shared,touched}));
    stage.add(makeHud(stage,data));
    stage.add(makePoint(stage));
    stage.resize(canvas.clientWidth||1,canvas.clientHeight||1,1);
    await stage.compile();
    return stage;
}
