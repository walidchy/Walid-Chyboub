// The ship of the Star Map: its hull, engines, trail and the dust that streaks
// past; how it launches, flies and lands; and the pilot's instruments.
// galaxy.mjs owns the mode and the keys, and calls in here once a frame.
//
// The flight has mass. The main engine pushes along the nose, weaker thrusters hold
// the ship on its heading, and both have a limit. Let go and the ship glides on. The
// hole pulls by the same law as on the astronaut (gravity.mjs), everywhere, and close
// to it there comes a point where cruise power is not enough, then one where boost is not.
import * as THREE from '../vendor/three/three.module.min.js';
import { kit, box } from '../workshop/kit.mjs';
import { MU } from './gravity.mjs';
const { lerp, clamp, smoothstep } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, UP = V(0, 1, 0);
export const LAUNCH = 2.7, CRUISE = 10, BOOST = 2.1, WELL = 13;
// The ship beside the worlds, the ball that stands for its hull, and where the map ends.
const HOLE = V();
export const SCALE = .4, HULL = .22, RIM = 52;
// What the engines can do, in map units per second squared: ahead, ahead on boost, sideways and back.
const POWER = 12, BURN = 26, SIDE = 10, RETRO = 15, TICK = 1 / 60;

/* ---------- hull ---------- */
function buildShip(U) {
  const ship = new THREE.Group(), body = new THREE.Group(); ship.add(body);
  const hull = new THREE.MeshStandardMaterial({ color: '#c9d6ee', metalness: .55, roughness: .34, flatShading: true, side: THREE.DoubleSide });
  const dark = new THREE.MeshStandardMaterial({ color: '#1f2c49', metalness: .5, roughness: .5, flatShading: true, side: THREE.DoubleSide });
  const glass = new THREE.MeshStandardMaterial({ color: '#0a1630', emissive: '#4d8fe6', emissiveIntensity: .6, metalness: .9, roughness: .12 });
  const lit = c => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.4) });
  const put = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); body.add(m); return m; };
  const plate = (pts, depth) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: false });
  // A faceted spindle, flattened, with its nose toward -z.
  put(new THREE.LatheGeometry([[.001, -.74], [.04, -.6], [.088, -.38], [.118, -.1], [.122, .14], [.098, .33], [.06, .4]].map(([r, z]) => new THREE.Vector2(r, -z)), 10).rotateX(-Math.PI / 2).scale(1, .66, 1), hull);
  put(new THREE.SphereGeometry(1, 12, 8).scale(.062, .05, .19), glass, 0, .058, -.24);
  put(plate([[-.05, -.3], [.05, -.3], [.085, .36], [-.085, .36]], .02).rotateX(Math.PI / 2), dark, 0, -.062, 0);
  const tips = [];
  for (const s of [-1, 1]) {
    const wing = put(plate([[.08, -.16], [.3, .1], [.66, .3], [.66, .4], [.34, .36], [.09, .38]], .022).rotateX(Math.PI / 2).translate(0, .011, 0), hull); wing.scale.x = s; wing.rotation.z = -s * .07;
    const stripe = put(plate([[.2, .06], [.3, .14], [.62, .32], [.6, .34], [.28, .2]], .004).rotateX(Math.PI / 2).translate(0, .016, 0), dark); stripe.scale.x = s; stripe.rotation.z = -s * .07;
    const fin = put(plate([[.08, 0], [.4, 0], [.46, .2], [.36, .2]], .014).rotateY(-Math.PI / 2), hull, s * .13, .035, 0); fin.rotation.z = -s * .42;
    put(new THREE.CylinderGeometry(.052, .064, .34, 10).rotateX(Math.PI / 2), dark, s * .2, -.012, .26);
    put(new THREE.TorusGeometry(.058, .012, 6, 18), hull, s * .2, -.012, .09);
    put(new THREE.TorusGeometry(.056, .009, 6, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color('#8fc2ff').multiplyScalar(1.15) }), s * .2, -.012, .435);
    tips.push(put(new THREE.SphereGeometry(.015, 8, 6), lit(s < 0 ? '#ff5a4a' : '#5dffa8'), s * .66, -.034, .35));
  }
  tips.push(put(new THREE.SphereGeometry(.012, 8, 6), lit('#ffffff'), 0, .03, .4));
  // Aft pressure door, thermally insulated engine collars and wing flaps.
  // One vertex-coloured mesh regardless of the number of fittings.
  const fittings = kit(), carbon = '#172134', aluminium = '#889ab6', brass = '#e89440';
  fittings.add(box(.134,.087,.06,.014),carbon,[0,-.004,.378])
    .add(box(.113,.072,.012,.005),aluminium,[0,-.004,.406])
    .add(box(.092,.055,.008,.003),carbon,[0,-.004,.412]);
  for (const s of [-1,1]) {
    fittings.add(box(.032,.046,.005,.002),aluminium,[s*.021,-.004,.417])
      .add(box(.004,.048,.003,.001),brass,[s*.006,-.004,.42])
      .add(box(.29,.014,.065,.004),carbon,[s*.444,-.018,.339],[0,-s*.1,-s*.07])
      .add(box(.065,.013,.069,.004),brass,[s*.556,-.024,.35],[0,-s*.1,-s*.07]);
    for(let i=0;i<5;i++) {
      const z=.144+i*.063;
      fittings.add(new THREE.TorusGeometry(.056+.002*i,.006,6,20),i===3?brass:aluminium,[s*.2,-.012,z]);
      fittings.add(box(.041,.014,.037,.003),aluminium,[s*(.322+i*.047),-.005-i*.003,.324+i*.005],[0,-s*.1,-s*.07]);
    }
    for(let i=0;i<4;i++) fittings.add(box(.044,.013,.019,.003),carbon,[s*.047,.067,.092+i*.043]);
  }
  body.add(fittings.mesh(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.4})));
  // Two flames that lengthen with the throttle.
  const flame = new THREE.ShaderMaterial({ uniforms: { t: U.t, push: { value: 0 } }, ...add, side: THREE.DoubleSide,
    vertexShader: 'uniform float push;varying float k;varying vec2 q;void main(){vec3 p=position;k=clamp(p.z,0.,1.);q=uv;p.xy*=1.+push*.12;p.z=k*(.1+push*1.2);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader: 'uniform float t,push;varying float k;varying vec2 q;void main(){float d=.74+.26*sin(k*34.-t*46.),f=pow(clamp(1.-k,0.,1.),1.7);vec3 c=mix(vec3(1.25,1.5,1.9),vec3(.09,.34,1.5),smoothstep(0.,.5,k));gl_FragColor=vec4(c*f*d*(.16+min(push,1.6)*.72)*(.88+.12*sin(t*61.+q.x*40.)),1.);}' });
  const cone = new THREE.ConeGeometry(.05, 1, 16, 6, true).rotateX(Math.PI / 2).translate(0, 0, .5);
  for (const s of [-1, 1]) put(cone, flame, s * .2, -.012, .44).renderOrder = 8;
  const fill = new THREE.PointLight('#bcd3ff', 1.2, 4); fill.position.set(.4, 1, 1); ship.add(fill);
  const lamp = new THREE.PointLight('#7fb4ff', 0, 7, 2); lamp.position.set(0, .05, .7); ship.add(lamp);
  ship.visible = false; return { ship, body, push: flame.uniforms.push, lamp, tips };
}

/* ---------- engine trail: a ribbon that follows each engine and cools ---------- */
function makeTrail(n = 46) {
  const pos = new Float32Array(n * 6), m = new Float32Array(n * 4), idx = [], pts = Array.from({ length: n }, () => V()), age = new Float32Array(n), heat = new Float32Array(n);
  for (let i = 0; i < n - 1; i++) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  for (let i = 0; i < n; i++) { m[i * 4] = -1; m[i * 4 + 2] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('m', new THREE.BufferAttribute(m, 2)); g.setIndex(idx);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, vertexShader: 'attribute vec2 m;varying vec2 k;void main(){k=m;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 k;void main(){float e=1.-k.x*k.x;gl_FragColor=vec4(mix(vec3(.1,.3,1.),vec3(.7,.9,1.4),k.y*k.y)*e*e*k.y*.8,1.);}' }));
  mesh.frustumCulled = false; mesh.renderOrder = 8; let count = 0; const d = V(), s = V(), c = V();
  mesh.reset = () => { count = 0; m.fill(0); for (let i = 0; i < n; i++) { m[i * 4] = -1; m[i * 4 + 2] = 1; } g.attributes.m.needsUpdate = true; };
  mesh.feed = (head, dt, power, eye, LIFE = .5) => {
    for (let i = 0; i < count; i++) age[i] += dt;
    if (!count || pts[Math.min(1, count - 1)].distanceToSquared(head) > .02 * SCALE) { for (let i = Math.min(count, n - 1); i > 0; i--) { pts[i].copy(pts[i - 1]); age[i] = age[i - 1]; heat[i] = heat[i - 1]; } count = Math.min(n, count + 1); }
    pts[0].copy(head); age[0] = 0; heat[0] = power;
    for (let i = 0; i < n; i++) {
      const j = Math.min(i, count - 1), a = clamp(1 - age[j] / LIFE, 0, 1) * smoothstep(pts[j].distanceTo(eye), 1.3 * SCALE, 3 * SCALE), w = (.008 + .026 * a) * SCALE; d.subVectors(pts[Math.max(j - 1, 0)], pts[Math.min(j + 1, count - 1)]); c.subVectors(eye, pts[j]); s.crossVectors(d, c); if (s.lengthSq() < 1e-10) s.set(0, 1, 0); s.setLength(w);
      pos[i * 6] = pts[j].x - s.x; pos[i * 6 + 1] = pts[j].y - s.y; pos[i * 6 + 2] = pts[j].z - s.z; pos[i * 6 + 3] = pts[j].x + s.x; pos[i * 6 + 4] = pts[j].y + s.y; pos[i * 6 + 5] = pts[j].z + s.z;
      m[i * 4 + 1] = m[i * 4 + 3] = i < count ? heat[j] * a * a : 0;
    }
    g.attributes.position.needsUpdate = g.attributes.m.needsUpdate = true;
  };
  return mesh;
}

