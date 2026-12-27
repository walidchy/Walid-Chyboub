// Restricted gravity in map units and seconds. The project worlds keep their
// prescribed orbits. Light bending belongs to the renderer, not this solver.
import { Vector3 } from '../vendor/three/three.module.min.js';

export const MU = 96, HORIZON = 1.05, EDGE = 88, STEP = 1 / 120;
const V = () => new Vector3();

// Kick-drift-kick (velocity Verlet). No air resistance and no artificial
// speed limit. A released thruster stops accelerating, not moving.
export function makeBody(worlds = []) {
  const position = V(), velocity = V(), gravity = V();
  const relative = V(), acceleration = V(), angular = V();
  let remainder = 0, elapsed = 0, contact = null;

  function field(at = position) {
    const r = Math.max(at.length(), HORIZON);
    gravity.copy(at).multiplyScalar(-MU / (r*r*r));
    for (const w of worlds) {
      relative.subVectors(w.pos, at);
      const d = Math.max(relative.length(), w.r);
      gravity.addScaledVector(relative, .48 * w.r ** 3 / (d*d*d));
    }
  }

  function boundary(at = position, going = velocity) {
    const r = at.length();
    if (r <= HORIZON) return { type:'horizon' };
    if (r >= EDGE && at.dot(going) > 0) return { type:'escape' };
    for (let i = 0; i < worlds.length; i++) {
      const w = worlds[i];
      if (at.distanceToSquared(w.pos) <= (w.r + .045) ** 2) return { type:'world', index:i };
    }
    return null;
  }

  function reset(at, drift) {
    position.copy(at); velocity.copy(drift); elapsed = remainder = 0;
    contact = boundary(); field();
  }

  // Each input is a signed thruster command in the suit's travel frame.
  // Opposite jets brake along the velocity. Stop firing before reversing.
  function step(dt, thrust = null, brake = false) {
    remainder += dt;
    while (!contact && remainder + 1e-12 >= STEP) {
      acceleration.set(0,0,0);
      if (brake) {
        const speed = velocity.length();
        if (speed) acceleration.copy(velocity).multiplyScalar(-Math.min(6 / speed, 1 / STEP));
      } else if (thrust) acceleration.copy(thrust);
      field();
      velocity.addScaledVector(gravity, STEP / 2).addScaledVector(acceleration, STEP);
      position.addScaledVector(velocity, STEP);
      field();
      velocity.addScaledVector(gravity, STEP / 2);
      remainder -= STEP; elapsed += STEP;
      contact = boundary();
    }
    return contact;
  }

  // Instantaneous two-body estimate for the instruments. A nearby world
  // or a new burn can change this before the next pass.
  function path() {
    const radius = Math.max(position.length(), HORIZON);
    const energy = .5 * velocity.lengthSq() - MU / radius;
    const h2 = angular.crossVectors(position, velocity).lengthSq();
    const e = Math.sqrt(Math.max(0, 1 + 2*energy*h2 / (MU*MU)));
    const periapsis = h2 / (MU*(1+e));
    const incoming = position.dot(velocity) <= 0;
    if (periapsis <= HORIZON && (incoming || energy < 0)) return 'Capture';
    if (energy >= 0) return incoming ? 'Flyby' : 'Escape';
    return 'Orbit';
  }

  // The way from here with every thruster off, for the chart: pairs of x and z, and
  // what it ends in. The worlds are taken where they stand now, and the steps
  // shorten near the hole, where the path turns fast.
  const p = V(), v = V();
  function foresee(seconds = 20, gap = .45) {
    p.copy(position); v.copy(velocity);
    const points = [p.x, p.z], last = V().copy(p);
    let end = null;
    field(p);
    for (let t = 0; t < seconds && points.length < 400 && !end;) {
      const h = Math.min(1/12, Math.max(1/240, p.length() / (v.length() * 16 + 1)));
      v.addScaledVector(gravity, h / 2); p.addScaledVector(v, h); field(p); v.addScaledVector(gravity, h / 2);
      t += h; end = boundary(p, v);
      if (end || p.distanceTo(last) > gap) { points.push(p.x, p.z); last.copy(p); }
    }
    field();
    return { points, end:end?.type ?? null };
  }
  return { position, velocity, gravity, reset, step, path, foresee, get contact(){return contact}, get elapsed(){return elapsed} };
}
