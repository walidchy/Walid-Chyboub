// The developer: an astronaut on a swivel stool. He types with his back to the
// visitor, turns round to wave, follows the pointer with his head and blinks.
import * as THREE from '../vendor/three/three.module.min.js';
import {box, elbow, kit, reach, tube} from './kit.mjs';
const {sin,cos,min,max,abs,PI} = Math;
const ease = x => { x = min(1,max(0,x)); return x*x*(3-2*x); };
const SUIT = '#f3f5fc', FOLD = '#bcc6e2', TRIM = '#ff8a3c', DARK = '#262d5c';
const UPPER = .3, LOWER = .3;
const V = (...p) => new THREE.Vector3(...p);
// How far he turns to face the visitor.
const FACING = -2.36;

export function developer({matte,gloss,metal}) {
    const root = new THREE.Group(), body = new THREE.Group(), stool = kit();
    // The stool's foot stays still while the seat turns.
    stool.add(new THREE.CylinderGeometry(.034,.034,.4,14),'#c5cee8',[0,.27,0]).add(new THREE.CylinderGeometry(.055,.07,.12,16),'#8f9ac6',[0,.12,0]);
    for (let i=0;i<5;i++) { const a = i/5*PI*2+.3; stool.add(tube([[0,.1,0],[cos(a)*.17,.085,sin(a)*.17],[cos(a)*.32,.06,sin(a)*.32]],.021,8,8),'#c5cee8').add(new THREE.SphereGeometry(.036,12,10),'#1d2348',[cos(a)*.33,.036,sin(a)*.33]); }
    root.add(stool.mesh(metal),body);
    body.add(kit().add(new THREE.CylinderGeometry(.29,.26,.1,32),'#5b6df0',[0,.52,.03]).add(new THREE.TorusGeometry(.275,.05,12,36),'#6f80ff',[0,.53,.03],[PI/2,0,0]).mesh(matte));

    // Everything here faces -z, toward the desk.
    const torso = kit();
    torso.add(new THREE.SphereGeometry(.31,30,24),SUIT,[0,.76,.03],[0,0,0],[1,.82,.92]).add(new THREE.CapsuleGeometry(.255,.2,10,28),SUIT,[0,1,.02],[0,0,0],[1.04,1,.88])
        .add(new THREE.TorusGeometry(.272,.026,10,40),TRIM,[0,.86,.022],[PI/2,0,0],[1.04,.9,1]).add(new THREE.TorusGeometry(.2,.045,12,36),FOLD,[0,1.235,.01],[PI/2,0,0])
        .add(box(.26,.17,.07,.025),'#dfe5f6',[0,1.03,-.225]).add(new THREE.SphereGeometry(.02,10,8),'#4df3ff',[-.07,1.055,-.264]).add(new THREE.SphereGeometry(.02,10,8),TRIM,[0,1.055,-.264]).add(box(.15,.02,.012,.005),DARK,[0,1,-.262]);
    // Thighs forward, boots on the stool's foot.
    for (const s of [-1,1]) {
        torso.add(new THREE.CapsuleGeometry(.125,.3,8,20),SUIT,[s*.155,.655,-.22],[PI/2-.12,0,s*.05]).add(new THREE.SphereGeometry(.132,18,14),FOLD,[s*.165,.63,-.42])
            .add(new THREE.CapsuleGeometry(.112,.22,8,20),SUIT,[s*.17,.42,-.44],[.1,0,0]).add(new THREE.TorusGeometry(.112,.022,8,26),TRIM,[s*.17,.31,-.43],[PI/2,0,0])
            .add(new THREE.SphereGeometry(.13,20,14),DARK,[s*.17,.205,-.475],[0,0,0],[.92,.72,1.28]).add(box(.23,.05,.35,.02),'#8f9ac6',[s*.17,.125,-.485]);
    }
    body.add(torso.mesh(matte));
    const pack = kit();
    pack.add(box(.46,.52,.23,.07,3),'#e4e9f8',[0,1.02,.31]).add(box(.38,.13,.05,.02),'#c4cde8',[0,1.14,.415]).add(box(.38,.2,.05,.02),'#c4cde8',[0,.94,.415])
        .add(box(.24,.02,.02,.008),TRIM,[0,1.14,.445]).add(new THREE.CylinderGeometry(.055,.055,.34,18),TRIM,[-.27,.98,.32]).add(new THREE.SphereGeometry(.055,16,10),TRIM,[-.27,1.15,.32]).add(new THREE.CylinderGeometry(.055,.055,.34,18),TRIM,[.27,.98,.32]).add(new THREE.SphereGeometry(.055,16,10),TRIM,[.27,1.15,.32])
        .add(new THREE.CylinderGeometry(.0065,.0065,.42,6),'#c5cee8',[.16,1.45,.36]);
    body.add(pack.mesh(gloss));
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(.022,12,10),new THREE.MeshBasicMaterial({color:'#ff5b5b',toneMapped:false}));
    beacon.position.set(.16,1.67,.36); body.add(beacon);
    const lamps = kit(); for (const [x,c] of [[-.12,'#4df3ff'],[-.06,'#58f0a0'],[0,'#4df3ff']]) lamps.add(new THREE.SphereGeometry(.014,8,6),c,[x,.985,.443]);
    lamps.add(box(.2,.03,.01,.004),'#4df3ff',[-.02,.91,.442]);
    body.add(lamps.mesh(new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}),{cast:false,receive:false}));

    // The helmet, its dark visor, two lit eyes and a headset over the top.
    const head = new THREE.Group(); head.position.set(0,1.27,0); body.add(head);
    const R = .4, shell = kit();
    shell.add(new THREE.SphereGeometry(R,44,32),SUIT,[0,.33,0],[0,0,0],[1,.95,1]).add(new THREE.TorusGeometry(.3,.032,14,52),'#d7def2',[0,.33,-.277],[.04,0,0],[1,.8,1]);
    head.add(shell.mesh(gloss));
    const visor = new THREE.Mesh(new THREE.SphereGeometry(.305,40,28),new THREE.MeshPhysicalMaterial({color:'#070b20',roughness:.12,metalness:.2,clearcoat:1,clearcoatRoughness:.06,envMapIntensity:1.5}));
    visor.position.set(0,.33,-.215); visor.scale.set(1,.8,.76); head.add(visor);
    const cans = kit();
    cans.add(new THREE.TorusGeometry(.425,.026,12,44,PI),'#ff6f55',[0,.35,.03]);
    for (const s of [-1,1]) cans.add(new THREE.CylinderGeometry(.13,.13,.085,28),'#ff6f55',[s*.425,.32,.03],[0,0,PI/2]).add(new THREE.TorusGeometry(.105,.032,12,30),'#2a2148',[s*.385,.32,.03],[0,PI/2,0]).add(new THREE.CylinderGeometry(.075,.075,.012,24),'#ffd9b0',[s*.472,.32,.03],[0,0,PI/2]);
    cans.add(tube([[-.43,.27,-.02],[-.42,.13,-.2],[-.27,.075,-.4]],.0115,14,8),'#2a2148').add(new THREE.SphereGeometry(.03,12,10),'#2a2148',[-.26,.073,-.41],[0,0,0],[1.3,.8,.8]);
    head.add(cans.mesh(gloss));
    const lit = new THREE.MeshBasicMaterial({color:'#7df6ff',toneMapped:false,transparent:true,opacity:.98});
    const open = [], happy = [], eyes = new THREE.Group(); head.add(eyes);
    for (const s of [-1,1]) {
        const eye = new THREE.Mesh(new THREE.CapsuleGeometry(.03,.045,8,16),lit), smile = new THREE.Mesh(new THREE.TorusGeometry(.046,.015,8,20,PI),lit);
        for (const m of [eye,smile]) { m.position.set(s*.098,.345,-.437); m.rotation.y = -s*.26; m.scale.z = .35; eyes.add(m); }
        smile.position.y = .33; open.push(eye); happy.push(smile);
    }

    // Arms are two bones each; the elbow follows from the hand.
    const arms = [-1,1].map(s => {
        const upper = kit().add(new THREE.CapsuleGeometry(.09,UPPER-.06,8,18),SUIT).add(new THREE.TorusGeometry(.091,.016,8,24),TRIM,[0,.04,0],[PI/2,0,0]).mesh(matte);
        const lower = kit().add(new THREE.CapsuleGeometry(.08,LOWER-.08,8,18),SUIT).add(new THREE.TorusGeometry(.081,.02,8,24),FOLD,[0,LOWER/2-.05,0],[PI/2,0,0]).mesh(matte);
        const joint = kit().add(new THREE.SphereGeometry(.093,16,12),FOLD).mesh(matte), cap = kit().add(new THREE.SphereGeometry(.122,20,14),SUIT).mesh(matte);
        const glove = kit().add(box(.12,.12,.055,.025),DARK,[0,.055,0]).add(new THREE.CapsuleGeometry(.021,.05,6,10),DARK,[-s*.075,.045,0],[0,0,s*.75]);
        for (let i=0;i<4;i++) glove.add(new THREE.CapsuleGeometry(.0185,.05,6,10),DARK,[-.045+i*.03,.145-abs(i-1.5)*.008,0],[0,0,(1.5-i)*.09]);
        const hand = glove.mesh(matte), shoulder = V(s*.29,1.13,.01);
        cap.position.copy(shoulder); body.add(upper,lower,joint,cap,hand);
        return {s,upper,lower,joint,hand,shoulder,tip:V(),bend:V(),typing:V(s*.2,1.1,-.6),rest:V(s*.27,.83,-.36),wave:V(.52,1.72,-.2)};
    });
    const pole = V(), target = V(), aim = new THREE.Quaternion(), flat = new THREE.Quaternion(), euler = new THREE.Euler();

    // turn: 0 at the desk, 1 facing the visitor. greet: how far the hand is raised.
    function pose({time=0,turn=1,greet=1,look=[0,0],blink=0}) {
        const round = ease(turn), up = ease(greet)*round, still = 1-round;
        body.rotation.y = FACING*round;
        body.position.y = sin(time*1.7)*.004;
        for (const arm of arms) {
            const {s} = arm, tap = max(0,sin(time*(s > 0 ? 11 : 9.3)+s))*max(0,sin(time*.9+s*.4)+.55);
            target.copy(arm.typing); target.x += sin(time*2.1+s)*.05; target.y += .015+tap*.034; target.z += cos(time*1.6+s*2)*.02;
            target.lerp(arm.rest,round);
            if (s > 0) { arm.wave.x = .53+sin(time*8.4)*.075; target.lerp(arm.wave,up); target.y += sin(PI*up)*.02; }
            pole.set(s*1.1,-.75+(s > 0 ? up*.15 : 0),.35);
            elbow(arm.shoulder,target,UPPER,LOWER,pole,arm.bend);
            arm.joint.position.copy(arm.bend);
            reach(arm.upper,arm.shoulder,arm.bend); reach(arm.lower,arm.bend,target);
            arm.hand.position.copy(target);
            // Palms down at the keys and on the knees, palm out in greeting.
            flat.setFromEuler(euler.set(-PI/2-.12+(1-still)*.25,0,s*.12));
            if (s > 0 && up) aim.setFromEuler(euler.set(.08,-.25,-sin(time*8.4)*.34-.12)), flat.slerp(aim,up);
            arm.hand.quaternion.copy(flat);
        }
        head.rotation.set(-.05+look[1]*.3+still*.12+sin(time*1.3)*.012,-look[0]*(.5+still*.25)+still*sin(time*.55)*.16-round*.32,round*(.07+sin(time*2)*.015*up));
        head.position.y = 1.27+sin(time*1.7)*.006;
        const glad = up > .5;
        open.forEach(m => { m.visible = !glad; m.scale.y = max(.08,1-blink); });
        happy.forEach(m => m.visible = glad);
        beacon.material.color.setScalar(1).set(sin(time*2.6) > .2 ? '#ff5b5b' : '#5a1f2c');
    }
    pose({});
    return {root,body,head,pose};
}
