// The rock the workshop stands on, its floor of Moroccan zellige, and a palm.
import * as THREE from '../vendor/three/three.module.min.js';
import {kit, painted, random, tube} from './kit.mjs';
const {sin,cos,PI} = Math, tau = PI*2;
export const FLOOR = 2.35;

const star = (c,x,y,r,turn=0,inner=.7654) => {
    c.beginPath();
    for (let i=0;i<16;i++) {
        const a = turn+i*PI/8, d = i%2 ? r*inner : r;
        c.lineTo(x+cos(a)*d,y+sin(a)*d);
    }
    c.closePath();
};
// Eight-pointed stars that meet at their tips; the crosses are what is left.
function zellige(c,size,bump) {
    const rnd = random(7), mid = size/2, cell = size/10.5, glaze = (h,s,l) => bump ? '#fff' : `hsl(${h+rnd()*6-3} ${s}% ${l+rnd()*7-3.5}%)`;
    const grout = bump ? '#000' : '#0b1430';
    c.fillStyle = grout; c.fillRect(0,0,size,size);
    c.lineJoin = 'round'; c.strokeStyle = grout; c.lineWidth = size/330;
    c.fillStyle = bump ? '#fff' : '#eceef8'; c.beginPath(); c.arc(mid,mid,mid*.995,0,tau); c.fill();
    for (let j=-6;j<=6;j++) for (let i=-6;i<=6;i++) {
        const x = mid+i*cell, y = mid+j*cell;
        // The heart of each cross.
        c.save(); c.translate(x+cell/2,y+cell/2); c.rotate(PI/4);
        c.fillStyle = glaze(40,92,60); c.beginPath(); c.rect(-cell*.115,-cell*.115,cell*.23,cell*.23); c.fill(); c.stroke();
        c.restore();
        const blue = (i+j)%2 === 0;
        c.fillStyle = blue ? glaze(224,78,43) : glaze(183,72,40); star(c,x,y,cell/2); c.fill(); c.stroke();
        c.fillStyle = bump ? '#fff' : '#f4f5fb'; star(c,x,y,cell*.3); c.fill(); c.stroke();
        c.fillStyle = blue ? glaze(183,72,40) : glaze(224,78,43); star(c,x,y,cell*.17,PI/8); c.fill(); c.stroke();
    }
    // Two rings close the pattern at the edge of the floor.
    c.lineWidth = size*.043; c.strokeStyle = glaze(224,78,34); c.beginPath(); c.arc(mid,mid,mid*.95,0,tau); c.stroke();
    c.lineWidth = size/300; c.strokeStyle = grout;
    for (const r of [.907,.993]) { c.beginPath(); c.arc(mid,mid,mid*r,0,tau); c.stroke(); }
    for (let i=0;i<72;i++) {
        const a = i/72*tau, w = tau/72*.32;
        c.fillStyle = glaze(40,92,60); c.beginPath();
        for (const [r,b] of [[.918,-w],[.982,0],[.918,w]]) c.lineTo(mid+cos(a+b)*mid*r,mid+sin(a+b)*mid*r);
        c.closePath(); c.fill();
    }
}

function noise(seed) {
    const waves = Array.from({length:9},(_,i) => { const r = random(seed+i*13), a = r()*tau, b = r()*PI, f = 1.1*1.45**(i>>1); return [cos(a)*sin(b)*f,cos(b)*f,sin(a)*sin(b)*f,r()*tau,.55/(1+(i>>1))]; });
    return (x,y,z) => waves.reduce((s,[a,b,c,p,w]) => s+w*sin(a*x+b*y+c*z+p),0);
}

