// Loads the hero emblem in real 3D (emblem-scene.mjs) once the sky is up and
// the hero is on screen, on a hardware GPU only. Until then, and wherever it
// cannot run, the flat emblem stays: the portal's WC mark over the reactor
// drawn by cosmos.js. A visit that lands deeper in the page loads nothing
// unless the visitor comes back up to the hero.
let ready = false, started = false;
const hero = document.getElementById('home');
function hardware() {
    try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return false;
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
    } catch {
        return false;
    }
}
function inView() {
    const box = hero?.getBoundingClientRect();
    return !!box && box.bottom > innerHeight*.6 && box.top < innerHeight*.4;
}
function start() {
    if (started || !ready || !inView()) return;
    started = true;
    window.removeEventListener('scroll', start);
    if (navigator.connection?.saveData || !hardware()) return;
    const load = () => import('./emblem-scene.mjs').then(scene => scene.mount())
        .catch(error => console.warn('Keeping the flat emblem', error));
    if ('requestIdleCallback' in window) requestIdleCallback(load, {timeout:1200});
    else setTimeout(load, 200);
}
function skyReady() {
    ready = true;
    start();
    if (!started) window.addEventListener('scroll', start, {passive:true});
}
// The sky reports itself ready once its shaders have compiled after the hero painted.
if (typeof state !== 'undefined' && state.skyReady) skyReady();
else window.addEventListener('orbit:ready', skyReady, {once:true});
