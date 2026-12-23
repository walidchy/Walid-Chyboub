// Geometry for screen-space ribbons (see ribbon in glsl.mjs): for each line,
// `samples` points along it, two vertices per point. aStrip holds the
// parameter along the line (0 to 1) and the side (-1 or 1); aLine holds four
// values per line chosen by the layer, and more per-line attributes can be
// added with the same layout.
import * as THREE from '/js/vendor/three/three.module.min.js';

export function strips(count,samples,perLine){
    const verts=count*samples*2;
    const strip=new Float32Array(verts*2);
    const extra={};
    const Index=verts>65535?Uint32Array:Uint16Array;
    const index=new Index(count*(samples-1)*6);
    let k=0;
    for(let i=0;i<count;i++){
        const values=perLine(i);
        for(const name in values){
            const v=values[name],size=v.length;
            extra[name]||=new Float32Array(verts*size);
            for(let s=0;s<samples*2;s++)extra[name].set(v,((i*samples*2)+s)*size);
        }
        for(let s=0;s<samples;s++){
            const base=(i*samples+s)*2;
            strip.set([s/(samples-1),-1,s/(samples-1),1],base*2);
            if(s<samples-1){
                // Counter-clockwise on screen, with side 1 on the left of the line.
                index.set([base,base+2,base+1,base+1,base+2,base+3],k);
                k+=6;
            }
        }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('aStrip',new THREE.BufferAttribute(strip,2));
    for(const name in extra)geometry.setAttribute(name,new THREE.BufferAttribute(extra[name],extra[name].length/verts));
    geometry.setIndex(new THREE.BufferAttribute(index,1));
    // three.js needs a position attribute to draw; the shaders do not read it.
    geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(verts*3),3));
    return geometry;
}
