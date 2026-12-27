// Ship and astronaut share map space. Only the meshes use metres locally.
import { makeBody, HORIZON } from './gravity.mjs';
import * as THREE from '../vendor/three/three.module.min.js';
import { kit, tube } from '../workshop/kit.mjs';
import { astronaut, suitLight } from './suit.mjs';

const { lerp, smoothstep:ramp }=THREE.MathUtils;
const { sin, cos, PI }=Math;
const steel='#596878', dark='#172333', black='#090f19', tile='#99a6b4', gold='#ffaa35';
const plate=(k,c,x,y,z,w,h,d,angle=0)=>k.add(new THREE.BoxGeometry(w,h,d),c,[x,y,z],[0,0,angle]);

function airlock(mat,lit) {
    const root=new THREE.Group(), hull=kit(), lights=kit(), doors=[];
    // Deck, central runners and the bevelled lip of the ramp.
    plate(hull,dark,0,-1.08,1.1,4.5,.16,3.6);
    for(let i=0;i<11;i++){
        const z=-.51+i*.29;
        plate(hull,'#2e3d50',0,-1.004,z,1.35,.024,.267);
        for(let j=-2;j<=2;j++)plate(hull,dark,0,-.99,z+j*.044,1.15,.004,.009);
    }
    for(const s of [-1,1]){
        plate(hull,black,s*2.18,.37,1,.32,3.1,4);
        plate(hull,steel,s*1.79,.37,-.84,1.43,3.45,.28);
        for(let j=0;j<9;j++)plate(hull,black,s*1.83,-.78+.27*j,-.69,.42,.014,.038);
        plate(hull,dark,s*1.48,.35,-.645,.61,2.87,.11);
        for(let i=0;i<5;i++){
            const z=-.55+i*.72;
            // Bulkheads and recessed strip lighting on either side of the ramp.
            plate(hull,steel,s*1.96,.3,z,.21,2.78,.21);
            plate(hull,dark,s*1.61,-.66,z,1.05,.24,.25,s*.79);
            plate(hull,black,s*1.61,-.66,z+.131,.97,.074,.022,s*.79);
            plate(hull,steel,s*1.59,1.36,z,1.1,.28,.28,-s*.77);
            plate(lights,'#9fdcff',s*1.84,.49,z,.022,1.06,.08);
            plate(hull,i%2?steel:black,s*1.44,.01+i*.27,-.57,.31,.215,.08);
            plate(lights,i===4?'#ffa030':'#72cffa',s*1.44,.01+i*.27,-.522,.15,.017,.023);
        }
        plate(hull,black,s*1.097,.25,-.69,.163,2.65,.32);
        plate(hull,tile,s*1.035,.25,-.5,.065,2.59,.068);
        plate(hull,dark,s*.92,1.32,-.62,.77,.24,.41,-s*.77);
        plate(hull,tile,s*.92,1.32,-.4,.72,.051,.05,-s*.77);
        plate(hull,dark,s*.95,-.85,-.62,.68,.22,.41,s*.77);
        plate(hull,tile,s*.95,-.85,-.4,.65,.048,.04,s*.77);
        plate(lights,'#c6f5ff',s*1.06,.31,-.45,.028,1.68,.022);
        plate(hull,gold,s*.76,-.986,.95,.075,.026,3.18);
        for(let i=0;i<8;i++)plate(lights,'#ff9844',s*.9,-.98,-.51+i*.4,.056,.036,.22);
        hull.add(tube([[s*1.24,-.56,-.48],[s*1.24,-.45,-.33],[s*1.24,.75,-.33],[s*1.24,.86,-.48]],.026),gold);
        // The hatches slide behind the jambs.
        const door=kit();
        plate(door,dark,s*.64,.3,-1.13,1.29,3.05,.18);
        plate(door,steel,s*.57,.3,-1.007,.96,2.42,.07);
        plate(door,black,s*.13,.3,-.944,.125,2.45,.07);
        plate(door,gold,s*.061,.3,-.935,.017,2.54,.042);
        for(let i=0;i<7;i++)plate(door,dark,s*.64,-.73+i*.32,-.965,.86,.016,.04);
        // The outside of each retracting leaf carries a recessed panel,
        // a pressure seal and an interrupted amber stripe.
        plate(door,steel,s*.66,.3,-1.23,1.13,2.91,.045);
        plate(door,black,s*.66,.29,-1.267,.88,2.55,.032);
        for(let i=0;i<5;i++)
            plate(door,i===1?tile:steel,s*.66,-.69+i*.486,-1.29,.76,.44,.023);
        for(let i=0;i<6;i++)
            plate(door,dark,s*.66,.65+i*.058,-1.308,.52,.024,.018);
        plate(door,gold,s*.155,.3,-1.275,.052,2.77,.028);
        plate(door,gold,s*.66,-.17,-1.311,.76,.13,.02);
        plate(lights,'#96dcff',s*.53,1.62,-1.015,.71,.064,.065);
        const panel=door.mesh(mat);doors.push(panel);root.add(panel);
    }
    // Recessed grilles above the hatch.
    for(const s of [-1,1])for(let j=0;j<12;j++)
        plate(hull,black,s*(.86+.07*j),1.6,-.495,.045,.164,.06);
    plate(hull,black,0,1.91,1,4.5,.33,4);
    plate(hull,steel,0,1.644,-.706,4,.44,.4);
    plate(lights,'#cdf8ff',0,1.468,-.476,1.55,.035,.039);
    // Contact shadows stay on the deck as the boots leave it.
    const shadow=new THREE.Mesh(new THREE.PlaneGeometry(1.38,1.38),new THREE.ShaderMaterial({
        uniforms:{lift:{value:0}},transparent:true,depthWrite:false,
        vertexShader:`varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`uniform float lift;varying vec2 p;void main(){
          vec2 foot=vec2(abs(p.x)-.153,p.y-.03)*vec2(9.,5.);
          float contact=exp(-dot(foot,foot))*.85+.56*exp(-dot(p,p)*8.);
          gl_FragColor=vec4(.002,.004,.009,min(.95,contact)*(1.-lift));
        }`
    }));
    shadow.rotation.x=-PI/2;shadow.position.y=-.983;
    root.add(hull.mesh(mat),lights.mesh(lit),shadow);
    return {root,shadow,open(k){doors.forEach((d,i)=>d.position.x=(i?1:-1)*1.32*k)}};
}

const HATCH = .46, METRE = .046, UP = new THREE.Vector3(0,1,0), V = () => new THREE.Vector3();
const { clamp } = THREE.MathUtils;

// Dust suspended around the pilot, crossed at the actual relative velocity.
// Wrap each particle independently in a small moving volume.
function particles() {
    const count=280, a=new Float32Array(count*6);
    let seed=711;
    for(let i=0;i<a.length;i+=6) for(let j=0;j<3;j++) {
        seed=seed*16807%2147483647;
        a[i+j]=a[i+j+3]=seed/2147483647;
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(a,3));
    const uniforms={eye:{value:V()},travel:{value:V()}};
    const m=new THREE.ShaderMaterial({
        uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
        vertexShader:`uniform vec3 eye,travel;varying float glow;
          void main(){
            vec3 delta=mod(position*3.-eye+1.5,3.)-1.5;
            float r=length(delta),tail=float(gl_VertexID%2);
            glow=(1.-smoothstep(.65,1.5,r))*smoothstep(.21,.42,r)*(1.-.86*tail);
            gl_Position=projectionMatrix*viewMatrix*vec4(eye+delta+travel*tail,1.);
          }`,
        fragmentShader:`varying float glow;void main(){gl_FragColor=vec4(.86,.84,.85,.6*glow);}`
    });
    const streaks=new THREE.LineSegments(g,m);
    streaks.frustumCulled=false;streaks.renderOrder=9;
    return streaks;
}

// Thrust points in the direction of acceleration. Exhaust goes the other way.
function nozzle(){
    const mesh=new THREE.Mesh(new THREE.ConeGeometry(.022,.39,12,1,true).translate(0,.195,0),
        new THREE.ShaderMaterial({
            transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
            side:THREE.DoubleSide,
            vertexShader:`varying float f;void main(){f=1.-uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
            fragmentShader:`varying float f;void main(){gl_FragColor=vec4(mix(vec3(.17,.46,1.5),vec3(.8,1.7,2.),f),f*f);}`
        }));
    mesh.renderOrder=9;
    return mesh;
}

export function makeJump({scene,camera,flyer,list}) {
    const rig=new THREE.Group(), open={value:0}, mat=suitLight(open);
    const lit=new THREE.MeshBasicMaterial({vertexColors:true,color:new THREE.Color(2.2,2.2,2.2)});
    const actor=astronaut(mat,lit), hatch=airlock(mat,lit), dust=particles();
    const hero=actor.root, deck=hatch.root, jets=[nozzle(),nozzle()];
    hero.scale.setScalar(METRE);deck.scale.setScalar(METRE);
    rig.add(hero,deck,dust,...jets);scene.add(rig);rig.visible=false;
    const suit=makeBody(list), ship=makeBody(list), hull=flyer.ship;
    const forward=V(), right=V(), up=V(), thrust=V(), launchDirection=V(), tmp=V(), local=V(), aim=V();
    const basis=new THREE.Matrix4(), target=new THREE.Quaternion(), travel=new THREE.Quaternion();
    const orbit=new THREE.Quaternion(), lean=new THREE.Quaternion(), angles=new THREE.Euler(0,0,0,'ZXY');
    let age=0, charge=0, held=false, queued=false, releaseTime=0, stage='off';
    let assist=false, bank=0, pitch=0, rollRate=0, pitchRate=0, side=false, view=0, distance=0, burn=0;
    const state={suit,ship,hero,deck,rig,get stage(){return stage},get charge(){return charge},
        get thrust(){return burn},
        // Which way the suit is going, as a turn about the vertical.
        get heading(){forward.set(0,0,-1).applyQuaternion(travel);return Math.atan2(-forward.x,-forward.z)},
        get side(){return side},get assist(){return assist},get held(){return held}};

    // Snapshot the pilot's state at the airlock. While choosing the jump,
    // ship and suit share the same rest frame. Release resumes both bodies.
    function start(piloting) {
        age=charge=releaseTime=bank=pitch=rollRate=pitchRate=view=burn=0;
        queued=held=side=assist=false;stage='deck';rig.visible=false;deck.visible=true;
        if(piloting)ship.reset(hull.position,flyer.vel);
        else {
            // Stand clear of the planetary plane.
            const az=Math.atan2(camera.position.x,camera.position.z), p=tmp.set(sin(az),.42,cos(az)).setLength(24);
            ship.reset(p,right.crossVectors(UP,p).setLength(.32));
        }
        // The hatch opens on the hole, whichever way the ship was flying: it
        // swings its stern round while the airlock is still shut (update).
        deck.quaternion.setFromRotationMatrix(basis.lookAt(ship.position,aim.set(0,0,0),UP));
        launchDirection.set(0,0,-1).applyQuaternion(deck.quaternion);
        deck.position.copy(ship.position).addScaledVector(launchDirection,HATCH);
        travel.copy(deck.quaternion);
        suit.reset(deck.position,ship.velocity);
        distance=3.35;
    }

    function press(){
        if(stage==='deck' && !queued)held=true;
    }
    function release(){
        if(!held)return;
        held=false;queued=true;
    }
    function cancelHold(){held=false;if(!queued)charge=0;}
    function changeView(){
        if(stage==='off')return;
        side=!side;
        // Switch between the airlock and an exterior observer. Sweeping
        // through the solid bulkhead while on deck would clip the cabin.
        if(stage==='deck') {
            view=side?PI-.12:0;
            distance=side?6.8:3.35;
        }
    }
    function homeBurn(){
        if(stage!=='space')return;
        assist=!assist;
        if(assist)side=false;
    }
    function hide(){
        if(stage==='off')return;
        stage='off';rig.visible=false;camera.near=.05;flyer.end();
    }

    function pushOff(){
        // This is a one-time impulse, independent of the following camera.
        const impulse=(2.3+2.7*charge)*METRE;
        suit.velocity.copy(ship.velocity).addScaledVector(launchDirection,impulse)
            .addScaledVector(up.set(0,1,0).applyQuaternion(deck.quaternion),(.8+.91*charge)*METRE);
        stage='space';
        flyer.coast();
    }

    function guide(dt,input) {
        const free=ramp(suit.elapsed,.36,.68);
        right.set(1,0,0).applyQuaternion(travel);
        up.set(0,1,0).applyQuaternion(travel);
        forward.set(0,0,-1).applyQuaternion(travel);
        // The jets change velocity. Letting go leaves the lateral component intact.
        thrust.copy(right).multiplyScalar(input.x).addScaledVector(up,input.y).clampLength(0,1)
            .multiplyScalar(2.85).addScaledVector(forward,input.boost?4.6:0).multiplyScalar(free);
        // Realistic leg speeds at the sill. The pack supplies the rest
        // of the launch impulse over a short burn as the boots clear it.
        const burnTime=.55;
        const fired=Math.max(0,Math.min(dt,burnTime-suit.elapsed));
        if(fired>0)thrust.addScaledVector(launchDirection,(1.16+1.79*charge)*fired/(dt*burnTime));
        if(input.x||input.y||input.boost||input.brake)assist=false;
        if(assist && free>0) {
            // Cancel transverse velocity and accelerate inwards. Limited
            // acceleration still allows a fast flyby or a planet intercept.
            aim.copy(suit.position).normalize().negate();
            const closing=Math.max(4.8,aim.dot(suit.velocity));
            thrust.copy(aim).multiplyScalar(closing).sub(suit.velocity)
                .multiplyScalar(3).clampLength(0,5.5).multiplyScalar(free);
        }
        const brake=input.brake && free>.5;
        const hit=suit.step(dt,thrust,brake);
        if(brake)thrust.copy(suit.velocity).negate().clampLength(0,1).multiplyScalar(6);
        burn=thrust.length();
        ship.step(dt);
        hull.position.copy(ship.position);
        deck.position.copy(ship.position).addScaledVector(launchDirection,HATCH);
        if(hit)return hit;

        // Transport the travel frame with the velocity vector. Avoid a flip
        // at the poles and do not snap round while braking to a standstill.
        const speed=suit.velocity.length();
        if(speed>.025) {
            aim.copy(suit.velocity).normalize();
            target.setFromUnitVectors(forward,aim).multiply(travel);
            travel.rotateTowards(target,dt*free*Math.min(2.25,target.angleTo(travel)*4.2));
        }
        // Damp rotational motion separately from translation. The shoulders
        // lead a steering burn and the legs catch up after the pilot lets go.
        rollRate+=dt*((input.x*free-bank)*27-rollRate*7.5);
        pitchRate+=dt*((input.y*free-pitch)*24-pitchRate*7);
        bank+=rollRate*dt;pitch+=pitchRate*dt;
        return null;
    }

    function update(dt,input) {
        age+=dt;rig.visible=true;camera.near=.007;
        const door=ramp(age,.04,1.12), narrow=1-ramp(camera.aspect,.4,1.06);
        if(stage==='deck'){
            hull.quaternion.copy(deck.quaternion).multiply(target.setFromAxisAngle(UP,PI));
            if(held)charge=Math.min(1,charge+dt/1.15);
            if(queued && door===1) {
                releaseTime+=dt;
                if(releaseTime>=.29)pushOff();
            }
        }
        const airborne=stage==='space';
        if(airborne) {
            const hit=guide(dt,input);
            if(hit)return {hit};
        }
        const elapsed=suit.elapsed, dive=ramp(elapsed,0,.83), extend=ramp(elapsed,.05,.94);
        const clear=suit.position.distanceTo(deck.position)>.33;
        if(!airborne && side && !hull.visible) {
            flyer.coast();
            hull.position.copy(ship.position);
        }
        hull.visible=(side || clear) && !ship.contact;
        deck.visible=(!clear || side) && !ship.contact;
        const brace=(.14+.86*charge)*ramp(age,.07,.4);
        const crouch=lerp(brace,1,ramp(releaseTime,0,.14))*(1-ramp(releaseTime,.14,.29));
        const bend=airborne ? 0 : crouch;
        open.value=door;hatch.open(door);hatch.shadow.material.uniforms.lift.value=airborne?1:0;
        const speed=suit.velocity.length(), radius=suit.position.length();
        const pull=1-ramp(radius,HORIZON,5);
        const airborneTilt=.075*sin(elapsed*1.58)+bank*.09;
        const tucked=clamp(burn*.12+pull*.76,0,1)*dive;
        const spring=ramp(elapsed,0,.19)*(1-ramp(elapsed,.19,.77));
        actor.pose(age,bend,dive,extend,bank,pitch,tucked,rollRate,spring);
        hero.position.copy(suit.position).addScaledVector(up.set(0,1,0).applyQuaternion(deck.quaternion),-.26*bend*METRE);
        hero.quaternion.copy(travel).multiply(lean.setFromEuler(angles.set(
            -dive*(1.13+airborneTilt+.25*pitch+.19*tucked)-.08*bend-.32*spring,
            dive*(.16*cos(elapsed*1.42)-.29*bank),dive*(.13*sin(elapsed*1.9)-.78*bank))));
        if(airborne && burn>.02) {
            tmp.copy(thrust).normalize().negate();
            jets.forEach((jet,i)=>{
                const sign=i?1:-1;
                actor.pack.localToWorld(jet.position.set(sign*.175,.235,.32));
                // The jets cant out symmetrically to keep the plume clear.
                right.set(sign*.23,0,0).applyQuaternion(hero.quaternion).add(tmp).normalize();
                jet.quaternion.setFromUnitVectors(UP,right);
                jet.scale.set(METRE*1.8,METRE*(1+burn*.23)*(.91+.09*sin(age*45+i)),METRE*1.8);
            });
        }
        for(const jet of jets)jet.visible=airborne && burn>.02;

        // The camera moves independently around a world-space subject.
        // A profile view exposes the departing ship and the curved trajectory.
        const departure=side ? 1-ramp(elapsed,.41,1.38) : 0;
        const angle=side ? lerp(2.16,PI-.12,departure) : 0;
        view=lerp(view,angle,1-Math.exp(-dt*4.2));
        // Keep the core in the top of the frame during an approach, even
        // in portrait. The camera correction never influences the controls.
        aim.copy(suit.position).normalize().negate();
        forward.set(0,0,-1).applyQuaternion(travel);
        const focus=ramp(aim.dot(forward),.68,.96)*dive*(.55+.34*narrow);
        target.setFromUnitVectors(forward,aim);
        orbit.identity().slerp(target,focus).multiply(travel)
            .multiply(target.setFromAxisAngle(UP,view));
        const profile=sin(view*.8);
        const wanted=3.28+.52*narrow+departure*3.52+dive*(.39+.73*narrow+profile*.67)+Math.min(speed*.042,.42)*dive;
        distance=lerp(distance,wanted,1-Math.exp(-dt*6));
        const lift=lerp(.52,1.37+.29*narrow+.28*pitch,dive)+departure*.57;
        local.set(.26*(1-narrow)+dive*(bank*.56-.42),lift,distance).multiplyScalar(METRE).applyQuaternion(orbit);
        camera.position.copy(suit.position).add(local);
        aim.set(0,lerp(.058,.46+.15*narrow-.27*profile,dive),0).multiplyScalar(METRE).applyQuaternion(orbit).add(suit.position);
        up.set(0,1,0).applyQuaternion(orbit);
        camera.quaternion.setFromRotationMatrix(basis.lookAt(camera.position,aim,up));
        camera.rotateZ(-bank*.17*dive);
        mat.uniforms.core.value.copy(suit.position).normalize().negate();
        mat.uniforms.inSpace.value=dive;
        dust.visible=airborne;
        dust.material.uniforms.eye.value.copy(camera.position);
        dust.material.uniforms.travel.value.copy(suit.velocity).multiplyScalar(-.011).clampLength(0,.1);
        return {fov:50+5*narrow+Math.min(11,speed*1.1)*dive+pull*18,warp:pull**3*.34,
            dark:1-ramp(age,0,.19)+1-ramp(radius,HORIZON,1.94)};
    }

    return {state,start,press,release,cancelHold,changeView,homeBurn,hide,update};
}
