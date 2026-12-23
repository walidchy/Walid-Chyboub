// The desk and what stands around it: three monitors that show real projects,
// a keyboard, mint tea, a small server, a lantern and a cat asleep on a pouf.
import * as THREE from '../vendor/three/three.module.min.js';
import {box, bend, kit, painted, random, tube} from './kit.mjs';
const {sin,cos,PI} = Math, tau = PI*2;
const TOP = .985, CURVE = 3.4;
// The big screen in the middle, then the two beside it.
const PLACES = [
    {at:[-.02,1.83,-.5],turn:.02,size:[1.92,1.2]},
    {at:[-1.36,1.56,-.17],turn:.52,size:[1.06,.6625]},
    {at:[1.29,1.56,-.3],turn:-.1,size:[1.06,.6625]}
];

function monitors(gloss,metal) {
    const root = new THREE.Group();
    const screens = PLACES.map(({at,turn,size:[w,h]},i) => {
        const group = new THREE.Group(), body = kit(), stand = kit();
        group.position.set(...at); group.rotation.y = turn;
        const shell = new THREE.BoxGeometry(w+.075,h+.075,.05,24,1,1), glass = new THREE.PlaneGeometry(w,h,24,1);
        glass.translate(0,0,.0275);
        body.add(i ? box(w+.075,h+.075,.05,.022) : bend(shell,CURVE),'#0d1128',i ? [0,0,0] : [0,0,-.004]);
        body.add(box(w*.36,h*.4,.07,.03),'#1b2145',[0,0,-.05]);
        const foot = TOP-at[1];
        stand.add(new THREE.CylinderGeometry(.034,.04,-foot,14),'#aeb8d8',[0,foot/2,-.11]).add(box(w*.3,.026,.25,.012),'#aeb8d8',[0,foot+.013,-.07]);
        const screen = new THREE.Mesh(i ? glass : bend(glass,CURVE),new THREE.MeshBasicMaterial({color:'#c9d4ff',toneMapped:false}));
        screen.userData.place = i;
        group.add(body.mesh(gloss),stand.mesh(metal),screen);
        root.add(group);
        return screen;
    });
    return {root,screens};
}

function tea(matte,gloss,metal) {
    const root = new THREE.Group();
    const pot = [[0,0],[.075,0],[.12,.03],[.142,.08],[.135,.13],[.1,.175],[.062,.2],[.066,.21],[.07,.216],[.05,.245],[.02,.27],[.012,.285],[.024,.3],[.026,.315],[.012,.333],[0,.337]].map(p => new THREE.Vector2(...p));
    const silver = kit().add(new THREE.LatheGeometry(pot,28),'#eef2ff',[-.06,.03,0])
        .add(tube([[.06,.1,0],[.13,.12,0],[.165,.19,0],[.2,.235,0]],.02,14,8),'#eef2ff')
        .add(tube([[-.17,.21,0],[-.27,.22,0],[-.29,.14,0],[-.2,.08,0]],.014,18,8),'#eef2ff')
        .add(new THREE.CylinderGeometry(.27,.25,.022,40),'#d9def2',[.05,.012,.06]);
    root.add(silver.mesh(metal));
    const drinks = kit();
    for (const [x,z] of [[.17,.17],[.24,.02]]) {
        drinks.add(new THREE.CylinderGeometry(.044,.034,.105,16),'#d98c2b',[x,.077,z]);
        for (let i=0;i<5;i++) drinks.add(new THREE.SphereGeometry(.018,7,5),i%2 ? '#3fc46f' : '#2ba65c',[x+cos(i*1.3)*.022,.133+(i%3)*.009,z+sin(i*1.3)*.022],[0,i,.4],[1.4,.5,.9]);
        drinks.add(new THREE.TorusGeometry(.045,.0045,6,24),'#f3c257',[x,.118,z],[PI/2,0,0]);
    }
    root.add(drinks.mesh(gloss));
    root.position.set(.92,TOP,.2); root.rotation.y = -.35; root.scale.setScalar(1.12);
    // Steam rises from the glasses as soft, slow puffs.
    const puff = painted(64,64,c => { const g = c.createRadialGradient(32,32,0,32,32,32); g.addColorStop(0,'rgba(225,235,255,.55)'); g.addColorStop(1,'rgba(225,235,255,0)'); c.fillStyle = g; c.fillRect(0,0,64,64); });
    const steam = Array.from({length:7},(_,i) => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({map:puff,transparent:true,depthWrite:false,opacity:0}));
        s.userData.phase = i/7; s.userData.x = i%2 ? .17 : .24; s.userData.z = i%2 ? .17 : .02;
        root.add(s); return s;
    });
    return {root,steam};
}

