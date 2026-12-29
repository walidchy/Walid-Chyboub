// Whether this browser draws WebGL 2 on real graphics hardware. The 3D scenes
// ask before they load; without it their flat versions stay.
const names = new Map();
// The renderer's name, or null without WebGL 2. Each question costs a context, so it is asked once.
function renderer(strict) {
    if (!names.has(strict)) names.set(strict,ask(strict));
    return names.get(strict);
}
function ask(strict) {
    try {
        const gl = document.createElement('canvas').getContext('webgl2',{failIfMajorPerformanceCaveat:strict});
        if (!gl) return null;
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return name;
    } catch {
        return null;
    }
}
export function hardware({strict=false,software=false}={}) {
    const name = renderer(strict);
    return name !== null && (software || !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name));
}