// Craters on the bare rock around the floor: angle, distance, radius.
const CRATERS = [[1.02,2.66,.17],[2.02,2.7,.13],[3.3,2.64,.2],[5.05,2.68,.15],[5.9,2.62,.1]];
function rock() {
    const rings = [[2.3,-.1],[2.43,-.09],[2.53,-.1],[2.63,-.13],[2.72,-.19],[2.78,-.31],[2.74,-.48],[2.5,-.72],[2.12,-.98],[1.74,-1.26],[1.36,-1.52],[.98,-1.82],[.6,-2.1],[.26,-2.34],[0,-2.44]];
    const sides = 72, bumpy = noise(21), points = [], colors = [], top = new THREE.Color('#8188c8'), body = new THREE.Color('#4b4f9c'), deep = new THREE.Color('#231d5c');
    const at = (k,i) => {
        const [r,y] = rings[k], a = i/sides*tau, below = Math.max(0,k-4), rough = Math.min(1,below/3);
        const n = bumpy(cos(a)*r*1.5,y*1.9,sin(a)*r*1.5), d = r*(1+n*.1*rough)*(1+rough*sin(a*3+1)*.05);
        let h = y+n*(k ? .03+.15*rough : 0);
        for (const [b,q,size] of CRATERS) {
            const far = Math.hypot(cos(a)*d-cos(b)*q,sin(a)*d-sin(b)*q)/size;
            if (far < 1.5 && k < 6) h += far < 1 ? -.11*(1-far*far) : .05*(1-(far-1)*2);
        }
        return [cos(a)*d,h,sin(a)*d];
    };
    const facet = random(31), grid = rings.map((_,k) => Array.from({length:sides},(_,i) => at(k,i)));
    for (let k=0;k<rings.length-1;k++) for (let i=0;i<sides;i++) {
        const a = grid[k][i], b = grid[k][(i+1)%sides], c = grid[k+1][i], d = grid[k+1][(i+1)%sides];
        for (const face of k%2 === i%2 ? [[a,b,c],[b,d,c]] : [[a,b,d],[a,d,c]]) {
            const y = (face[0][1]+face[1][1]+face[2][1])/3, t = Math.min(1,Math.max(0,-y-.12)/.4), shade = t < 1 ? top.clone().lerp(body,t) : body.clone().lerp(deep,Math.min(1,(-y-.52)/1.7));
            shade.multiplyScalar(.82+.3*facet());
            for (const v of face) { points.push(...v); colors.push(shade.r,shade.g,shade.b); }
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.computeVertexNormals();
    return geometry;
}

// One side of a frond: a leaflet that folds down from the rib and tapers to a point.
function blade(length,width) {
    const points = [], index = [], steps = 4;
    for (let i=0;i<=steps;i++) {
        const t = i/steps, w = width*sin(PI*(t*.82+.18))*(1-t*t*.4)+.001, y = -t*t*length*.42, z = t*length*.93;
        points.push(-w,y,z,w,y,z);
        if (i) index.push(i*2-2,i*2-1,i*2,i*2-1,i*2+1,i*2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(points,3)); g.setIndex(index); g.computeVertexNormals();
    return g;
}
// A date palm: a ringed trunk, arching fronds of paired leaflets, two bunches of dates.
function palm(matte) {
    const root = new THREE.Group(), trunk = kit(), crown = new THREE.Group(), rnd = random(5), high = 2.55;
    const lean = t => [t*t*.34,t*high,-t*t*.1];
    for (let i=0;i<15;i++) {
        const t = i/15, [x,y,z] = lean(t), r = .125-.05*t;
        trunk.add(new THREE.CylinderGeometry(r*1.22,r*.86,high/15*1.12,9),i%2 ? '#8a5b3c' : '#a06c47',[x,y+high/30,z],[-.08*t,i*.7,-.26*t]);
    }
    root.add(trunk.mesh(matte));
    crown.position.set(...lean(1));
    const leaf = kit(), greens = ['#2fae83','#1e8f74','#48c793'];
    for (let f=0;f<13;f++) {
        const a = f/13*tau+rnd()*.25, high = f%2, length = 1.12+rnd()*.24, up = high ? .95 : .5, fall = high ? 1.35 : 1.5;
        const rib = t => [cos(a)*length*t*(1-.12*t),up*t-fall*t*t,-sin(a)*length*t*(1-.12*t)];
        for (let s=1;s<=17;s++) {
            const t = .1+s/17*.9, dive = Math.atan2(up-2*fall*t,1), size = .36*sin(PI*Math.min(.97,t*.8+.14))+.03;
            for (const e of [-1,1]) {
                const g = blade(size,.022);
                g.rotateY(e > 0 ? .62 : PI-.62); g.rotateX(e*.3); g.rotateZ(dive);
                leaf.add(g,greens[(f+(s>>2))%3],rib(t),[0,a,0]);
            }
        }
        leaf.add(tube([0,.35,.7,1].map(rib),.013,14,5),'#a9cf6a');
    }
    for (const a of [.6,2.9]) for (let i=0;i<16;i++) leaf.add(new THREE.SphereGeometry(.036,8,6),i%3 ? '#e8892f' : '#c4601d',[cos(a)*.15+(rnd()-.5)*.13,-.16-rnd()*.24,sin(a)*.15+(rnd()-.5)*.13],[0,0,0],[1,1.3,1]);
    crown.add(leaf.mesh(matte));
    root.add(crown);
    return {root,crown};
}

// The mark from brand/wc.svg, white and cyan on night blue.
function emblem(c,w,h) {
    c.fillStyle = '#101a4a'; c.fillRect(0,0,w,h);
    c.fillStyle = '#ffb84d'; c.fillRect(0,h-26,w,12);
    c.translate(w/2,h/2-14); c.scale(2.15,2.15); c.translate(-82.25,-72);
    c.fillStyle = '#fff'; c.fill(new Path2D('M8 42h15l6 38 19-38h12l5.2 39L56 102h-2.31L49 67l-17 35H18Z'));
    c.fillStyle = '#3fe4ff';
    c.fill(new Path2D('M53.69 102L78.75 51.88A45 45 0 0 1 154.94 44.92L142.96 53.95A30 30 0 0 0 92.17 58.58L70.46 102Z'));
    c.fill(new Path2D('M89.44 77.12A30 30 0 0 0 142.96 90.05L154.94 99.08A45 45 0 0 1 80.42 95.16Z'));
    c.beginPath(); c.arc(149,72,7.5,0,tau); c.fill();
}

// `tiles` is the width of the floor's picture in pixels. `pause` lets the page go on between two parts of the work.
export async function island({matte,glazed,metal},tiles,pause) {
    const root = new THREE.Group();
    const stone = new THREE.Mesh(rock(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,flatShading:true}));
    stone.receiveShadow = true;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(FLOOR,96),glazed);
    floor.rotation.x = -PI/2; floor.receiveShadow = true;
    glazed.map = painted(tiles,tiles,(c,size) => zellige(c,size));
    glazed.bumpMap = painted(tiles/2,tiles/2,(c,size) => zellige(c,size,true),{srgb:false});
    glazed.bumpScale = 1.4;
    const kerb = kit().add(new THREE.TorusGeometry(FLOOR,.055,10,120),'#dfe4f7',[0,-.02,0],[PI/2,0,0]).add(new THREE.CylinderGeometry(FLOOR,FLOOR+.03,.1,96,1,true),'#aab3dc',[0,-.06,0]).mesh(matte);
    root.add(stone,floor,kerb);
    await pause();
    // Crystals grow from the underside and between the kerb and the edge.
    const crystal = kit(), rnd = random(11);
    for (const [a,r,y,n,down] of [[.42,2.6,-.1,4,0],[2.62,2.6,-.1,4,0],[4.3,2.62,-.1,4,0],[.8,1.62,-1.2,6,1],[1.7,1.15,-1.6,6,1],[2.7,1.75,-1.1,5,1],[4.4,1.5,-1.3,5,1],[5.7,1.4,-1.35,5,1]]) for (let i=0;i<n;i++) {
        const h = (down ? .34 : .2)+rnd()*(down ? .4 : .22), b = a+(rnd()-.5)*.22, d = r+(rnd()-.5)*.16, tilt = (rnd()-.5)*.7;
        const gem = new THREE.CylinderGeometry(0,.075,h,6); gem.translate(0,h/2,0);
        crystal.add(gem,rnd() > .5 ? '#56efff' : '#9b7bff',[cos(b)*d,y,sin(b)*d],down ? [PI-sin(b)*.55+tilt,0,-cos(b)*.55+tilt] : [tilt+sin(b)*.3,0,tilt-cos(b)*.3]);
    }
    const loose = kit();
    for (const [a,r,size] of [[1.5,2.62,.075],[1.58,2.7,.045],[3.75,2.62,.1],[3.62,2.72,.05],[.08,2.6,.07],[5.45,2.6,.09]]) loose.add(new THREE.IcosahedronGeometry(size,0),'#7a80c0',[cos(a)*r,-.1+size*.4,sin(a)*r],[a*3,a,r],[1.2,.8,1]);
    root.add(loose.mesh(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,flatShading:true})));
    const gems = crystal.mesh(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.18,flatShading:true,emissive:'#3a6dff',emissiveIntensity:.55}));
    await pause();
    const tree = palm(matte);
    await pause();
    tree.root.position.set(-1.98,0,-.98); tree.root.scale.setScalar(.95);
    // A flag with the WC mark, planted on the edge.
    const pole = kit().add(new THREE.CylinderGeometry(.016,.02,1.15,10),'#dfe6fa',[0,.5,0]).add(new THREE.SphereGeometry(.032,14,10),'#ffb84d',[0,1.09,0]).mesh(metal);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(.62,.4,16,4).translate(.31,0,0),new THREE.MeshStandardMaterial({map:painted(496,320,emblem),roughness:.8,side:THREE.DoubleSide}));
    cloth.position.set(.015,.85,0); cloth.castShadow = true;
    const flag = new THREE.Group(); flag.add(pole,cloth); flag.position.set(-2.3,-.1,1.24); flag.rotation.set(.04,.35,.05);
    // A small moon keeps the island company.
    const moon = new THREE.Group(), craters = noise(4), ball = new THREE.IcosahedronGeometry(.3,5), {position} = ball.attributes, tint = [];
    for (let i=0;i<position.count;i++) {
        const [x,y,z] = [position.getX(i)/.3,position.getY(i)/.3,position.getZ(i)/.3]; let h = 1+craters(x*2,y*2,z*2)*.02, dark = 1;
        for (const [a,b,r] of [[.6,.3,.42],[1.5,-.5,.3],[2.6,.5,.38],[3.9,-.2,.5],[5.2,.35,.33],[.1,-.6,.25],[4.6,.8,.24]]) {
            const far = Math.acos(Math.min(1,x*cos(a)*cos(b)+y*sin(b)+z*sin(a)*cos(b)))/r;
            if (far < 1.25) { h += far < 1 ? -.13*(1-far*far) : .05*(1.25-far)*4; if (far < 1) dark = .62; }
        }
        position.setXYZ(i,x*.3*h,y*.3*h,z*.3*h); tint.push(.72*dark,.74*dark,.92*dark);
    }
    ball.setAttribute('color',new THREE.Float32BufferAttribute(tint,3)); ball.computeVertexNormals();
    moon.add(new THREE.Mesh(ball,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1})));
    root.add(gems,tree.root,flag);
    return {root,crown:tree.crown,cloth,moon};
}
