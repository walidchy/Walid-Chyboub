// The point of light closing AI Mode leaves at the core (../point.mjs), drawn
// in the screen-space HUD pass so the implosion does not shrink it and the
// scene's exposure does not dim it.
import {THREE} from './stage.mjs';
import {POINT_RADIUS,pointSprite} from '../point.mjs';

export function makePoint(stage){
    const map=new THREE.CanvasTexture(pointSprite());
    map.colorSpace=THREE.SRGBColorSpace;
    const material=new THREE.MeshBasicMaterial({map,transparent:true,opacity:0,depthTest:false,depthWrite:false,
        blending:THREE.AdditiveBlending,toneMapped:false});
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(POINT_RADIUS*2,POINT_RADIUS*2),material);
    mesh.name='point';
    mesh.frustumCulled=false;
    mesh.visible=false;
    stage.hud.add(mesh);
    return {
        update(view){
            const level=view.point||0;
            mesh.visible=level>.004;
            material.opacity=level;
            mesh.position.set(view.cam.coreX,-view.cam.coreY,0);
        },
        dispose(){mesh.geometry.dispose();material.dispose();map.dispose()}
    };
}