function server(matte,gloss) {
    const root = new THREE.Group(), body = kit(), rnd = random(3);
    body.add(box(.56,1.3,.56,.035),'#20264d',[0,.68,0]).add(box(.6,.05,.6,.02),'#3a4379',[0,1.34,0]).add(box(.6,.05,.6,.02),'#3a4379',[0,.03,0]);
    for (let u=0;u<5;u++) {
        const y = 1.17-u*.235;
        body.add(box(.49,.2,.03,.012),'#0e1330',[0,y,.283]);
        for (let i=0;i<4;i++) body.add(box(.085,.02,.012,.005),'#39437c',[-.17+i*.1,y-.045,.3]);
    }
    root.add(body.mesh(gloss));
    // Status lights: cyan, green and saffron, a few of which flicker.
    const lights = new THREE.InstancedMesh(new THREE.SphereGeometry(.013,8,6),new THREE.MeshBasicMaterial({toneMapped:false}),25);
    const at = new THREE.Object3D(), tones = ['#4df3ff','#58f0a0','#4df3ff','#ffc44d','#58f0a0'].map(c => new THREE.Color(c));
    lights.userData.tones = [];
    for (let u=0;u<5;u++) for (let i=0;i<5;i++) {
        at.position.set(-.18+i*.05,1.2-u*.235,.301); at.updateMatrix(); lights.setMatrixAt(u*5+i,at.matrix);
        const tone = tones[Math.floor(rnd()*tones.length)]; lights.userData.tones.push(tone); lights.setColorAt(u*5+i,tone);
    }
    root.add(lights);
    root.position.set(1.84,0,-.52); root.rotation.y = .12;
    return {root,lights};
}

function lantern(metal) {
    const root = new THREE.Group(), brass = kit(), glow = kit(), tones = ['#ffb347','#ff7a4d','#ffb347','#3fd6d0'];
    brass.add(new THREE.CylinderGeometry(.13,.16,.035,8),'#d99b45',[0,.018,0]).add(new THREE.CylinderGeometry(.155,.13,.03,8),'#d99b45',[0,.38,0])
        .add(new THREE.LatheGeometry([[.15,0],[.13,.05],[.07,.1],[.05,.14],[.022,.17],[.012,.23],[0,.235]].map(p => new THREE.Vector2(...p)),8),'#d99b45',[0,.395,0])
        .add(new THREE.TorusGeometry(.045,.009,8,24),'#d99b45',[0,.665,0]);
    for (let i=0;i<8;i++) {
        const a = i/8*tau+PI/8;
        brass.add(new THREE.CylinderGeometry(.0095,.0095,.35,6),'#d99b45',[sin(a)*.138,.2,cos(a)*.138]);
        const b = i/8*tau;
        glow.add(new THREE.PlaneGeometry(.1,.33),tones[i%4],[sin(b)*.124,.2,cos(b)*.124],[0,b,0]);
        brass.add(new THREE.TorusGeometry(.03,.007,6,4),'#d99b45',[sin(b)*.13,.27,cos(b)*.13],[0,b,0]).add(new THREE.TorusGeometry(.03,.007,6,4),'#d99b45',[sin(b)*.13,.15,cos(b)*.13],[0,b,0]);
    }
    root.add(brass.mesh(metal),glow.mesh(new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:THREE.DoubleSide}),{cast:false,receive:false}));
    const light = new THREE.PointLight('#ff9b45',2.6,3.4,1.7);
    light.position.y = .32; root.add(light);
    return {root,light};
}

function pouf(matte) {
    const root = new THREE.Group(), body = kit(), profile = [[0,0],[.3,0],[.39,.05],[.42,.15],[.39,.26],[.3,.315],[0,.33]].map(p => new THREE.Vector2(...p));
    body.add(new THREE.LatheGeometry(new THREE.SplineCurve(profile).getPoints(26),36),'#c4562f');
    for (let i=0;i<8;i++) {
        const a = i/8*tau;
        body.add(tube([[cos(a)*.03,.334,sin(a)*.03],[cos(a)*.3,.319,sin(a)*.3],[cos(a)*.397,.26,sin(a)*.397],[cos(a)*.426,.15,sin(a)*.426],[cos(a)*.394,.05,sin(a)*.394]],.0085,18,6),'#f3c98b');
    }
    body.add(new THREE.CylinderGeometry(.05,.05,.02,18),'#f3c98b',[0,.333,0]);
    root.add(body.mesh(matte));
    // The cat sleeps curled up: a loaf, a head tucked on its paws, a tail that sways.
    const cat = new THREE.Group(), fur = kit(), coat = '#f2a35c', pale = '#fbe3c4';
    fur.add(new THREE.SphereGeometry(.2,24,18),coat,[-.02,.13,0],[0,0,0],[1.22,.76,.92]).add(new THREE.SphereGeometry(.15,20,16),coat,[-.15,.13,-.01],[0,0,0],[1,.88,1.05])
        .add(new THREE.SphereGeometry(.115,22,18),coat,[.2,.135,.07],[0,0,0],[1,.88,1]).add(new THREE.SphereGeometry(.05,14,10),pale,[.27,.1,.125],[0,-.6,0],[.9,.66,1.1])
        .add(new THREE.SphereGeometry(.05,12,10),pale,[.23,.035,.13],[0,-.4,0],[1.7,.7,.9]);
    for (const s of [-1,1]) fur.add(new THREE.ConeGeometry(.042,.08,4),coat,[.2+(s > 0 ? .035 : -.02),.243,.07+s*.062],[s*.24,.5,-.12]).add(new THREE.ConeGeometry(.024,.05,4),'#f28f86',[.212+(s > 0 ? .035 : -.02),.24,.074+s*.062],[s*.24,.5,-.12]);
    for (let i=0;i<4;i++) fur.add(new THREE.TorusGeometry(.128-.006*i,.0125,6,20,PI*.72),'#d27a35',[-.2+i*.095,.142,0],[0,PI/2,0],[1.32,1.02,1]).add(new THREE.SphereGeometry(.002,4,3),coat);
    fur.add(tube([[.3,.142,.068],[.312,.134,.085],[.3,.133,.105]],.005,6,5),'#5a2c18').add(tube([[.256,.146,.165],[.27,.137,.17],[.282,.139,.16]],.005,6,5),'#5a2c18').add(new THREE.SphereGeometry(.0105,8,6),'#e8736d',[.312,.112,.143]);
    cat.add(fur.mesh(matte));
    const tail = new THREE.Group();
    tail.position.set(-.24,.08,.05);
    tail.add(kit().add(tube([[0,0,0],[-.05,.0,.1],[.02,-.02,.2],[.13,-.035,.225],[.2,-.03,.2]],.031,22,10),coat).add(new THREE.SphereGeometry(.0335,12,10),pale,[.2,-.03,.2],[0,0,0],[1.4,1,1]).mesh(matte));
    cat.add(tail); cat.position.y = .325; cat.rotation.y = -.55; cat.scale.setScalar(1.08);
    root.add(cat);
    return {root,cat,tail};
}

