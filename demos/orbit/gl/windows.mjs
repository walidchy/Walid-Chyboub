// Ten holographic windows, one per project. They circle the core, and the chosen one comes forward under the sign the core shows for it.
import {THREE,ORDER} from './stage.mjs';
import {HEAD} from './pulse.mjs';
const W = 640, H = 400, PAD = 34;
const ART = { // small line drawings of what each product does
  graph(c, x, y, w, h) { const P = [[.08, .5], [.3, .15], [.3, .8], [.55, .42], [.78, .12], [.9, .66], [.6, .88]]; for (const [a, b] of [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [3, 5], [2, 6], [6, 5]]) { c.beginPath(); c.moveTo(x + P[a][0] * w, y + P[a][1] * h); c.lineTo(x + P[b][0] * w, y + P[b][1] * h); c.stroke(); } P.forEach(([a, b], i) => { c.beginPath(); c.arc(x + a * w, y + b * h, i === 3 ? 13 : 8, 0, 7); c.fill(); }); },
  alert(c, x, y, w, h) { c.beginPath(); for (let i = 0; i <= 60; i++) { const k = i / 60, v = .72 - .1 * Math.sin(k * 17) - .6 * Math.exp(-(((k - .66) * 16) ** 2)); c.lineTo(x + k * w, y + v * h); } c.stroke(); c.beginPath(); c.arc(x + .66 * w, y + .12 * h, 15, 0, 7); c.stroke(); c.globalAlpha *= .4; c.beginPath(); c.moveTo(x, y + h * .4); c.lineTo(x + w, y + h * .4); c.stroke(); },
  pages(c, x, y, w, h) { for (let i = 2; i >= 0; i--) { const a = x + w * .1 + i * 62, b = y + i * 12; c.clearRect(a, b, 128, h - 24); c.strokeRect(a, b, 128, h - 24); if (!i) for (let k = 0; k < 6; k++) c.fillRect(a + 14, b + 18 + k * 17, 40 + (k * 37 % 58), 5); } },
  plan(c, x, y, w, h) { for (let i = 0; i < 28; i++) { const a = x + (i % 7) * w / 7, b = y + (i / 7 | 0) * h / 4; c.strokeRect(a + 3, b + 3, w / 7 - 8, h / 4 - 8); if ([3, 8, 9, 12, 17, 23].includes(i)) c.fillRect(a + 8, b + 8, w / 7 - 18, h / 4 - 18); } },
  route(c, x, y, w, h) { c.beginPath(); c.moveTo(x + .06 * w, y + .84 * h); c.bezierCurveTo(x + .36 * w, y + .9 * h, x + .3 * w, y + .1 * h, x + .56 * w, y + .3 * h); c.bezierCurveTo(x + .76 * w, y + .46 * h, x + .7 * w, y + .86 * h, x + .94 * w, y + .2 * h); c.stroke(); for (const [a, b] of [[.06, .84], [.56, .3], [.94, .2]]) { c.beginPath(); c.arc(x + a * w, y + b * h, 12, 0, 7); c.fill(); } },
  play(c, x, y, w, h) { for (let i = 0; i < 4; i++) c.strokeRect(x + i * w / 4 + 4, y + 6, w / 4 - 12, h - 12); c.beginPath(); c.moveTo(x + w * .34, y + h * .3); c.lineTo(x + w * .34, y + h * .7); c.lineTo(x + w * .43, y + h * .5); c.fill(); },
  lock(c, x, y, w, h) { const m = x + w / 2; c.strokeRect(m - 46, y + h * .42, 92, h * .5); c.beginPath(); c.arc(m, y + h * .42, 32, Math.PI, 0); c.stroke(); c.beginPath(); c.arc(m, y + h * .64, 9, 0, 7); c.fill(); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) c.fillRect(m + s * (90 + i * 34) - 10, y + h * .62, 20, 6); },
  shelf(c, x, y, w, h) { for (let i = 0; i < 15; i++) { const b = h * (.5 + (i * 37 % 40) / 100); i % 4 === 1 ? c.fillRect(x + i * w / 15 + 3, y + h - b, w / 15 - 7, b) : c.strokeRect(x + i * w / 15 + 3, y + h - b, w / 15 - 7, b); } c.fillRect(x, y + h, w, 4); },
};
// Drawn before the neurons, which step back and let the windows show through.
const BEFORE = ORDER.membrane + .1;
const PICK = ['graph', 'alert', 'pages', 'plan', 'route', 'route', 'play', 'lock', 'shelf', 'pages'];

