// Building blocks for the workshop: rounded boxes, limbs, and parts that merge
// into one mesh per material, coloured by vertex.
import * as THREE from '../vendor/three/three.module.min.js';
const {sign, hypot} = Math;
const Y = new THREE.Vector3(0,1,0);

// A box with rounded edges: each vertex is pushed out from an inner box.
export function box(w,h,d,r=.02,steps=2) {
    const n = steps*2+1, geometry = new THREE.BoxGeometry(1,1,1,n,n,n), half = .5/n;
    const {position,normal} = geometry.attributes, inner = [w/2-r,h/2-r,d/2-r];
    for (let i=0;i<position.count;i++) {
        const p = position.array.slice(i*3,i*3+3), v = p.map(c => c-sign(c)*half), length = hypot(...v);
        for (let k=0;k<3;k++) {
            normal.array[i*3+k] = v[k]/length;
            position.array[i*3+k] = inner[k]*sign(p[k])+v[k]/length*r;
        }
    }
    return geometry;
}

// Bends a shape around a vertical axis in front of it, like a curved monitor.
export function bend(geometry, radius) {
    const {position} = geometry.attributes;
    for (let i=0;i<position.count;i++) {
        const a = position.getX(i)/radius, z = position.getZ(i);
        position.setXYZ(i,(radius-z)*Math.sin(a),position.getY(i),radius-(radius-z)*Math.cos(a));
    }
    geometry.computeVertexNormals();
    return geometry;
}

export const tube = (points,r,steps=20,sides=8) =>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))),steps,r,sides);

// Collects coloured parts, then hands them over as a single mesh. A part's geometry is moved into place, not copied:
// make a new one for each.
export function kit() {
    const parts = [], matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler();
    return {
        add(geometry,color,at=[0,0,0],rotate=[0,0,0],scale=1) {
            matrix.compose(new THREE.Vector3(...at),turn.setFromEuler(euler.set(...rotate)),
                typeof scale === 'number' ? new THREE.Vector3(scale,scale,scale) : new THREE.Vector3(...scale));
            parts.push([geometry.applyMatrix4(matrix),new THREE.Color(color)]);
            return this;
        },
        mesh(material,{cast=true,receive=true}={}) {
            const vertices = parts.reduce((n,[g]) => n+g.attributes.position.count,0), corners = parts.reduce((n,[g]) => n+(g.index || g.attributes.position).count,0);
            const position = new Float32Array(vertices*3), normal = new Float32Array(vertices*3), color = new Float32Array(vertices*3);
            const index = new (vertices > 65535 ? Uint32Array : Uint16Array)(corners);
            let from = 0, at = 0;
            for (const [g,c] of parts) {
                const n = g.attributes.position.count;
                position.set(g.attributes.position.array,from*3);
                normal.set(g.attributes.normal.array,from*3);
                for (let i=0;i<n;i++) c.toArray(color,(from+i)*3);
                if (g.index) for (const i of g.index.array) index[at++] = i+from;
                else for (let i=0;i<n;i++) index[at++] = i+from;
                from += n;
                g.dispose();
            }
            const merged = new THREE.BufferGeometry();
            merged.setAttribute('position',new THREE.BufferAttribute(position,3));
            merged.setAttribute('normal',new THREE.BufferAttribute(normal,3));
            merged.setAttribute('color',new THREE.BufferAttribute(color,3));
            merged.setIndex(new THREE.BufferAttribute(index,1));
            const mesh = new THREE.Mesh(merged,material);
            mesh.castShadow = cast;
            mesh.receiveShadow = receive;
            return mesh;
        }
    };
}

// Lays a limb, modelled along Y around its middle, between two points.
const middle = new THREE.Vector3(), along = new THREE.Vector3();
export function reach(limb,from,to) {
    limb.position.copy(middle.addVectors(from,to).multiplyScalar(.5));
    limb.quaternion.setFromUnitVectors(Y,along.subVectors(to,from).normalize());
}

// Where an elbow sits between a shoulder and a hand, leaning toward `pole`.
const line = new THREE.Vector3(), side = new THREE.Vector3();
export function elbow(shoulder,hand,upper,lower,pole,out) {
    line.subVectors(hand,shoulder);
    const d = Math.min(line.length(),upper+lower-1e-3);
    line.normalize();
    const a = (upper*upper-lower*lower+d*d)/(2*d);
    side.copy(pole).addScaledVector(line,-pole.dot(line)).normalize();
    return out.copy(shoulder).addScaledVector(line,a).addScaledVector(side,Math.sqrt(Math.max(0,upper*upper-a*a)));
}

export function painted(width,height,draw,{srgb=true}={}) {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    draw(canvas.getContext('2d'),width,height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 8;
    texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return texture;
}

// Repeatable random numbers, so the still pictures and the live scene agree.
export function random(seed) {
    return () => { seed = seed+0x6D2B79F5|0; let t = Math.imul(seed^seed>>>15,1|seed); t = t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
}
