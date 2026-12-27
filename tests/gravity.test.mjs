import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Scene, PerspectiveCamera, Vector3 } from '../js/vendor/three/three.module.min.js';
import { MU, HORIZON, STEP, EDGE, makeBody } from '../js/space/gravity.mjs';
import { makeJump } from '../js/space/jump.mjs';

const v=(...xyz)=>new Vector3(...xyz);
const energy=b=>b.velocity.lengthSq()/2-MU/b.position.length();

test('Free fall accelerates and the event horizon ends flight',()=>{
    const body=makeBody();
    body.reset(v(0,0,24),v(0,0,-1.4));
    assert.equal(body.path(),'Capture');
    const initial=energy(body);
    body.step(5);
    assert.ok(body.velocity.z<-2);
    assert.ok(Math.abs(initial-energy(body))<1e-5);
    assert.deepEqual(body.step(9),{type:'horizon'});
    assert.ok(body.position.length()<=HORIZON);
    const end=body.elapsed;
    body.step(1);
    assert.equal(body.elapsed,end);
});

test('A circular orbit stays bound across many passes and different frame rates',()=>{
    function orbit(fps) {
        const body=makeBody();
        body.reset(v(12,0,0),v(0,Math.sqrt(MU/12),0));
        for(let n=0;n<fps*150;n++)body.step(1/fps);
        assert.equal(body.contact,null);
        assert.equal(body.path(),'Orbit');
        assert.ok(Math.abs(body.position.length()-12)<.0001);
        return body;
    }
    const a=orbit(30),b=orbit(144);
    assert.ok(a.position.equals(b.position)&&a.velocity.equals(b.velocity));
});

test('Cutting power preserves momentum, braking reduces it and a flyby can escape',()=>{
    const b=makeBody();
    b.reset(v(24,0,0),v(-2,0,0));
    b.step(1,v(0,4,0));
    assert.equal(b.path(),'Flyby');
    b.step(1);
    assert.ok(b.velocity.y>3.8);
    b.step(.1,null,true);
    assert.ok(b.velocity.y<3.6);
    assert.equal(b.step(40).type,'escape');
    assert.ok(b.position.length()>=EDGE&&b.position.dot(b.velocity)>0);
});

test('A planet diverts the suit and touching it selects that specific world',()=>{
    const b=makeBody([{pos:v(0,0,12),r:1},{pos:v(16,.5,0),r:1}]);
    b.reset(v(20,0,0),v(-3,0,0));
    assert.ok(b.gravity.y>0);
    assert.deepEqual(b.step(2),{type:'world',index:1});
});

test('The way ahead on the chart ends where the suit does, and looking ahead moves nothing',()=>{
    const worlds=[{pos:v(16,.5,0),r:1}];
    for(const [at,drift,list] of [[v(0,0,24),v(0,0,-1.4),[]],[v(20,0,0),v(-3,0,0),worlds],[v(12,0,0),v(0,Math.sqrt(MU/12),0),[]],[v(14,1,3),v(-1,.4,2.4),[]]]) {
        const body=makeBody(list);body.reset(at,drift);
        const before=[body.position,body.velocity,body.gravity].map(x=>x.clone());
        const ahead=body.foresee(12,.2);
        [body.position,body.velocity,body.gravity].forEach((x,i)=>assert.ok(x.equals(before[i])));
        assert.deepEqual(ahead.points.slice(0,2),[at.x,at.z]);
        assert.equal(ahead.end,body.step(12)?.type??null);
        // Seen from above it ends beside the place that the flight itself reaches.
        const [x,z]=ahead.points.slice(-2);
        assert.ok(Math.hypot(x-body.position.x,z-body.position.z)<.6,x+','+z+' and '+body.position.toArray());
    }
});

function launch(charge=0,drift=null) {
    const camera=new PerspectiveCamera(50,1.5,.05,600);
    camera.position.set(2,8,30);
    const flyer={ship:new Group(),vel:drift,coast(){},end(){}};
    flyer.ship.position.set(0,8,-24);
    const jump=makeJump({scene:new Scene(),camera,flyer,list:[]});
    jump.start(!!drift);
    function run(t,x=0) {
        const input={x,y:0,boost:false,brake:false};
        for(let n=Math.round(t/STEP);n>0;n--)if(jump.update(STEP,input).hit)break;
    }
    run(1.3);jump.press();run(charge);jump.release();run(.3);
    return {jump,run,camera,...jump.state};
}

test('A stronger push reaches the core sooner. Changing view cannot change the trajectory',()=>{
    const a=launch(),b=launch(1.2),c=launch();
    c.jump.changeView();
    for(const f of [a,b,c])f.run(10);
    assert.equal(a.suit.contact.type,'horizon');
    assert.equal(b.suit.contact.type,'horizon');
    assert.ok(b.suit.elapsed+2<a.suit.elapsed);
    assert.ok(a.suit.position.equals(c.suit.position)&&a.suit.velocity.equals(c.suit.velocity));
    assert.ok(a.camera.position.distanceTo(c.camera.position)>.1);
});

test('The first impulse is relative to the ship, then the pack fires and the two coast apart',()=>{
    const a=launch(.6,v(3,0,-.25)),b=launch(.6,v(0,0,0));
    assert.ok(Math.abs(a.suit.velocity.x-b.suit.velocity.x-3)<.001);
    assert.ok(a.suit.velocity.distanceTo(a.ship.velocity)<.4);
    a.run(1);
    assert.ok(a.suit.position.distanceTo(a.ship.position)>1.5);
    assert.equal(a.jump.state.thrust,0);
});

test('Steering overrides a guided return without teleporting or resetting the velocity',()=>{
    const f=launch();
    f.run(1);f.run(.5,1);f.run(9);
    assert.equal(f.suit.contact,null);
    const before=f.suit.velocity.clone();
    f.jump.homeBurn();f.run(STEP);
    assert.ok(f.jump.state.assist);
    assert.ok(f.suit.velocity.distanceTo(before)<.1);
    f.run(.05,-1);
    assert.equal(f.jump.state.assist,false);
    f.jump.homeBurn();f.run(15);
    assert.equal(f.suit.contact.type,'horizon');
});