export function makePanels({ projects, marked, tone, pink, U, parent }) {
  const geo = new THREE.PlaneGeometry(1.06, 1.06 * H / W), items = projects.map((p, i) => {
    const k = document.createElement('canvas'); k.width = W; k.height = H; const tex = new THREE.CanvasTexture(k); tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.ShaderMaterial({ uniforms: { ...U, map: { value: tex }, show: { value: 0 }, hot: { value: 0 }, ink: { value: new THREE.Color(marked(p) ? pink : tone) }, id: { value: i } }, transparent: true, depthWrite: false,
      vertexShader: HEAD + 'uniform float hot,id;varying vec2 q;void main(){q=uv;vec3 p=position;p.z+=sin(uv.x*3.14159)*.05+.01*sin(t*1.4+id);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
      fragmentShader: HEAD + `uniform sampler2D map;uniform float show,hot;uniform vec3 ink;varying vec2 q;void main(){float cut=1.-q.y;if(cut>show*1.08)discard;vec4 m=texture2D(map,q);float d=min(min(q.x,1.-q.x)*1.6,min(q.y,1.-q.y));
        float edge=smoothstep(.012,.004,d)+exp(-d*38.)*.28;float scan=.94+.06*sin(q.y*420.),sweep=exp(-sq((fract(t*.16+q.x*.1)*1.6-.3-(1.-q.y))*13.))*.12,birth=exp(-sq((cut-show*1.08)*26.))*step(show,.995);
        vec3 c=vec3(.006,.018,.05)+m.rgb*m.a*scan*1.25+ink*(edge*(.75+hot*1.3)+sweep+hot*.045)+(ink+.4)*birth*2.;gl_FragColor=vec4(c,min(1.,.86+edge+hot*.1)*smoothstep(0.,.05,show));}` });
    const mesh = new THREE.Mesh(geo, mat); mesh.userData.i = i; mesh.renderOrder = BEFORE; mesh.visible = false; mesh.name = 'window.' + i; parent.add(mesh); return { p, k, tex, mesh, mat, at: new THREE.Vector3(), scale: 1, show: 0, hot: 0 };
  });
  function draw() {
    items.forEach(({ p, k, tex, mat }, i) => { const c = k.getContext('2d'), ink = '#' + mat.uniforms.ink.value.getHexString(THREE.SRGBColorSpace); c.clearRect(0, 0, W, H); c.strokeStyle = c.fillStyle = ink; c.lineWidth = 4; c.lineJoin = 'round';
      c.globalAlpha = .8; ART[PICK[i % PICK.length]](c, PAD + 6, 192, W - PAD * 2 - 12, 168); c.globalAlpha = .6; for (let d = 0; d < 3; d++) { c.beginPath(); c.arc(W - PAD - 6 - d * 24, 44, 7, 0, 7); c.fill(); } c.globalAlpha = 1;
      c.fillStyle = '#f3f8ff'; let s = 88; do c.font = `600 ${s}px "Space Grotesk",sans-serif`; while (c.measureText(p.title).width > W - PAD * 2 && s-- > 30); c.fillText(p.title, PAD, 142); tex.needsUpdate = true; });
  }
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  let turn = 0, on = false, chosen = -1, spot = null, hover = -1; const go = new THREE.Vector3(), q = new THREE.Quaternion(), tilt = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  return { items, meshes: items.map(o => o.mesh), draw, get on() { return on; },
    open(v) { on = v; }, choose(i) { chosen = i; }, mark(f) { spot = f; }, hover(i) { hover = i; },
    update(dt, camera, world, still) {
      const k = r => still ? 1 : 1 - Math.exp(-dt * r); turn += still || hover >= 0 || chosen >= 0 ? 0 : dt * .1; world.getWorldQuaternion(q).invert().multiply(camera.quaternion);
      items.forEach((o, i) => { const a = i / items.length * Math.PI * 2 + turn, n = Math.sin(a), mine = i === chosen, lit = spot?.(o.p);
        o.show = still ? (on ? 1 : 0) : THREE.MathUtils.clamp(o.show + (on ? dt / .55 * (o.show > 0 || performance.now() - (o.wait ||= performance.now() + 500 + i * 70) > 0 ? 1 : 0) : -dt / .3), 0, 1); if (!on) o.wait = 0; o.mesh.visible = o.show > 0; if (!o.mesh.visible) { o.at.set(0, 0, 0); return; }
        mine ? go.set(0, -1.32, 2.1) : go.set(Math.cos(a) * 2.72, n * -1.74, n * 1.1 + .15); o.at.lerp(go, k(mine ? 5 : 4)); o.scale += ((mine ? 1.12 : lit ? 1.16 : i === hover ? 1.14 : .94) * (.62 + .38 * o.show) - o.scale) * k(6);
        o.hot += ((mine || i === hover ? 1 : lit ? .8 : 0) - o.hot) * k(8); o.mesh.position.copy(o.at); o.mesh.scale.setScalar(o.scale); o.mesh.quaternion.copy(q).multiply(tilt.setFromAxisAngle(Y, mine ? 0 : -Math.cos(a) * .42));
        o.mat.uniforms.show.value = o.show; o.mat.uniforms.hot.value = o.hot; o.mesh.renderOrder = BEFORE + (mine ? .5 : n * .03); });
    },
    // The window under a point of the screen, in CSS pixels, or -1.
    pick(x, y, view, camera) { if (!on) return -1; mouse.set(x / view.W * 2 - 1, 1 - y / view.H * 2); ray.setFromCamera(mouse, camera); return ray.intersectObjects(items.filter(o => o.show > .5).map(o => o.mesh))[0]?.object.userData.i ?? -1; },
    dispose() { for (const o of items) o.tex.dispose(); } };
}
