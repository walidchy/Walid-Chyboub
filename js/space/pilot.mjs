// The ship of the Star Map: its hull, engines, trail and the dust that streaks
// past; how it launches, flies and lands; and the pilot's instruments.
// galaxy.mjs owns the mode and the keys, and calls in here once a frame.
import * as THREE from '../vendor/three/three.module.min.js';
import { kit, box } from '../workshop/kit.mjs';
const { lerp, clamp, smoothstep } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, UP = V(0, 1, 0);
export const LAUNCH = 2.7, CRUISE = 10, BOOST = 2.1, WELL = 13;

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
    put(new THREE.TorusGeometry(.056, .012, 6, 18), lit('#8fc2ff'), s * .2, -.012, .435);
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
    fragmentShader: 'uniform float t,push;varying float k;varying vec2 q;void main(){float d=.74+.26*sin(k*34.-t*46.),f=pow(clamp(1.-k,0.,1.),1.7);vec3 c=mix(vec3(1.5,1.75,2.2),vec3(.12,.42,1.9),smoothstep(0.,.55,k));gl_FragColor=vec4(c*f*d*(.3+push)*(.88+.12*sin(t*61.+q.x*40.)),1.);}' });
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
    if (!count || pts[Math.min(1, count - 1)].distanceToSquared(head) > .02) { for (let i = Math.min(count, n - 1); i > 0; i--) { pts[i].copy(pts[i - 1]); age[i] = age[i - 1]; heat[i] = heat[i - 1]; } count = Math.min(n, count + 1); }
    pts[0].copy(head); age[0] = 0; heat[0] = power;
    for (let i = 0; i < n; i++) {
      const j = Math.min(i, count - 1), a = clamp(1 - age[j] / LIFE, 0, 1) * smoothstep(pts[j].distanceTo(eye), 1.3, 3), w = .008 + .026 * a; d.subVectors(pts[Math.max(j - 1, 0)], pts[Math.min(j + 1, count - 1)]); c.subVectors(eye, pts[j]); s.crossVectors(d, c); if (s.lengthSq() < 1e-10) s.set(0, 1, 0); s.setLength(w);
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
  const vel = V(), v = V(), u = V(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), m4 = new THREE.Matrix4(), tint = new THREE.Color();
  let yaw = 0, pitch = 0, bank = 0, throttle = 0, quiet = 0, launch = null, away = 0, drop = null, puff = null, clock = 0, hurry = 1, surge = 0;
  const state = { near: -1, close: false, R: 99, speed: 0, launching: false, flying: false };
  const pad = { x: 0, y: 0, boost: false };

  // Where the camera rides: behind and above, further back under thrust, leaning a little into the turn.
  const seat = out => out.set(0, .6, 2.9 + throttle * .42 + surge * .5).applyQuaternion(q.setFromEuler(e.set(nose.rotation.x, nose.rotation.y, bank * .28))).add(nose.position);
  const gaze = out => out.setFromEuler(e.set(nose.rotation.x - .05, nose.rotation.y + yaw * .1, bank * .28));

  function begin(calm) {
    end(); const p = camera.position, d = camera.getWorldDirection(v).clone(), heading = Math.atan2(-d.x, -d.z);
    nose.position.copy(p).addScaledVector(d, 4.6).addScaledVector(UP, -.55);
    // Broadside to the camera, nose toward the arms on one side of the hole, so the galaxy fills the view once the camera is behind.
    const a = Math.atan2(nose.position.z, nose.position.x), aim = [1, -1].map(s => V(Math.cos(a + s * 1.05) * 19, 0, Math.sin(a + s * 1.05) * 19).sub(nose.position)).sort((x, y) => Math.abs(x.dot(d)) - Math.abs(y.dot(d)))[0].normalize();
    if (calm) nose.rotation.set(Math.asin(clamp(d.y, -1, 1)), heading, 0); else nose.rotation.set(Math.asin(clamp(aim.y, -.9, .9)), Math.atan2(-aim.x, -aim.z), 0);
    vel.set(0, 0, 0); yaw = pitch = bank = throttle = quiet = surge = away = 0; hurry = 1; ship.scale.setScalar(1); ship.visible = dust.visible = true; trails.forEach(t => { t.visible = true; t.reset(); });
    ship.position.copy(nose.position); ship.quaternion.setFromEuler(nose.rotation); state.flying = true;
    launch = calm ? null : { k: 0, p0: p.clone(), q0: camera.quaternion.clone() }; state.launching = !!launch;
    if (!launch) { seat(camera.position); gaze(camera.quaternion); }
  }
  function end() { ship.visible = dust.visible = false; trails.forEach(t => { t.visible = false; }); lamp.intensity = glow.intensity = 0; launch = drop = null; away = 0; state.flying = state.launching = false; state.near = -1; state.close = false; hud(null); }
  // After push-off the vacant hull coasts independently of the suit.
  function coast() {
    end();
    ship.scale.setScalar(1);
    push.value = 0;
  }
  // Leaving the cockpit: the ship runs on ahead and is gone.
  function depart() { if (!ship.visible || drop) return end(); launch = null; state.flying = state.launching = false; away = .001; dust.visible = false; hud(null); }
  const skip = () => { if (launch) hurry = 7; };

  function step(dt, inp, calm) {
    const k = r => calm ? 1 : 1 - Math.exp(-dt * r); clock += dt;
    if (launch) {
      // The camera swings round to the tail, the engines light, and the ship pulls away.
      launch.k = Math.min(1, launch.k + dt * hurry / LAUNCH); const x = launch.k, lit = smoothstep(x, .46, .58);
      throttle = lit * (.35 + 1.25 * Math.exp(-(((x - .6) / .09) ** 2))) + smoothstep(x, .7, 1) * .65; surge = 0;
      v.set(0, 0, -1).applyQuaternion(q.setFromEuler(nose.rotation)); vel.lerp(v.multiplyScalar(lit * throttle * CRUISE * .6), k(2.4)); nose.position.addScaledVector(vel, dt); nose.position.y += Math.sin(clock * 2.1) * .0016 * (1 - lit);
      const s = smoothstep(x, 0, .62), spot = seat(v); camera.position.copy(launch.p0).lerp(spot, s); camera.position.y += Math.sin(s * Math.PI) * .9;
      m4.lookAt(camera.position, nose.position, UP); q2.setFromRotationMatrix(m4); camera.quaternion.slerpQuaternions(launch.q0, q2, smoothstep(x, 0, .3)); if (s > .6) camera.quaternion.slerp(gaze(q), smoothstep(s, .6, 1));
      ship.scale.setScalar(lerp(.35, 1, smoothstep(x, 0, .22)));
      if (x === 1) { launch = null; state.launching = false; hint(''); }
    } else {
      // Steering has weight: the rates ease toward the stick, the hull banks into the turn and levels again.
      const sx = inp.x * Math.abs(inp.x), sy = inp.y * Math.abs(inp.y); quiet = Math.abs(inp.x) + Math.abs(inp.y) < .06 ? quiet + dt : 0;
      // Hands off, the nose comes back to the horizon once the ship is down among the worlds.
      const level = quiet > .8 ? 1 - smoothstep(Math.abs(nose.position.y), 4, 10) : 0; yaw = lerp(yaw, -sx * 1.55, k(4.2)); pitch = lerp(pitch, sy * 1.25 - nose.rotation.x * .8 * level, k(4.2));
      nose.rotation.y += yaw * dt; nose.rotation.x = clamp(nose.rotation.x + pitch * dt, -1.3, 1.3);
      const want = inp.brake ? 0 : inp.thrust || inp.boost ? (inp.boost ? BOOST : 1) : touch ? .7 : .22, was = throttle;
      throttle = lerp(throttle, want, k(inp.brake ? 4 : want > throttle ? 1.9 : 1.3)); surge = lerp(surge, clamp((throttle - was) / Math.max(dt, .001) * .5, -.6, 1), k(5));
      // The mass carries on through a turn; the faster, the wider.
      v.set(0, 0, -1).applyQuaternion(q.setFromEuler(nose.rotation)); vel.lerp(v.multiplyScalar(throttle * CRUISE), k(lerp(2.6, 1.5, clamp(vel.length() / (CRUISE * BOOST), 0, 1))));
      const R = nose.position.length(); if (R < WELL) vel.addScaledVector(nose.position, -dt * 46 / R ** 2.6); if (R > 58) vel.addScaledVector(nose.position, -dt * (R - 58) * .06);
      nose.position.addScaledVector(vel, dt);
      seat(v); camera.position.lerp(v, k(5.5)); camera.quaternion.slerp(gaze(q), k(5));
      const rough = Math.max(0, throttle - 1.1) * .012; if (rough && !calm) camera.position.add(u.set(Math.sin(clock * 47), Math.sin(clock * 61 + 2), 0).multiplyScalar(rough).applyQuaternion(camera.quaternion));
    }
    bank = lerp(bank, clamp(yaw * .62 * (.55 + .45 * clamp(vel.length() / CRUISE, 0, 1)), -1.05, 1.05), k(3.4)); nose.rotation.z = bank;
    // Worlds are solid: slide round them.
    state.near = -1; let best = 1e9; list.forEach((w, i) => { const d = nose.position.distanceTo(w.pos) - w.r; if (d < best) best = d, state.near = i; if (d < w.r * .35) { v.subVectors(nose.position, w.pos).normalize(); const inward = vel.dot(v); if (inward < 0) vel.addScaledVector(v, -inward); nose.position.copy(w.pos).addScaledVector(v, w.r * 1.35); } });
    const w = list[state.near]; state.close = !launch && best < w.r * 2.6 + 1.4; state.R = nose.position.length(); state.speed = vel.length(); state.dist = best;
    ship.position.copy(nose.position); ship.quaternion.slerp(q.setFromEuler(e.set(nose.rotation.x + pitch * .12, nose.rotation.y, bank)), k(9)); dress(dt, calm);
    // The nearest world lends the hull its colour.
    tint.set(w.L.c[1]); glow.color.lerp(tint, k(3)); glow.position.copy(w.pos); glow.intensity = lerp(glow.intensity, 46 * (1 - smoothstep(best, w.r * .6, w.r * 7)), k(4));
    return { warp: Math.max(0, throttle - 1.05) * .4, fov: 9 * Math.min(1, throttle * .5) + Math.max(0, throttle - 1) * 15 };
  }
  // Flames, trail, lamps and dust follow the throttle.
  function dress(dt, calm) {
    push.value = throttle; lamp.intensity = throttle * 5; const blink = calm ? 1 : clock % 1.3 < .09 ? 1 : .18; tips[2].scale.setScalar(.4 + blink * 1.2); tips[0].scale.setScalar(1); tips[1].scale.setScalar(1);
    ship.updateMatrixWorld(); trails.forEach((t, i) => t.feed(v.set(i ? .2 : -.2, -.012, .46).applyMatrix4(ship.matrixWorld), dt, clamp(throttle * .8, 0, 1.4) * ship.scale.x, camera.position));
    const d = dust.material.uniforms; d.eye.value.copy(camera.position); d.vel.value.copy(vel).multiplyScalar(.012 + Math.max(0, throttle - .9) * .03); d.amt.value = clamp(vel.length() / 7, 0, 1) * .55;
  }

  /* ---------- landing: a curved approach, a flare, and touchdown ---------- */
  function approach(w) { launch = null; state.launching = false; const rel = ship.position.clone().sub(w.pos), n = rel.clone().normalize(), t = V().crossVectors(n, Math.abs(n.y) > .9 ? V(1, 0, 0) : UP).normalize(); drop = { w, rel, n, mid: n.clone().multiplyScalar(Math.max(rel.length() * .9, w.r * 1.7)).addScaledVector(t, w.r * 1.3), q0: ship.quaternion.clone(), prev: rel.clone() }; hud(null); state.flying = false; }
  function descend(x, dt, calm) {
    if (!drop) return; const { w, rel, n, mid, q0 } = drop, s = x * x * (3 - 2 * x), a = (1 - s) ** 2, b = 2 * s * (1 - s), c = s * s;
    v.copy(rel).multiplyScalar(a).addScaledVector(mid, b).addScaledVector(n, w.r * 1.02 * c); u.subVectors(v, drop.prev); drop.prev.copy(v); ship.position.copy(w.pos).add(v);
    // Nose along the path, then belly to the ground.
    if (u.lengthSq() > 1e-9) { m4.lookAt(V(), u, n); q.setFromRotationMatrix(m4); u.projectOnPlane(n); if (u.lengthSq() > 1e-9) { m4.lookAt(V(), u, n); q2.setFromRotationMatrix(m4); q.slerp(q2, smoothstep(x, .55, .92)); } ship.quaternion.slerpQuaternions(q0, q, smoothstep(x, 0, .3)); }
    ship.scale.setScalar(lerp(1, .2, smoothstep(x, .3, 1))); throttle = .25 + 1.5 * Math.exp(-(((x - .82) / .1) ** 2)); vel.set(0, 0, 0); dress(dt, calm);
  }
  function touchdown() {
    if (!drop) return; const { w, n } = drop; drop = null; ship.visible = dust.visible = false; trails.forEach(t => { t.visible = false; }); lamp.intensity = glow.intensity = 0; clearPuff();
    const ring = new THREE.Mesh(new THREE.RingGeometry(.82, 1, 56), new THREE.MeshBasicMaterial({ color: new THREE.Color(w.L.c[2]).multiplyScalar(1.6), ...add, side: THREE.DoubleSide })), beacon = new THREE.Mesh(new THREE.SphereGeometry(.03, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(w.L.c[2]).multiplyScalar(2.6) }));
    const g = new THREE.Group(); g.position.copy(n).multiplyScalar(w.r * 1.015); g.quaternion.setFromUnitVectors(V(0, 0, 1), n); g.add(ring, beacon); ring.renderOrder = 9; w.g.add(g); puff = { g, ring, beacon, k: 0, w };
  }
  function clearPuff() { if (!puff) return; puff.g.removeFromParent(); for (const o of [puff.ring, puff.beacon]) { o.geometry.dispose(); o.material.dispose(); } puff = null; }
  // What goes on whatever the mode: the dust ring of a landing, and a ship that has been let go.
  function tick(dt, calm) {
    if (puff) { puff.k = Math.min(1, puff.k + dt / 1.1); const x = calm ? 1 : puff.k; puff.ring.scale.setScalar(puff.w.r * (.06 + .36 * (1 - (1 - x) ** 3))); puff.ring.material.opacity = (1 - x) ** 1.5; puff.beacon.scale.setScalar(calm ? 1 : .7 + .5 * Math.sin(clock * 5)); clock += state.flying || drop ? 0 : dt; }
    if (away) { away = Math.min(1, away + dt / .7); clock += dt; throttle = lerp(throttle, BOOST, 1 - Math.exp(-dt * 6)); ship.position.addScaledVector(v.set(0, 0, -1).applyQuaternion(ship.quaternion), dt * (6 + away * 30)); ship.scale.setScalar(1 - away ** 2); dress(dt, calm); if (away >= 1 || calm) end(); }
  }

  /* ---------- instruments ---------- */
  const marks = Array.from({ length: 4 }, () => { const i = document.createElement('i'); $('marks').append(i); return i; }); let shown = '';
  function hud(view) {
    const on = !!view && !launch; $('hud').classList.toggle('on', on); if (!on) { if (shown) { $('alarm').textContent = shown = ''; } return; }
    const { W, H } = view, w = list[state.near], sp = state.speed / (CRUISE * BOOST);
    $('speed').firstChild.textContent = String(Math.round(state.speed * 10)).padStart(3, '0'); $('gauge').style.transform = `scaleX(${clamp(sp, 0, 1).toFixed(3)})`; $('speed').classList.toggle('hot', throttle > 1.15);
    $('near').firstChild.textContent = w.p.name; $('near').lastChild.textContent = `${Math.max(0, state.dist).toFixed(1)} u`; $('near').style.setProperty('--c', w.L.c[1]);
    // The hole warns before it takes the ship.
    const R = state.R, pull = 1 - smoothstep(R, 3, WELL), say = R < 5.5 ? 'Event horizon. Pull away' : R < WELL - 1.5 ? 'Gravity well' : ''; if (say !== shown) $('alarm').textContent = shown = say; $('hud').style.setProperty('--pull', pull.toFixed(3)); $('hud').classList.toggle('danger', R < 5.5);
    // Chevrons on the rim point to the nearest worlds that are out of sight.
    const off = list.map((w, i) => { v.copy(w.pos).applyMatrix4(camera.matrixWorldInverse); const z = v.z, x0 = v.x, y0 = v.y; v.copy(w.pos).project(camera); const inside = z < 0 && Math.abs(v.x) < .94 && Math.abs(v.y) < .9; return inside ? null : { i, d: ship.position.distanceTo(w.pos), x: z < 0 ? v.x * W : x0, y: z < 0 ? v.y * H : y0 }; }).filter(Boolean).sort((a, b) => a.d - b.d);
    marks.forEach((el, n) => { const o = off[n]; if (!o) { el.style.opacity = 0; return; } const len = Math.hypot(o.x, o.y) || 1, dx = o.x / len, dy = o.y / len, hw = W / 2 - 30, hh = H / 2 - 30, top = H / 2 - 96, s = Math.min(hw / Math.abs(dx || 1e-6), (dy > 0 ? top : hh - 70) / Math.abs(dy || 1e-6)); el.style.transform = `translate(${(W / 2 + dx * s).toFixed(1)}px,${(H / 2 - dy * s).toFixed(1)}px) rotate(${(Math.atan2(-dy, dx)).toFixed(3)}rad)`; el.style.opacity = n ? .55 : 1; el.style.color = list[o.i].L.c[1]; });
  }

  /* ---------- touch: a stick for the left thumb, boost for the right ---------- */
  function bind(listen) {
    const base = $('stick'), knob = base.firstElementChild, boost = $('boost'); let id = null;
    const move = ev => { const r = base.getBoundingClientRect(), dx = ev.clientX - (r.left + r.width / 2), dy = ev.clientY - (r.top + r.height / 2), lim = r.width / 2 - 14, len = Math.hypot(dx, dy) || 1, f = Math.min(1, lim / len); pad.x = clamp(dx * f / lim, -1, 1); pad.y = clamp(-dy * f / lim, -1, 1); knob.style.transform = `translate(${(dx * f).toFixed(1)}px,${(dy * f).toFixed(1)}px)`; };
    const drop = ev => { if (ev.pointerId !== id) return; id = null; pad.x = pad.y = 0; knob.style.transform = ''; base.classList.remove('held'); };
    const capture = (el, ev) => { try { el.setPointerCapture(ev.pointerId); } catch { } };
    listen(base, 'pointerdown', ev => { ev.preventDefault(); id = ev.pointerId; capture(base, ev); base.classList.add('held'); move(ev); });
    listen(base, 'pointermove', ev => { if (ev.pointerId === id) move(ev); }); for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(base, type, drop);
    const hold = on => ev => { ev.preventDefault(); pad.boost = on; boost.classList.toggle('held', on); if (on) capture(boost, ev); };
    listen(boost, 'pointerdown', hold(true)); for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(boost, type, hold(false));
    listen(boost, 'contextmenu', ev => ev.preventDefault());
  }
  const release = () => { pad.x = pad.y = 0; pad.boost = false; $('stick').firstElementChild.style.transform = ''; $('stick').classList.remove('held'); $('boost').classList.remove('held'); };
  return { ship, nose, vel, state, pad, begin, end, coast, depart, skip, step, tick, hud, bind, release, approach, descend, touchdown, clearPuff, get landing() { return !!drop; }, get throttle() { return throttle; }, get bank() { return bank; } };
}
