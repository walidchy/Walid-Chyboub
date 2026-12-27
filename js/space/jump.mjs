// Rear airlock and chase camera. Metres in the cabin, map units outside.
// The rig rides with the camera, so the pilot stays in frame through a roll.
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

export function makeJump(camera) {
    const rig=new THREE.Group(), open={value:0}, mat=suitLight(open);
    const lit=new THREE.MeshBasicMaterial({vertexColors:true,color:new THREE.Color(2.2,2.2,2.2)});
    const actor=astronaut(mat,lit), hatch=airlock(mat,lit);
    rig.scale.setScalar(.16); rig.visible=false;
    rig.add(actor.root,hatch.root);camera.add(rig);
    let bank=0, lift=0;
    function hide(){
        rig.visible=false;bank=lift=0;
    }
    function update(t,dt,x,y) {
        rig.visible=true;
        const door=ramp(t,.08,1.29), push=ramp(t,1.5,2.15), dive=ramp(t,1.48,3.06);
        const spread=ramp(t,1.69,3.35), pull=ramp(t,5.1,7.32);
        const crouch=ramp(t,.97,1.62)*(1-ramp(t,1.62,1.99));
        open.value=door;
        // The suit bends at the hips and knees before pushing off the deck.
        const settle=1-Math.exp(-dt*4);
        bank=lerp(bank,x,settle);lift=lerp(lift,y,settle);
        actor.pose(t,crouch,dive,spread,bank);
        const hero=actor.root, aspect=camera.aspect, narrow=1-ramp(aspect,.42,1.05);
        const h=2*Math.tan(camera.fov*PI/360);
        const distance=lerp(3.24+narrow*.34,3.35+narrow*1.09,dive)+pull*6;
        const span=distance*h;
        const dx=lerp(-.115+narrow*.107,(.07+bank*.17+.034*sin(t*1.42))*(1-narrow*.71),dive);
        const dy=lerp(-.03,-.127+.045*lift+.014*sin(t*2),dive);
        hero.position.set(span*dx*(1-pull),span*dy*(1-pull)-.267*crouch+.12*sin(push*PI),-distance);
        hero.rotation.set(-dive*(.99+.065*sin(t*1.7)+.1*lift)-pull*.38,
            -.07+dive*(.43+.12*cos(t*1.6)-bank*.49),
            dive*(.25+.18*sin(t*1.52)-bank*.63)+pull*.85,'ZXY');
        // The camera crosses the threshold after the astronaut has cleared it.
        const deck=hatch.root;
        deck.position.set(lerp(-.115+narrow*.107,0,dive)*span,-.03*span,-distance+Math.max(0,t-1.43)**2*2.43);
        deck.visible=t<3.48;
        if(deck.visible) {
            hatch.open(door);
            hatch.shadow.material.uniforms.lift.value=push;
        }
        hero.scale.setScalar(1-ramp(t,6.57,7.29));
        hero.visible=t<7.29;
    }
    return {rig,update,hide};
}