/* ---------- dust: fixed in space, wrapped around the eye, drawn out by speed ---------- */
function makeDust(n) {
  const seed = new Float32Array(n * 2 * 4); for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); seed.set([x, y, z, 0, x, y, z, 1], i * 8); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('m', new THREE.BufferAttribute(seed, 4));
  const dust = new THREE.LineSegments(g, new THREE.ShaderMaterial({ ...add, uniforms: { eye: { value: V() }, vel: { value: V() }, amt: { value: 0 } },
    vertexShader: 'uniform vec3 eye,vel;uniform float amt;attribute vec4 m;varying float k;const float S=16.;void main(){vec3 p=eye+mod(m.xyz*S-eye+S*.5,S)-S*.5;float d=distance(p,eye);p-=vel*m.w;k=amt*(1.-m.w*.85)*smoothstep(S*.5,S*.3,d)*smoothstep(.5,1.6,d);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader: 'varying float k;void main(){gl_FragColor=vec4(vec3(.62,.78,1.)*k,1.);}' }));
  dust.frustumCulled = false; dust.renderOrder = 9; dust.visible = false; return dust;
}

export function makePilot({ scene, camera, U, list, touch, $, hint }) {
  const { ship, body, push, lamp, tips } = buildShip(U), trails = [makeTrail(), makeTrail()], dust = makeDust(touch ? 150 : 300);
  const glow = new THREE.PointLight('#ffffff', 0, 0, 2); scene.add(ship, dust, glow, ...trails);
  const nose = new THREE.Object3D(); nose.rotation.order = 'YXZ';
  const vel = V(), v = V(), u = V(), ahead = V(), slip = V(), carry = V(), way = V(), look = V(), berth = V(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), m4 = new THREE.Matrix4(), tint = new THREE.Color();
  let yaw = 0, pitch = 0, bank = 0, throttle = 0, quiet = 0, launch = null, away = 0, drop = null, puff = null, clock = 0, hurry = 1, surge = 0, jolt = 0, sink = null, rim = RIM, dock = 0;
  // near, dist: the closest world and the way to its ground. rate: how fast the ship's clock runs. course: the world the autopilot flies to.
  // parked: the autopilot has brought the ship beside a world, where it waits, facing it, until someone flies on.
  const state = { near: -1, dist: 99, close: false, R: 99, speed: 0, rate: 1, launching: false, flying: false, course: -1, arrived: -1, host: 0, parked: false, facing: false, impact: 9, mark: null };
  const pad = { x: 0, y: 0, boost: false, brake: false };

  // Where the camera rides: behind and above, further back under thrust, leaning a little into the turn.
  // On a tall screen it keeps further back, so that the wings fit.
  const seat = out => out.set(0, .62, 2.75 + throttle * .34 + surge * .5).multiplyScalar(SCALE * (camera.aspect < 1 ? 1.65 : 1)).applyQuaternion(q.setFromEuler(e.set(nose.rotation.x, nose.rotation.y, bank * .3))).add(nose.position);
  const gaze = out => out.setFromEuler(e.set(nose.rotation.x - (camera.aspect < 1 ? .13 : .05), nose.rotation.y + yaw * .1, bank * .3));
  // Out of the ground: neither the ship nor the camera behind it may be inside a world.
  const clear = (p, gap) => { for (const w of list) { const d = p.distanceTo(w.pos), lim = w.r + gap; if (d < lim) p.sub(w.pos).multiplyScalar(lim / Math.max(d, 1e-4)).add(w.pos); } return p; };

  function begin(calm) {
    end(); const p = camera.position, d = camera.getWorldDirection(v).clone(), heading = Math.atan2(-d.x, -d.z);
    clear(nose.position.copy(p).addScaledVector(d, 2.3).addScaledVector(UP, -.26), .5);
    // A tall screen looks on from further off, and the flight starts there: the edge of the map lies beyond it.
    rim = Math.max(RIM, nose.position.length() + 6);
    // Broadside to the camera, nose toward the arms on one side of the hole, so the galaxy fills the view once the camera is behind.
    const a = Math.atan2(nose.position.z, nose.position.x), aim = [1, -1].map(s => V(Math.cos(a + s * 1.05) * 19, 0, Math.sin(a + s * 1.05) * 19).sub(nose.position)).sort((x, y) => Math.abs(x.dot(d)) - Math.abs(y.dot(d)))[0].normalize();
    if (calm) nose.rotation.set(Math.asin(clamp(d.y, -1, 1)), heading, 0); else nose.rotation.set(Math.asin(clamp(aim.y, -.9, .9)), Math.atan2(-aim.x, -aim.z), 0);
    vel.set(0, 0, 0); carry.set(0, 0, 0); yaw = pitch = bank = throttle = quiet = surge = away = jolt = 0; hurry = 1; state.course = state.arrived = -1; state.parked = false; body.scale.setScalar(1); ship.scale.setScalar(SCALE); ship.visible = dust.visible = true; trails.forEach(t => { t.visible = true; t.reset(); });
    ship.position.copy(nose.position); ship.quaternion.setFromEuler(nose.rotation); state.flying = true;
    launch = calm ? null : { k: 0, p0: p.clone(), q0: camera.quaternion.clone() }; state.launching = !!launch;
    survey(); if (!launch) { seat(camera.position); gaze(camera.quaternion); }
  }
  function end() { sink = null; ship.visible = dust.visible = false; trails.forEach(t => { t.visible = false; }); lamp.intensity = glow.intensity = 0; launch = drop = null; away = 0; body.scale.setScalar(1); state.flying = state.launching = false; state.near = state.course = state.arrived = -1; state.close = false; state.rate = 1; hud(null); }
  // After push-off the vacant hull coasts independently of the suit.
  function coast() {
    end();
    ship.scale.setScalar(1);
    push.value = 0;
  }
  // Past the last orbit nothing holds. The ship goes in ahead of the camera, drawn out into a thread; k runs from 0 to 1.
  function swallow(k) {
    if (!k) { sink = { at: ship.position.clone(), q: ship.quaternion.clone() }; launch = null; state.flying = false; state.course = -1; hud(null); dust.visible = false; trails.forEach(t => { t.visible = false; }); }
    if (!sink) return; if (k >= 1) return end();
    v.copy(sink.at).applyAxisAngle(UP, -k * k * 2.4).multiplyScalar(lerp(1, .98 / sink.at.length(), k * k)); ship.position.copy(v); m4.lookAt(v, HOLE, UP); ship.quaternion.slerpQuaternions(sink.q, q.setFromRotationMatrix(m4), smoothstep(k, 0, .45));
    const long = 1 + 5 * k * k; body.scale.set(1 / Math.sqrt(long), 1 / Math.sqrt(long), long); push.value = throttle * (1 - k); lamp.intensity = glow.intensity = 0; ship.visible = true;
  }
  // Leaving the cockpit: the ship runs on ahead and is gone.
  function depart() { if (!ship.visible || drop) return end(); launch = null; state.flying = state.launching = false; state.course = -1; away = .001; dust.visible = false; hud(null); }
  const skip = () => { if (launch) hurry = 7; };

  /* ---------- autopilot: turns to a world, flies round what is in the way and stops beside it, facing it ---------- */
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), root = x => Math.sign(x) * Math.sqrt(Math.abs(x));
  // It stops where the world shows both its day and its night, on the side the ship comes from.
  const plot = i => {
    state.course = i; state.arrived = -1; state.parked = false; if (i < 0) return;
    const w = list[i], sunward = V().copy(w.pos).normalize().negate(), from = V().subVectors(nose.position, w.pos).normalize(), side = V().crossVectors(sunward, UP).normalize(); if (side.dot(from) < 0) side.negate();
    // The other side, or above, when a neighbour stands in that place.
    const free = () => { v.copy(w.pos).addScaledVector(berth, stand(w)); return Math.min(...list.map(o => o === w ? 9 : v.distanceTo(o.pos) - o.r)); };
    let room = -1; const best = V(); for (const [x, y] of [[.8, .2], [-.8, .2], [.4, .9], [-.4, .9], [.4, -.9]]) { berth.copy(from).multiplyScalar(.5).addScaledVector(sunward, .5).addScaledVector(side, x).addScaledVector(UP, y).normalize(); const f = free(); if (f > room) room = f, best.copy(berth); if (room > 1.6) break; }
    berth.copy(best);
  };
  const stand = w => w.r * 1.5 + .85;
  function round(at, room, far) {
    // How close the straight way comes to an obstacle; the nearer and the closer, the harder the push aside.
    u.subVectors(at, nose.position); const t = u.dot(way); if (t < 0 || t > far) return;
    u.copy(nose.position).addScaledVector(way, t).sub(at); const miss = u.length(); if (miss >= room) return;
    if (miss < .05) u.set(0, 1, 0); else u.divideScalar(miss); u.y += .25; way.addScaledVector(u.normalize(), (room - miss) / Math.max(t * .5, .5)).normalize();
  }
  // The stick that turns the nose toward a direction, and how far off it still is.
  const turnTo = dir => ({ x: root(-clamp(wrap(Math.atan2(-dir.x, -dir.z) - nose.rotation.y) * 2.4 / 1.55, -1, 1)), y: root(clamp((Math.asin(clamp(dir.y, -1, 1)) - nose.rotation.x) * 2.4 / 1.25, -1, 1)) });
  function navigate() {
    const w = list[state.course]; way.copy(w.pos).addScaledVector(berth, stand(w)).sub(nose.position); const gap = way.length(), D = gap; way.divideScalar(D || 1);
    // The gravity well first, then the other worlds. Inside the well the way out comes before the way there.
    round(HOLE, 10.5, D); const R = nose.position.length(); if (R < 9) way.addScaledVector(u.copy(nose.position).divideScalar(R), (9 - R) / 2.5).normalize();
    for (const o of list) round(o.pos, o === w ? o.r * 1.32 + .5 : o.r * 1.4 + .7, D);
    // Low over the ground of any world, away from it first.
    if (state.dist < 1.1) way.addScaledVector(u.subVectors(nose.position, list[state.near].pos).normalize(), (1.1 - state.dist) * 1.7).normalize();
    // On the last stretch the nose comes round to the world, so that it is in sight on arrival, and the thrusters carry the ship into its place.
    dock = 1 - smoothstep(gap, 1.4, 4.2); look.subVectors(w.pos, nose.position).normalize().lerp(way, 1 - dock).normalize();
    const on = dock > .4 ? 1 : way.dot(ahead);
    // It has arrived once it is there, lies still and looks at the world. After a pass by the hole it may be there before its nose is round.
    if (gap < .3 && vel.distanceTo(carry) < .8 && ahead.dot(look) > .97) { state.arrived = state.host = state.course; state.course = -1; state.parked = state.facing = true; return { x: 0, y: 0, speed: 0 }; }
    return { ...turnTo(look), speed: gap < .1 ? 0 : clamp(gap * 1.25, 0, Math.min(on > .93 ? CRUISE * 1.75 : on > .6 ? 5 : state.dist < 2.2 && u.subVectors(list[state.near].pos, nose.position).dot(ahead) > 0 ? 0 : 1.2, lerp(3.4, CRUISE * 1.75, smoothstep(state.dist, .4, 3.4)))) };
  }

  function step(dt, input, calm) {
    const k = r => calm ? 1 : 1 - Math.exp(-dt * r); clock += dt; jolt = Math.max(0, jolt - dt * 2.6);
    if (launch) {
      // The camera swings round to the tail, the engines light, and the ship pulls away.
      launch.k = Math.min(1, launch.k + dt * hurry / LAUNCH); const x = launch.k, lit = smoothstep(x, .46, .58);
      throttle = lit * (.35 + 1.25 * Math.exp(-(((x - .6) / .09) ** 2))) + smoothstep(x, .7, 1) * .65; surge = 0;
      v.set(0, 0, -1).applyQuaternion(q.setFromEuler(nose.rotation)); vel.lerp(v.multiplyScalar(lit * throttle * CRUISE * .5), k(2.4)); nose.position.addScaledVector(vel, dt); nose.position.y += Math.sin(clock * 2.1) * .0007 * (1 - lit);
      const s = smoothstep(x, 0, .62), spot = seat(v); camera.position.copy(launch.p0).lerp(spot, s); camera.position.y += Math.sin(s * Math.PI) * .5;
      m4.lookAt(camera.position, nose.position, UP); q2.setFromRotationMatrix(m4); camera.quaternion.slerpQuaternions(launch.q0, q2, smoothstep(x, 0, .3)); if (s > .6) camera.quaternion.slerp(gaze(q), smoothstep(s, .6, 1));
      ship.scale.setScalar(SCALE * lerp(.35, 1, smoothstep(x, 0, .22)));
      if (x === 1) { launch = null; state.launching = false; hint(''); }
      bank = lerp(bank, 0, k(3.4));
    } else {
      // In short even steps, so that a slow screen flies the same ship as a fast one.
      if (state.parked && (input.thrust || input.boost || touch && Math.hypot(input.x, input.y) > .2)) state.parked = false;
      if (Math.hypot(input.x, input.y) > .12) state.facing = false;
      const was = throttle; for (let left = Math.min(dt, .25); left > 1e-6; left -= TICK) fly(Math.min(left, TICK), input, calm);
      surge = lerp(surge, clamp((throttle - was) / Math.max(dt, .001) * .5, -.6, 1), k(5));
      // The camera travels with the ship and lags only behind what changes: a turn, a burst of thrust.
      camera.position.addScaledVector(vel, dt * .9); seat(v); camera.position.lerp(v, k(5.5)); clear(camera.position, .12); camera.quaternion.slerp(gaze(q), k(5.5));
      // It shakes on boost, in the hot gas of the disk and when the hull touches something.
      const R = nose.position.length(), gas = (1 - smoothstep(R, 4, 8)) * (1 - smoothstep(Math.abs(nose.position.y), .2, 1.1)), rough = (Math.max(0, throttle - 1.1) * .012 + gas * .016 + jolt * .05) * SCALE;
      if (rough && !calm) camera.position.add(u.set(Math.sin(clock * 47), Math.sin(clock * 61 + 2), 0).multiplyScalar(rough).applyQuaternion(camera.quaternion));
    }
    nose.rotation.z = bank; survey();
    // The tide: near the hole its near side is pulled harder than its far side, and the ship is drawn out toward it.
    const tide = 1 + .75 * (1 - smoothstep(state.R, 2, 4.6)); v.copy(nose.position).normalize().applyQuaternion(q.copy(ship.quaternion).invert()); body.scale.set(lerp(1 / Math.sqrt(tide), tide, v.x * v.x), lerp(1 / Math.sqrt(tide), tide, v.y * v.y), lerp(1 / Math.sqrt(tide), tide, v.z * v.z));
    ship.position.copy(nose.position); ship.quaternion.slerp(q.setFromEuler(e.set(nose.rotation.x + pitch * .12, nose.rotation.y, bank)), k(9)); dress(dt, calm);
    // The nearest world lends the hull its colour.
    const w = list[state.near]; tint.set(w.L.c[1]); glow.color.lerp(tint, k(3)); glow.position.copy(w.pos); glow.intensity = lerp(glow.intensity, 46 * (1 - smoothstep(state.dist, w.r * .6, w.r * 7)), k(4));
    return { warp: Math.max(0, throttle - 1.05) * .4, fov: 9 * Math.min(1, throttle * .5) + Math.max(0, throttle - 1) * 15 };
  }

  // One even step of the flight.
  function fly(h, input, calm) {
    dock = 0;
    const k = r => calm ? 1 : 1 - Math.exp(-h * r), auto = state.course >= 0, inp = auto ? navigate() : state.parked && state.facing ? { ...input, ...turnTo(way.subVectors(list[state.near].pos, nose.position).normalize()) } : input, stay = auto || inp.brake || state.parked;
    // Steering has weight: the rates ease toward the stick, the hull banks into the turn and levels again.
    const sx = inp.x * Math.abs(inp.x), sy = inp.y * Math.abs(inp.y); quiet = Math.abs(inp.x) + Math.abs(inp.y) < .06 ? quiet + h : 0;
    // Hands off, the nose comes back to the horizon once the ship is down among the worlds.
    const level = quiet > .8 ? 1 - smoothstep(Math.abs(nose.position.y), 4, 10) : 0; yaw = lerp(yaw, -sx * 1.55, k(4.2)); pitch = lerp(pitch, sy * 1.25 - nose.rotation.x * .8 * level, k(4.2));
    nose.rotation.y += yaw * h; nose.rotation.x = clamp(nose.rotation.x + pitch * h, -1.3, 1.3); bank = lerp(bank, clamp(yaw * .7 * (.55 + .45 * clamp(vel.length() / CRUISE, 0, 1)), -1.1, 1.1), k(3.4));
    ahead.set(0, 0, -1).applyQuaternion(q.setFromEuler(e.set(nose.rotation.x, nose.rotation.y, 0)));
    // Beside a world the ship keeps up with it on its orbit.
    const w = list[Math.max(0, state.near)]; u.subVectors(w.pos, nose.position); const far = u.length(), dist = far - w.r; carry.copy(w.vel).multiplyScalar(1 - smoothstep(dist, w.r * 1.2, w.r * 3 + 2)); if (carry.length() > 2) carry.setLength(2);
    // Coming in on a world the engines ease off by themselves, in time to look at it and to land.
    const ease = lerp(1, lerp(.3, 1, smoothstep(dist, .4, 6)), smoothstep(u.dot(ahead) / far, .4, .85)), forward = slip.subVectors(vel, carry).dot(ahead);
    const want = auto ? inp.speed / CRUISE : inp.brake || state.parked ? 0 : inp.boost ? BOOST : inp.thrust ? 1 : touch ? .7 : null;
    // Hands off the throttle the ship glides, and loses its way only slowly.
    const aim = want === null ? Math.max(0, forward) * Math.exp(-h * .3) : want * CRUISE * (auto ? 1 : ease); const burn = (want ?? .1) * lerp(1, Math.max(0, way.dot(ahead)), dock); throttle = lerp(throttle, burn, k(!want ? 4 : burn > throttle ? 2.2 : 1.5));
    slip.copy(ahead).lerp(way, dock).multiplyScalar(aim).add(carry).sub(vel); const along = slip.dot(ahead); slip.addScaledVector(ahead, -along).multiplyScalar(2.6).clampLength(0, inp.boost ? SIDE * 1.4 : SIDE);
    vel.addScaledVector(slip, h).addScaledVector(ahead, clamp(along * 3.2, -RETRO, inp.boost || auto ? BURN : POWER) * h);
    // The brake and the autopilot hold the ship against the pull, for as long as the engines are stronger than it.
    const R = nose.position.length(), pull = MU / Math.max(R, 1.4) ** 2, held = stay ? Math.min(pull, RETRO) : 0; vel.addScaledVector(nose.position, (held - pull) / Math.max(R, 1.4) * h);
    // Past the last worlds there is nothing to see, and the ship is brought round softly.
    if (R > rim) { u.copy(nose.position).divideScalar(R); vel.addScaledVector(u, -(R - rim) * (.8 + Math.max(0, vel.dot(u)) * .3) * h); }
    nose.position.addScaledVector(vel, h);
    // Worlds are solid: the hull touches, gives a little back and slides round.
    for (const o of list) { u.subVectors(nose.position, o.pos); const d = u.length(), lim = o.r + HULL; if (d >= lim) continue; u.divideScalar(d || 1); nose.position.copy(o.pos).addScaledVector(u, lim); const into = v.subVectors(vel, o.vel).dot(u); if (into < 0) { vel.addScaledVector(u, -into * 1.25); if (into < -2.5) jolt = Math.min(1, -into / 9); } }
  }
  // What the instruments read.
  function survey() {
    let best = 1e9; state.near = -1; list.forEach((w, i) => { const d = nose.position.distanceTo(w.pos) - w.r; if (d < best) best = d, state.near = i; });
    // Parked, the ship belongs to the world it was brought to, even with another one closer by.
    if (state.parked) best = nose.position.distanceTo(list[state.near = state.host].pos) - list[state.host].r;
    const w = list[state.near]; state.dist = best; state.close = !launch && best < w.r * 1.7 + 1; state.R = nose.position.length(); state.speed = vel.length();
    // A clock runs slower the deeper it sits in the well: the rate for a ship that holds its place, with the horizon at one unit.
    state.rate = Math.sqrt(Math.max(.02, 1 - 1 / Math.max(state.R, 1.02)));
    u.subVectors(w.pos, nose.position).normalize(); const closing = v.subVectors(vel, w.vel).dot(u); state.impact = closing > 2.5 ? (best - HULL) / closing : 9;
  }
  // Flames, trail, lamps and dust follow the throttle.
  function dress(dt, calm) {
    push.value = throttle; lamp.intensity = Math.min(throttle, 1.4) * 2.6 * SCALE * SCALE; const blink = calm ? 1 : clock % 1.3 < .09 ? 1 : .18; tips[2].scale.setScalar(.4 + blink * 1.2); tips[0].scale.setScalar(1); tips[1].scale.setScalar(1);
    ship.updateMatrixWorld(); trails.forEach((t, i) => t.feed(v.set(i ? .2 : -.2, -.012, .46).applyMatrix4(ship.matrixWorld), dt, clamp(throttle * .8, 0, 1.4), camera.position));
    const d = dust.material.uniforms; d.eye.value.copy(camera.position); d.vel.value.copy(vel).multiplyScalar(.012 + Math.max(0, throttle - .9) * .03); d.amt.value = clamp(vel.length() / 7, 0, 1) * .55;
  }

  /* ---------- landing: a curved approach, a flare, and touchdown ---------- */
  // It sets down on the side that the camera is going to, given by eye, so that it is seen all the way.
  function approach(w, eye) { launch = null; state.launching = false; state.course = -1; body.scale.setScalar(1); const rel = ship.position.clone().sub(w.pos), n = rel.clone().normalize().addScaledVector(eye, 2.2).normalize(), t = V().crossVectors(n, Math.abs(n.y) > .9 ? V(1, 0, 0) : UP).normalize(); drop = { w, rel, n, mid: n.clone().multiplyScalar(Math.max(rel.length() * .9, w.r * 1.7)).addScaledVector(t, w.r * 1.3), q0: ship.quaternion.clone(), prev: rel.clone() }; hud(null); state.flying = false; }
  function descend(x, dt, calm) {
    if (!drop) return; const { w, rel, n, mid, q0 } = drop, s = x * x * (3 - 2 * x), a = (1 - s) ** 2, b = 2 * s * (1 - s), c = s * s;
    v.copy(rel).multiplyScalar(a).addScaledVector(mid, b).addScaledVector(n, w.r * 1.02 * c); if (v.length() < w.r * 1.02) v.setLength(w.r * 1.02); u.subVectors(v, drop.prev); drop.prev.copy(v); ship.position.copy(w.pos).add(v);
    // Nose along the path, then belly to the ground.
    if (u.lengthSq() > 1e-9) { m4.lookAt(V(), u, n); q.setFromRotationMatrix(m4); u.projectOnPlane(n); if (u.lengthSq() > 1e-9) { m4.lookAt(V(), u, n); q2.setFromRotationMatrix(m4); q.slerp(q2, smoothstep(x, .55, .92)); } ship.quaternion.slerpQuaternions(q0, q, smoothstep(x, 0, .3)); }
    ship.scale.setScalar(SCALE * lerp(1, .4, smoothstep(x, .3, 1))); throttle = .25 + 1.5 * Math.exp(-(((x - .82) / .1) ** 2)); vel.set(0, 0, 0); dress(dt, calm);
  }
  function touchdown() {
    if (!drop) return; const { w, n } = drop; drop = null; clearPuff(); dust.visible = false; trails.forEach(t => { t.visible = false; }); lamp.intensity = glow.intensity = push.value = throttle = 0;
    const ring = new THREE.Mesh(new THREE.RingGeometry(.955, 1, 72), new THREE.MeshBasicMaterial({ color: new THREE.Color(w.L.c[2]).multiplyScalar(.9), ...add, side: THREE.DoubleSide })), beacon = new THREE.Mesh(new THREE.SphereGeometry(.03, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(w.L.c[2]).multiplyScalar(2.6) }));
    const g = new THREE.Group(); g.position.copy(n).multiplyScalar(w.r * 1.015); g.quaternion.setFromUnitVectors(V(0, 0, 1), n); g.add(ring, beacon); ring.renderOrder = 9; w.g.add(g); puff = { g, ring, beacon, k: 0, w, n };
  }
  // Down, the ship stands on the ground beside its beacon until the visitor leaves.
  function clearPuff() { if (!puff) return; ship.visible = false; puff.g.removeFromParent(); for (const o of [puff.ring, puff.beacon]) { o.geometry.dispose(); o.material.dispose(); } puff = null; }
  // What goes on whatever the mode: the dust ring of a landing, and a ship that has been let go.
  function tick(dt, calm) {
    if (puff) { ship.position.copy(puff.w.pos).addScaledVector(puff.n, puff.w.r * 1.02); puff.k = Math.min(1, puff.k + dt / 1.1); const x = calm ? 1 : puff.k; puff.ring.scale.setScalar(puff.w.r * (.06 + .36 * (1 - (1 - x) ** 3))); puff.ring.material.opacity = (1 - x) ** 1.5; puff.beacon.scale.setScalar(calm ? 1 : .7 + .5 * Math.sin(clock * 5)); clock += state.flying || drop ? 0 : dt; }
    if (away) { away = Math.min(1, away + dt / .7); clock += dt; throttle = lerp(throttle, BOOST, 1 - Math.exp(-dt * 6)); ship.position.addScaledVector(v.set(0, 0, -1).applyQuaternion(ship.quaternion), dt * (5 + away * 26)); ship.scale.setScalar(SCALE * (1 - away ** 2)); dress(dt, calm); if (away >= 1 || calm) end(); }
  }

  /* ---------- instruments ---------- */
  const mark = document.createElement('i'), sign = document.createElement('span'); $('marks').append(mark, sign); let shown = '', long = 0;
  const write = (node, text) => { if (node.textContent !== text) node.textContent = text; };
  function hud(view) {
    const on = !!view && !launch; $('hud').classList.toggle('on', on); if (!on) { state.mark = null; if (shown) { $('alarm').textContent = shown = ''; } return; }
    const { W, H, seen, taken } = view, to = state.course >= 0 ? state.course : state.near, w = list[to], sp = state.speed / (CRUISE * BOOST), R = state.R;
    write($('speed').firstChild, String(Math.round(state.speed * 10)).padStart(3, '0')); $('gauge').style.transform = `scaleX(${clamp(sp, 0, 1).toFixed(3)})`; $('speed').classList.toggle('hot', throttle > 1.15);
    write($('near').firstChild, w.p.name); write($('near').lastChild, `${Math.max(0, to === state.near ? state.dist : nose.position.distanceTo(w.pos) - w.r).toFixed(1)} u`); $('near').style.setProperty('--c', w.L.c[1]);
    // Deep in the well the ship's clock falls behind the galaxy's, which seems to speed up around it.
    $('time').classList.toggle('on', R < WELL - 1.5); write($('time').firstChild, state.rate.toFixed(2) + '×');
    // The hole warns before it takes the ship; the ground and the end of the map warn too.
    const pull = 1 - smoothstep(R, 3, WELL), say = R < 3.1 ? 'Full boost, or you are in' : R < 5.5 ? 'Event horizon. Pull away' : state.impact < 1 && state.course < 0 ? 'Pull up' : R < WELL - 1.5 && !state.parked ? 'Gravity well' : R > rim ? 'Edge of the map. Turning back' : ''; if (say !== shown) $('alarm').textContent = shown = say; $('hud').style.setProperty('--pull', pull.toFixed(3)); $('hud').classList.toggle('danger', R < 5.5 || say === 'Pull up');
    // One arrow on the rim, with a name: the world on course, or else the nearest one still to explore, while it is out of sight.
    const discs = [], reach = H / 2 / Math.tan(camera.fov * Math.PI / 360); let off = null;
    list.forEach((w, i) => {
      v.copy(w.pos).applyMatrix4(camera.matrixWorldInverse); const z = v.z, x0 = v.x, y0 = v.y; v.copy(w.pos).project(camera);
      if (z < 0 && Math.abs(v.x) < .94 && Math.abs(v.y) < .9) return void (state.close && i === state.near || discs.push([(v.x + 1) * W / 2, (1 - v.y) * H / 2, w.r * 1.1 * reach / -z]));
      if (state.course >= 0 && i !== state.course) return;
      const d = ship.position.distanceTo(w.pos) + (seen?.has(i) ? 100 : 0); if (!off || d < off.d) off = { i, d, x: z < 0 ? v.x * W : x0, y: z < 0 ? v.y * H : y0 };
    });
    state.mark = off && place(off, W, H, taken, discs); mark.style.opacity = sign.style.opacity = state.mark ? 1 : 0;
  }
  // It stands on the rim of the view. Where a control, an instrument or another world is already, it waits just beside it.
  function place(off, W, H, taken, discs) {
    const w = list[off.i]; if (sign.textContent !== w.p.name) { sign.textContent = w.p.name; long = sign.offsetWidth; }
    const len = Math.hypot(off.x, off.y) || 1, dx = off.x / len, dy = off.y / len, sx = (W / 2 - 18) / Math.abs(dx || 1e-6), sy = (H / 2 - 26) / Math.abs(dy || 1e-6), flat = sy < sx, side = dx > 0 ? -1 : 1, half = (long + 22) / 2, tall = 12;
    let x = clamp(W / 2 + dx * Math.min(sx, sy) + side * half, 18 + half, W - 18 - half), y = H / 2 - dy * Math.min(sx, sy);
    const meets = ([x0, y0, x1, y1]) => x + half > x0 - 6 && x - half < x1 + 6 && y + tall > y0 - 6 && y - tall < y1 + 6;
    const aside = () => { for (let n = 0; n < 4; n++) for (const r of taken) if (meets(r)) y = r[1] + r[3] > H ? r[1] - tall - 7 : r[3] + tall + 7; };
    aside();
    for (const [cx, cy, r] of discs) {
      const across = flat ? Math.max(0, Math.abs(y - cy) - tall) : Math.max(0, Math.abs(x - cx) - half); if (across >= r) continue; const room = Math.sqrt(r * r - across * across) + 8;
      if (flat) { if (Math.abs(x - cx) < room + half) x = cx + (x < cx ? -1 : 1) * (room + half); } else if (Math.abs(y - cy) < room + tall) y = cy + (y < cy ? -1 : 1) * (room + tall);
    }
    if (x - half < 10 || x + half > W - 10 || y < 20 || y > H - 20 || taken.some(meets)) return null;
    mark.style.transform = `translate(${(x - side * (half - 6.5)).toFixed(1)}px,${y.toFixed(1)}px) rotate(${(Math.atan2(-dy, dx) + Math.PI / 4).toFixed(3)}rad)`; mark.style.color = w.L.c[1];
    sign.style.transform = `translate(${(x - side * (half - 22)).toFixed(1)}px,${y.toFixed(1)}px) translate(${side < 0 ? '-100%' : '0'},-50%)`; return [x, y, half, tall];
  }

  /* ---------- touch: a stick for the left thumb, boost for the right ---------- */
  function bind(listen) {
    const base = $('stick'), knob = base.firstElementChild; let id = null;
    const move = ev => { const r = base.getBoundingClientRect(), dx = ev.clientX - (r.left + r.width / 2), dy = ev.clientY - (r.top + r.height / 2), lim = r.width / 2 - 14, len = Math.hypot(dx, dy) || 1, f = Math.min(1, lim / len); pad.x = clamp(dx * f / lim, -1, 1); pad.y = clamp(-dy * f / lim, -1, 1); knob.style.transform = `translate(${(dx * f).toFixed(1)}px,${(dy * f).toFixed(1)}px)`; };
    const drop = ev => { if (ev.pointerId !== id) return; id = null; pad.x = pad.y = 0; knob.style.transform = ''; base.classList.remove('held'); };
    const capture = (el, ev) => { try { el.setPointerCapture(ev.pointerId); } catch { } };
    listen(base, 'pointerdown', ev => { ev.preventDefault(); id = ev.pointerId; capture(base, ev); base.classList.add('held'); move(ev); });
    listen(base, 'pointermove', ev => { if (ev.pointerId === id) move(ev); }); for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(base, type, drop);
    for (const name of ['boost', 'brake']) {
      const button = $(name === 'boost' ? 'boost' : 'slow'), hold = on => ev => { ev.preventDefault(); pad[name] = on; button.classList.toggle('held', on); if (on) capture(button, ev); };
      listen(button, 'pointerdown', hold(true)); for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(button, type, hold(false));
      listen(button, 'contextmenu', ev => ev.preventDefault());
    }
  }
  const release = () => { pad.x = pad.y = 0; pad.boost = pad.brake = false; $('stick').firstElementChild.style.transform = ''; $('stick').classList.remove('held'); $('boost').classList.remove('held'); $('slow').classList.remove('held'); };
  return { ship, nose, vel, state, pad, plot, begin, end, coast, depart, skip, step, tick, hud, bind, release, swallow, approach, descend, touchdown, clearPuff, get landing() { return !!drop; }, get throttle() { return throttle; }, get bank() { return bank; } };
}