function keyboard(matte,gloss) {
    const root = new THREE.Group(), keys = [], accents = {0:'#ff7a4d',13:'#4df3ff',38:'#ffc44d',52:'#4df3ff'};
    root.add(kit().add(box(.78,.03,.27,.012),'#1a2048',[0,.02,0],[.05,0,0]).mesh(gloss));
    for (let r=0;r<4;r++) for (let i=0;i<14;i++) keys.push([-.345+i*.053+r*.004,.041-(r-1.5)*.0028,-.087+r*.058]);
    const caps = new THREE.InstancedMesh(box(.044,.022,.046,.006,1),new THREE.MeshStandardMaterial({roughness:.5}),keys.length), at = new THREE.Object3D();
    keys.forEach((p,i) => { at.position.set(...p); at.updateMatrix(); caps.setMatrixAt(i,at.matrix); caps.setColorAt(i,new THREE.Color(accents[i] || (i%14 > 11 ? '#8f9bd0' : '#e6eaf8'))); });
    caps.castShadow = true; root.add(caps);
    root.add(kit().add(new THREE.SphereGeometry(.05,18,12),'#e6eaf8',[.53,.02,.02],[0,0,0],[.82,.55,1.25]).add(box(.32,.006,.34,.003),'#2a3270',[.53,.004,0]).mesh(gloss));
    root.position.set(-.52,TOP,.2);
    return root;
}

export function desk({matte,gloss,metal}) {
    const root = new THREE.Group(), wood = kit(), legs = kit();
    wood.add(box(3.3,.07,1.02,.03),'#b97845',[-.13,.95,-.12]).add(box(3.22,.05,.9,.02),'#8d5630',[-.13,.9,-.12]);
    for (const x of [-1.6,1.34]) legs.add(tube([[x,.02,-.52],[x,.9,-.3]],.03,2,10),'#2b335f').add(tube([[x,.02,.26],[x,.9,.06]],.03,2,10),'#2b335f').add(tube([[x,.34,-.45],[x,.34,.2]],.018,2,8),'#2b335f');
    // Drawers, a pile of books and a few sticky notes.
    wood.add(box(.52,.62,.78,.03),'#dfe5f8',[1.05,.56,-.1]);
    for (let i=0;i<3;i++) wood.add(box(.47,.17,.02,.01),'#f4f6fd',[1.05,.77-i*.195,.29]).add(box(.14,.022,.022,.009),'#f0a93b',[1.05,.79-i*.195,.306]);
    [['#ef6b4e',.3,.045,.21],['#3fb8c9',.28,.038,.2],['#f0b63f',.26,.05,.19]].reduce((y,[c,w,h,d],i) => { wood.add(box(w,h,d,.008),c,[-1.36,y+h/2,.24],[0,.25+i*.16,0]).add(box(w-.014,h-.016,d-.004,.003),'#f6f1e2',[-1.355,y+h/2,.243],[0,.25+i*.16,0]); return y+h; },TOP);
    const wall = monitors(gloss,metal), drink = tea(matte,gloss,metal), rack = server(matte,gloss), lamp = lantern(metal), seat = pouf(matte);
    lamp.root.position.set(.72,0,1.78); seat.root.position.set(1.42,0,1.18);
    root.add(wood.mesh(matte),legs.mesh(metal),wall.root,drink.root,rack.root,lamp.root,seat.root,keyboard(matte,gloss));
    return {root,screens:wall.screens,steam:drink.steam,lights:rack.lights,lamp:lamp.light,cat:seat.cat,tail:seat.tail};
}
