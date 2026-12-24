// Screen-space HUD drawn over the scene: the leader lines that join each topic
// tag to its region, as thin quads in CSS pixels so they keep a one-pixel
// width at any pixel ratio, with a small square on the region's heart.
import {THREE} from './stage.mjs';

export function makeHud(stage,{tones}){
    const n=tones.length;
    // Two segments per tag plus the heart marker: three quads.
    const quads=n*3;
    const position=new Float32Array(quads*4*3),color=new Float32Array(quads*4*4);
    const index=new Uint16Array(quads*6);
    for(let q=0;q<quads;q++)index.set([q*4,q*4+1,q*4+2,q*4,q*4+2,q*4+3],q*6);
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(position,3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('color',new THREE.BufferAttribute(color,4).setUsage(THREE.DynamicDrawUsage));
    geometry.setIndex(new THREE.BufferAttribute(index,1));
    const material=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthTest:false,depthWrite:false,
        blending:THREE.AdditiveBlending,toneMapped:false});
    const mesh=new THREE.Mesh(geometry,material);
    mesh.frustumCulled=false;
    stage.hud.add(mesh);
    const rgb=tones.map(t=>new THREE.Color(t));
    let q=0;
    function quad(ax,ay,bx,by,width,c,alpha){
        let dx=bx-ax,dy=by-ay;
        const l=Math.hypot(dx,dy)||1;
        const nx=-dy/l*width/2,ny=dx/l*width/2;
        position.set([ax+nx,-(ay+ny),0, bx+nx,-(by+ny),0, bx-nx,-(by-ny),0, ax-nx,-(ay-ny),0],q*12);
        for(let k=0;k<4;k++)color.set([c.r,c.g,c.b,alpha],q*16+k*4);
        q++;
    }
    return {
        update(view){
            q=0;
            const lines=view.lines;
            mesh.visible=!!lines;
            if(!lines)return;
            for(let i=0;i<n;i++){
                const seen=view.appear*Math.max(0,view.out[i]*2-1);
                if(!seen)continue;
                const x1=lines[i*4],y1=lines[i*4+1],x2=lines[i*4+2],y2=lines[i*4+3];
                // An elbow: diagonal out of the region, then level into the tag.
                const ex=x2+(x1<x2?-18:18);
                quad(x1,y1,ex,y2,1,rgb[i],.55*seen);
                quad(ex,y2,x2,y2,1,rgb[i],.55*seen);
                quad(x1-2,y1,x1+2,y1,4,rgb[i],seen);
            }
            geometry.attributes.position.needsUpdate=true;
            geometry.attributes.color.needsUpdate=true;
        }
    };
}
