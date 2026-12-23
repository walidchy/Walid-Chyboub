// Assembles Orbit's WebGL scene from its layers and compiles it before the
// first frame. The layers share Orbit's data: the six regions and the fibres.
import {createStage} from './stage.mjs';
import {makeHud} from './hud.mjs';
import {makeSpace} from './space.mjs';

export async function createScene(canvas,context,data){
    const stage=await createStage(canvas,context,{tier:'high'});
    // Seeded, so every visit and every test sees the same sky.
    let seed=7919;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    stage.add(makeSpace(stage,{rand}));
    stage.add(makeHud(stage,data));
    stage.resize(canvas.clientWidth||1,canvas.clientHeight||1,1);
    await stage.compile();
    return stage;
}
